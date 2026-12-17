import { describe, expect, it } from "vitest";
import type {
  ChatModelGateway,
  ModelChunk,
  ModelRequest,
  RateLimiter,
  SpendLedger,
} from "@/lib/application/ports";
import type { TurnEvent } from "@/lib/application/send-message";
import { beginTurn } from "@/lib/application/send-message";
import type { ChatRequestBody } from "@/lib/application/validate-chat-request";
import { LIMITS } from "@/lib/config/limits";
import { AppError } from "@/lib/domain/errors";
import {
  MemoryConversationStore,
  MemoryRateLimiter,
  MemorySpendLedger,
} from "@/lib/infrastructure/memory/stores";
import { NoopTelemetry } from "@/lib/infrastructure/telemetry";
import type { AuthorizedModel, AuthorizedModelResolver } from "@/lib/providers/types";

type Step = ModelChunk | { waitForAbort: true };

class ScriptedGateway implements ChatModelGateway {
  readonly kind: "simulated" | "provider";
  readonly billing: "none" | "metered";
  readonly requests: ModelRequest[] = [];

  constructor(
    private readonly steps: Step[] = [],
    private readonly failure?: AppError,
    options: { kind?: "simulated" | "provider"; billing?: "none" | "metered" } = {},
  ) {
    this.kind = options.kind ?? "simulated";
    this.billing = options.billing ?? "none";
  }

  maxTokens(): number {
    return 1_000;
  }

  async *stream(request: ModelRequest, signal: AbortSignal): AsyncGenerator<ModelChunk> {
    this.requests.push(request);
    yield { type: "provider-ref", providerRequestId: "sim_request" };
    for (const step of this.steps) {
      if ("waitForAbort" in step) {
        await new Promise<never>((_, reject) => {
          const abort = (): void =>
            reject(Object.assign(new Error("The stream was aborted."), { name: "AbortError" }));
          if (signal.aborted) abort();
          else signal.addEventListener("abort", abort, { once: true });
        });
        continue;
      }
      yield step;
    }
    if (this.failure) throw this.failure;
  }
}

let counter = 0;
function body(overrides: Partial<ChatRequestBody> = {}): ChatRequestBody {
  counter += 1;
  return {
    requestId: `req_${String(counter).padStart(8, "0")}`,
    message: "Why is the last name missing?",
    mode: "learning",
    language: "en",
    modelId: "sim-free-fast",
    exerciseId: "debug",
    ...overrides,
  };
}

function setup(options: {
  gateway?: ChatModelGateway;
  ledger?: SpendLedger;
  rateLimiter?: RateLimiter;
  modelResolver?: AuthorizedModelResolver;
  now?: number;
} = {}) {
  let now = options.now ?? 1_000;
  const clock = { now: () => now };
  const ledger =
    options.ledger ??
    new MemorySpendLedger({
      globalFree: LIMITS.globalFreeTokenAllowance,
      guest: LIMITS.guestTokenAllowance,
    });
  const conversations = new MemoryConversationStore(clock);
  const gateway = options.gateway ?? new ScriptedGateway();
  const rateLimiter = options.rateLimiter ?? new MemoryRateLimiter(clock);
  const deps = {
    clock,
    conversations,
    ledger,
    rateLimiter,
    gateway,
    telemetry: new NoopTelemetry(),
    ...(options.modelResolver ? { modelResolver: options.modelResolver } : {}),
  };
  return {
    deps,
    ledger,
    conversations,
    gateway,
    advance(ms: number) {
      now += ms;
    },
  };
}

async function run(
  result: Awaited<ReturnType<typeof beginTurn>>,
  signal = new AbortController().signal,
): Promise<TurnEvent[]> {
  const events: TurnEvent[] = [];
  for await (const event of result.run(signal)) events.push(event);
  return events;
}

function deltaText(events: TurnEvent[]): string {
  return events
    .filter((event): event is Extract<TurnEvent, { type: "delta" }> => event.type === "delta")
    .map((event) => event.text)
    .join("");
}

const GUEST = "guest-hash";

describe("turn orchestration", () => {
  it("streams meta, deltas and a single finish, then commits the turn", async () => {
    const gateway = new ScriptedGateway([
      { type: "text", text: "Use " },
      { type: "text", text: "`names.length`." },
      { type: "usage", usage: { inputTokens: 10, outputTokens: 5 } },
      { type: "finish", reason: "stop" },
    ]);
    const { deps, ledger, conversations } = setup({ gateway });

    const turn = await beginTurn({ guestHash: GUEST, request: body(), deps });
    const events = await run(turn);

    expect(events[0]).toMatchObject({ type: "meta", meta: { simulated: true, lane: "free", mode: "learning" } });
    expect(deltaText(events)).toBe("Use `names.length`.");
    expect(events.filter((event) => event.type === "finish")).toEqual([
      { type: "finish", finishReason: "stop" },
    ]);

    const stored = conversations.getForGuest(GUEST);
    expect(stored?.turns).toHaveLength(1);
    expect(stored?.turns[0]).toMatchObject({
      status: "complete",
      assistantText: "Use `names.length`.",
      requestId: turn.meta.requestId,
    });
    expect(stored?.activeRequestId).toBeUndefined();
    expect(ledger.remaining(`guest:${GUEST}`)).toBe(LIMITS.guestTokenAllowance - 15);
  });

  it("passes the prompt plan and simulation context to the gateway", async () => {
    const gateway = new ScriptedGateway([{ type: "finish", reason: "stop" }]);
    const { deps } = setup({ gateway });
    await run(await beginTurn({ guestHash: GUEST, request: body({ language: "fr" }), deps }));

    const request = gateway.requests[0];
    expect(request.system[0]).toContain("TaliBCode");
    expect(request.system[2]).toContain("French");
    expect(request.messages.at(-1)?.content).toBe("Why is the last name missing?");
    expect(request.simulation).toEqual({ scenario: "answer", mode: "learning", language: "fr" });
  });

  it("refuses a paid model instead of substituting a free one", async () => {
    const gateway = new ScriptedGateway();
    const { deps } = setup({ gateway });

    await expect(
      beginTurn({ guestHash: GUEST, request: body({ modelId: "sim-paid-pro" }), deps }),
    ).rejects.toMatchObject({ code: "BUDGET_EXHAUSTED", status: 402 });
    expect(gateway.requests).toHaveLength(0);
  });

  it("rejects an unknown model and an unknown exercise", async () => {
    const { deps } = setup();
    await expect(
      beginTurn({ guestHash: GUEST, request: body({ modelId: "sim-missing" }), deps }),
    ).rejects.toMatchObject({ code: "MODEL_NOT_AVAILABLE" });
    await expect(
      beginTurn({ guestHash: GUEST, request: body({ exerciseId: "nope" }), deps }),
    ).rejects.toMatchObject({ code: "EXERCISE_NOT_FOUND" });
  });

  it("rejects a replayed request id and a busy conversation", async () => {
    const { deps } = setup({ gateway: new ScriptedGateway([{ type: "finish", reason: "stop" }]) });
    const request = body();
    await run(await beginTurn({ guestHash: GUEST, request, deps }));

    await expect(beginTurn({ guestHash: GUEST, request, deps })).rejects.toMatchObject({
      code: "REQUEST_CONFLICT",
    });

    await beginTurn({ guestHash: GUEST, request: body(), deps });
    await expect(beginTurn({ guestHash: GUEST, request: body(), deps })).rejects.toMatchObject({
      code: "CONVERSATION_BUSY",
    });
  });

  it("reports a rate limit with the retry delay", async () => {
    const { deps } = setup({ rateLimiter: { take: () => ({ allowed: false, retryAfterSeconds: 42 }) } });
    await expect(beginTurn({ guestHash: GUEST, request: body(), deps })).rejects.toMatchObject({
      code: "RATE_LIMITED",
      retryAfterSeconds: 42,
    });
  });

  it("denies the request when the shared free lane is exhausted", async () => {
    const { deps } = setup({
      ledger: new MemorySpendLedger({ globalFree: 0, guest: LIMITS.guestTokenAllowance }),
    });
    await expect(beginTurn({ guestHash: GUEST, request: body(), deps })).rejects.toMatchObject({
      code: "FREE_LANE_UNAVAILABLE",
    });
  });

  it("releases the lane hold when the guest allowance is exhausted", async () => {
    const ledger = new MemorySpendLedger({ globalFree: 400_000, guest: 0 });
    const { deps } = setup({ ledger });
    await expect(beginTurn({ guestHash: GUEST, request: body(), deps })).rejects.toMatchObject({
      code: "BUDGET_EXHAUSTED",
    });
    expect(ledger.remaining("global:free")).toBe(400_000);
  });

  it("releases the reservation when the gateway fails before producing output", async () => {
    const gateway = new ScriptedGateway([], new AppError("PROVIDER_UNAVAILABLE"));
    const { deps, ledger, conversations } = setup({ gateway });

    const events = await run(await beginTurn({ guestHash: GUEST, request: body(), deps }));

    expect(events.at(-1)).toMatchObject({ type: "error", error: { code: "PROVIDER_UNAVAILABLE" } });
    expect(conversations.getForGuest(GUEST)?.turns[0].status).toBe("error");
    expect(ledger.remaining(`guest:${GUEST}`)).toBe(LIMITS.guestTokenAllowance);
  });

  it("keeps a metered failure counted as unknown instead of releasing it", async () => {
    const gateway = new ScriptedGateway([], new AppError("PROVIDER_UNAVAILABLE"), {
      kind: "provider",
      billing: "metered",
    });
    const { deps, ledger, conversations } = setup({ gateway });
    const request = body();

    const events = await run(await beginTurn({ guestHash: GUEST, request, deps }));

    expect(events.at(-1)).toMatchObject({ type: "error", error: { code: "PROVIDER_UNAVAILABLE" } });
    expect(conversations.getForGuest(GUEST)?.turns[0].status).toBe("error");
    expect(ledger.remaining(`guest:${GUEST}`)).toBe(LIMITS.guestTokenAllowance - 1_000);
    expect(ledger.reservationState(`guest:${GUEST}`, request.requestId)).toBe("unknown");
  });

  it("marks a metered cancellation as unknown and keeps the hold counted", async () => {
    const gateway = new ScriptedGateway(
      [{ type: "text", text: "Half" }, { waitForAbort: true }],
      undefined,
      { kind: "provider", billing: "metered" },
    );
    const { deps, ledger } = setup({ gateway });
    const abort = new AbortController();
    const request = body();

    const result = await beginTurn({ guestHash: GUEST, request, deps });
    const iterator = result.run(abort.signal);
    await iterator.next();
    await iterator.next();
    abort.abort();
    for (;;) {
      const next = await iterator.next();
      if (next.done) break;
    }

    expect(ledger.reservationState(`guest:${GUEST}`, request.requestId)).toBe("unknown");
    expect(ledger.remaining(`guest:${GUEST}`)).toBe(LIMITS.guestTokenAllowance - 1_000);
  });

  function authorizedModel(input: {
    id: string;
    maxTokens: number;
    stream: () => AsyncGenerator<ModelChunk>;
    fallbacks?: AuthorizedModel[];
  }): AuthorizedModel {
    return {
      id: input.id,
      label: input.id,
      lane: "free",
      costClass: "free",
      mock: false,
      gateway: {
        kind: "provider",
        billing: "metered",
        mock: false,
        maxTokens: () => input.maxTokens,
        stream: input.stream,
      },
      temperature: 0.2,
      maxOutputTokens: 100,
      maxAssumedInputTokens: 0,
      maxAssumedOutputTokens: 100,
      fallbacks: input.fallbacks ?? [],
    };
  }

  it("reserves and settles the cumulative worst case when a fallback answers", async () => {
    const fallback = authorizedModel({
      id: "fallback",
      maxTokens: 450,
      stream: async function* () {
        yield { type: "text", text: "fallback answer" };
        yield { type: "usage", usage: { inputTokens: 5, outputTokens: 4 } };
        yield { type: "finish", reason: "stop" };
      },
    });
    const primary = authorizedModel({
      id: "primary",
      maxTokens: 300,
      stream: async function* () {
        throw new AppError("PROVIDER_UNAVAILABLE", { providerFailureKind: "network" });
      },
      fallbacks: [fallback],
    });
    const resolver: AuthorizedModelResolver = {
      resolve: () => primary,
      list: () => [],
    };
    const { deps, ledger } = setup({ modelResolver: resolver });
    const request = body({ modelId: "primary" });

    const events = await run(await beginTurn({ guestHash: GUEST, request, deps }));

    expect(deltaText(events)).toBe("fallback answer");
    expect(ledger.reservationState(`guest:${GUEST}`, request.requestId)).toBe("settled");
    // 300 + 450: the failed primary may already have consumed input tokens, so
    // the whole cumulative reservation is charged rather than only the final
    // attempt's reported usage.
    expect(ledger.remaining(`guest:${GUEST}`)).toBe(LIMITS.guestTokenAllowance - 750);
    expect(ledger.remaining("global:free")).toBe(LIMITS.globalFreeTokenAllowance - 750);
  });

  it("keeps the full cumulative reservation when every fallback attempt fails", async () => {
    const fallback = authorizedModel({
      id: "fallback",
      maxTokens: 450,
      stream: async function* () {
        throw new AppError("PROVIDER_UNAVAILABLE", { providerFailureKind: "network" });
      },
    });
    const primary = authorizedModel({
      id: "primary",
      maxTokens: 300,
      stream: async function* () {
        throw new AppError("PROVIDER_UNAVAILABLE", { providerFailureKind: "network" });
      },
      fallbacks: [fallback],
    });
    const resolver: AuthorizedModelResolver = {
      resolve: () => primary,
      list: () => [],
    };
    const { deps, ledger } = setup({ modelResolver: resolver });
    const request = body({ modelId: "primary" });

    const events = await run(await beginTurn({ guestHash: GUEST, request, deps }));

    expect(events.at(-1)).toMatchObject({
      type: "error",
      error: { code: "PROVIDER_UNAVAILABLE" },
    });
    expect(ledger.reservationState(`guest:${GUEST}`, request.requestId)).toBe("unknown");
    expect(ledger.remaining(`guest:${GUEST}`)).toBe(LIMITS.guestTokenAllowance - 750);
  });

  it("uses the conservative token estimate when the provider reports no usage", async () => {
    const gateway = new ScriptedGateway([
      { type: "text", text: "Answer without usage" },
      { type: "finish", reason: "stop" },
    ]);
    const { deps, ledger } = setup({ gateway });
    const request = body();

    const events = await run(await beginTurn({ guestHash: GUEST, request, deps }));

    expect(deltaText(events)).toBe("Answer without usage");
    expect(ledger.reservationState(`guest:${GUEST}`, request.requestId)).toBe("settled");
    const spent = LIMITS.guestTokenAllowance - ledger.remaining(`guest:${GUEST}`);
    // No usage chunk: the settlement uses the estimated input plus output
    // tokens rather than treating the turn as free or as unknown billing.
    expect(spent).toBeGreaterThan(0);
    expect(spent).toBeLessThan(LIMITS.guestTokenAllowance);
  });

  it("cannot exceed the shared budget when concurrent turns reserve cumulative fallbacks", async () => {
    const fallback = authorizedModel({
      id: "fallback",
      maxTokens: 450,
      stream: async function* () {
        yield { type: "text", text: "fallback" };
        yield { type: "finish", reason: "stop" };
      },
    });
    const primary = authorizedModel({
      id: "primary",
      maxTokens: 300,
      stream: async function* () {
        yield { type: "text", text: "primary" };
        yield { type: "usage", usage: { inputTokens: 5, outputTokens: 3 } };
        yield { type: "finish", reason: "stop" };
      },
      fallbacks: [fallback],
    });
    const resolver: AuthorizedModelResolver = {
      resolve: () => primary,
      list: () => [],
    };
    const ledger = new MemorySpendLedger({ globalFree: 1_000, guest: 60_000 });
    const { deps } = setup({ ledger, modelResolver: resolver });

    // Each turn reserves 300 + 450 = 750. Two concurrent turns need 1,500, so
    // exactly one can be authorized against a 1,000-token shared budget.
    const [first, second] = await Promise.allSettled([
      beginTurn({ guestHash: "guest-a", request: body(), deps }),
      beginTurn({ guestHash: "guest-b", request: body(), deps }),
    ]);

    expect(first.status).toBe("fulfilled");
    expect(second.status).toBe("rejected");
    if (second.status === "rejected") {
      expect(second.reason).toMatchObject({ code: "FREE_LANE_UNAVAILABLE" });
    }
    // The winner holds its full 750-token cumulative reservation while the
    // loser is denied, so the shared lane never over-commits.
    expect(ledger.remaining("global:free")).toBe(250);

    if (first.status === "fulfilled") {
      await run(first.value);
    }
    // The primary answered with reported usage (5 + 3), so settlement
    // releases the unused portion of the cumulative reservation.
    expect(ledger.remaining("global:free")).toBe(1_000 - 8);
    expect(ledger.remaining("guest:guest-a")).toBe(60_000 - 8);
    expect(ledger.remaining("guest:guest-b")).toBe(60_000);
  });

  it("does not forward prototype simulation context to a real adapter", async () => {
    const gateway = new ScriptedGateway([{ type: "finish", reason: "stop" }], undefined, {
      kind: "provider",
      billing: "metered",
    });
    const { deps } = setup({ gateway });

    await run(
      await beginTurn({
        guestHash: GUEST,
        request: body({ message: "/simulate provider-error" }),
        deps,
      }),
    );

    expect(gateway.requests[0].simulation).toBeUndefined();
    expect(gateway.requests[0].messages.at(-1)?.content).toBe("/simulate provider-error");
  });

  it("keeps a partial reply when the gateway fails mid-answer", async () => {
    const gateway = new ScriptedGateway(
      [{ type: "text", text: "Partial answer" }],
      new AppError("PROVIDER_UNAVAILABLE"),
    );
    const { deps, ledger, conversations } = setup({ gateway });

    const events = await run(await beginTurn({ guestHash: GUEST, request: body(), deps }));

    expect(events.some((event) => event.type === "guardrail")).toBe(true);
    expect(events.at(-1)).toMatchObject({ type: "finish", finishReason: "stop" });
    const turn = conversations.getForGuest(GUEST)?.turns[0];
    expect(turn).toMatchObject({ status: "incomplete", assistantText: "Partial answer" });
    expect(ledger.remaining(`guest:${GUEST}`)).toBeLessThan(LIMITS.guestTokenAllowance);
  });

  it("settles the reservation and saves nothing when the client aborts", async () => {
    const gateway = new ScriptedGateway([{ type: "text", text: "Half" }, { waitForAbort: true }]);
    const { deps, ledger, conversations } = setup({ gateway });
    const abort = new AbortController();

    const result = await beginTurn({ guestHash: GUEST, request: body(), deps });
    const iterator = result.run(abort.signal);
    await iterator.next();
    await iterator.next();
    abort.abort();
    for (;;) {
      const next = await iterator.next();
      if (next.done) break;
    }

    const turn = conversations.getForGuest(GUEST)?.turns[0];
    expect(turn?.status).toBe("cancelled");
    expect(turn?.assistantText).toBe("");
    expect(ledger.remaining(`guest:${GUEST}`)).toBe(LIMITS.guestTokenAllowance - 1_000);
  });

  it("rejects an empty completion and settles the conservative amount", async () => {
    const gateway = new ScriptedGateway([{ type: "finish", reason: "stop" }]);
    const { deps, conversations } = setup({ gateway });

    const events = await run(await beginTurn({ guestHash: GUEST, request: body(), deps }));

    expect(events.at(-1)).toMatchObject({ type: "error", error: { code: "EMPTY_COMPLETION" } });
    expect(conversations.getForGuest(GUEST)?.turns[0].status).toBe("error");
  });

  it("flags an execution claim without changing the stored text", async () => {
    const gateway = new ScriptedGateway([
      { type: "text", text: "I ran the loop and it worked." },
      { type: "finish", reason: "stop" },
    ]);
    const { deps, conversations } = setup({ gateway });

    const events = await run(await beginTurn({ guestHash: GUEST, request: body(), deps }));

    expect(events).toContainEqual({ type: "guardrail", code: "EXECUTION_CLAIM" });
    const turn = conversations.getForGuest(GUEST)?.turns[0];
    expect(turn).toMatchObject({
      status: "complete",
      assistantText: "I ran the loop and it worked.",
      guardrail: "EXECUTION_CLAIM",
    });
  });

  it("carries committed history into the next turn", async () => {
    const gateway = new ScriptedGateway([
      { type: "text", text: "First answer" },
      { type: "finish", reason: "stop" },
    ]);
    const { deps } = setup({ gateway });

    await run(await beginTurn({ guestHash: GUEST, request: body(), deps }));
    await run(await beginTurn({ guestHash: GUEST, request: body({ message: "And then?" }), deps }));

    expect(gateway.requests[1].messages).toEqual([
      { role: "user", content: "Why is the last name missing?" },
      { role: "assistant", content: "First answer" },
      { role: "user", content: "And then?" },
    ]);
  });

  it("applies the prototype failure command to the simulator only", async () => {
    const gateway = new ScriptedGateway([], new AppError("PROVIDER_UNAVAILABLE"));
    const { deps } = setup({ gateway });

    const events = await run(
      await beginTurn({ guestHash: GUEST, request: body({ message: "/simulate provider-error" }), deps }),
    );

    expect(gateway.requests[0].simulation?.scenario).toBe("provider-error");
    expect(events.at(-1)).toMatchObject({ type: "error", error: { code: "PROVIDER_UNAVAILABLE" } });
  });

  it("simulates a free-lane denial without touching the shared allowance", async () => {
    const gateway = new ScriptedGateway();
    const { deps, ledger } = setup({ gateway });

    await expect(
      beginTurn({
        guestHash: GUEST,
        request: body({ message: "/simulate free-lane-unavailable" }),
        deps,
      }),
    ).rejects.toMatchObject({ code: "FREE_LANE_UNAVAILABLE", retryAfterSeconds: 600 });

    expect(gateway.requests).toHaveLength(0);
    expect(ledger.remaining("global:free")).toBe(LIMITS.globalFreeTokenAllowance);
  });

  it("does not resurrect a conversation cleared while it was streaming", async () => {
    const gateway = new ScriptedGateway([{ type: "text", text: "Half" }, { waitForAbort: true }]);
    const { deps, conversations } = setup({ gateway });
    const abort = new AbortController();

    const result = await beginTurn({ guestHash: GUEST, request: body(), deps });
    const iterator = result.run(abort.signal);
    await iterator.next();
    await iterator.next();

    conversations.clearForGuest(GUEST);
    abort.abort();
    for (;;) {
      const next = await iterator.next();
      if (next.done) break;
    }

    expect(conversations.getForGuest(GUEST)).toBeUndefined();
  });

  it("expires a conversation after the idle window", async () => {
    const { deps, conversations, advance } = setup({
      gateway: new ScriptedGateway([{ type: "finish", reason: "stop" }]),
    });
    await run(await beginTurn({ guestHash: GUEST, request: body(), deps }));
    advance(LIMITS.conversationIdleMs + 1);
    expect(conversations.getForGuest(GUEST)).toBeUndefined();
  });
});
