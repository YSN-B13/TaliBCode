import { describe, expect, it } from "vitest";
import { FallbackChatGateway } from "@/lib/application/fallback-gateway";
import type { ChatModelGateway, ModelChunk, ModelRequest } from "@/lib/application/ports";
import { beginTurn, type TurnEvent } from "@/lib/application/send-message";
import type { ChatRequestBody } from "@/lib/application/validate-chat-request";
import { validateChatRequest } from "@/lib/application/validate-chat-request";
import { LIMITS } from "@/lib/config/limits";
import { AppError } from "@/lib/domain/errors";
import {
  MemoryConversationStore,
  MemoryRateLimiter,
  MemorySpendLedger,
} from "@/lib/infrastructure/memory/stores";
import { NoopTelemetry } from "@/lib/infrastructure/telemetry";
import {
  MAX_FALLBACKS,
  describeFallbackReason,
  isFallbackEligible,
  validateFallbackChain,
} from "@/lib/providers/fallback";
import { type AuthorizedModelResolver } from "@/lib/providers/types";
import { createTestManager } from "./helpers/provider";

class StubGateway implements ChatModelGateway {
  readonly kind = "provider" as const;
  readonly billing = "none" as const;
  readonly mock = false;
  readonly requests: ModelRequest[] = [];

  constructor(
    private readonly options: {
      steps?: ModelChunk[];
      failWith?: AppError;
      failAfterText?: boolean;
      maxTokensValue?: number;
    } = {},
  ) {}

  maxTokens(): number {
    return this.options.maxTokensValue ?? 100;
  }

  async *stream(request: ModelRequest, signal: AbortSignal): AsyncGenerator<ModelChunk> {
    this.requests.push(request);
    const steps = this.options.steps ?? [
      { type: "text", text: "ok" },
      { type: "finish", reason: "stop" },
    ];
    if (this.options.failWith && !this.options.failAfterText) {
      throw this.options.failWith;
    }
    for (const step of steps) {
      if (signal.aborted) {
        const error = new Error("aborted");
        error.name = "AbortError";
        throw error;
      }
      yield step;
    }
    if (this.options.failWith) throw this.options.failWith;
  }
}

function body(overrides: Partial<ChatRequestBody> = {}): ChatRequestBody {
  return {
    requestId: "req_provider_0001",
    message: "Explain this error",
    mode: "learning",
    language: "en",
    modelId: "pm-0000000000000001",
    exerciseId: "debug",
    ...overrides,
  };
}

async function collect(iterable: AsyncIterable<ModelChunk>): Promise<ModelChunk[]> {
  const chunks: ModelChunk[] = [];
  for await (const chunk of iterable) chunks.push(chunk);
  return chunks;
}

describe("fallback policy", () => {
  it("accepts an ordered, unique, cost-monotonic chain", () => {
    expect(
      validateFallbackChain({
        enabled: true,
        primary: { id: "a", costClass: "free" },
        fallbacks: [
          { id: "b", costClass: "free" },
          { id: "c", costClass: "free" },
        ],
      }),
    ).toEqual({ ok: true, ids: ["b", "c"] });
    expect(
      validateFallbackChain({
        enabled: true,
        primary: { id: "a", costClass: "paid" },
        fallbacks: [
          { id: "b", costClass: "paid" },
          { id: "c", costClass: "free" },
        ],
      }),
    ).toEqual({ ok: true, ids: ["b", "c"] });
  });

  it("returns no fallbacks when disabled", () => {
    expect(
      validateFallbackChain({
        enabled: false,
        primary: { id: "a", costClass: "free" },
        fallbacks: [{ id: "b", costClass: "paid" }],
      }),
    ).toEqual({ ok: true, ids: [] });
  });

  it("rejects invalid chains with a concrete reason", () => {
    const base = { id: "a", costClass: "free" as const };
    const cases: Array<[Parameters<typeof validateFallbackChain>[0], string]> = [
      [
        {
          enabled: true,
          primary: base,
          fallbacks: Array.from({ length: MAX_FALLBACKS + 1 }, (_, index) => ({
            id: `f${index}`,
            costClass: "free" as const,
          })),
        },
        "too-many",
      ],
      [
        {
          enabled: true,
          primary: base,
          fallbacks: [
            { id: "b", costClass: "free" },
            { id: "b", costClass: "free" },
          ],
        },
        "duplicate",
      ],
      [
        { enabled: true, primary: base, fallbacks: [{ id: "a", costClass: "free" }] },
        "primary-included",
      ],
      [
        {
          enabled: true,
          primary: { id: "a", costClass: "free" },
          fallbacks: [{ id: "b", costClass: "paid" }],
        },
        "paid-escalation",
      ],
      [
        {
          enabled: true,
          primary: { id: "a", costClass: "free" },
          fallbacks: [{ id: "b", costClass: "unknown" }],
        },
        "unknown-cost",
      ],
      [
        {
          enabled: true,
          primary: { id: "a", costClass: "unknown" },
          fallbacks: [{ id: "b", costClass: "free" }],
        },
        "unknown-primary",
      ],
    ];
    for (const [input, reason] of cases) {
      const result = validateFallbackChain(input);
      expect(result).toEqual({ ok: false, reason });
      if (!result.ok) {
        expect(describeFallbackReason(result.reason).length).toBeGreaterThan(0);
      }
    }
  });

  it("only lets provider outages fall back", () => {
    for (const kind of ["network", "timeout", "stream", "server"] as const) {
      expect(
        isFallbackEligible(new AppError("PROVIDER_UNAVAILABLE", { providerFailureKind: kind })),
      ).toBe(true);
    }
    for (const kind of ["auth", "rate-limit", "validation"] as const) {
      expect(
        isFallbackEligible(new AppError("PROVIDER_UNAVAILABLE", { providerFailureKind: kind })),
      ).toBe(false);
    }
    for (const code of [
      "CREDENTIAL_INVALID",
      "RATE_LIMITED",
      "BUDGET_EXHAUSTED",
      "EMPTY_COMPLETION",
      "INVALID_REQUEST",
      "MODEL_NOT_AVAILABLE",
      "INTERNAL_ERROR",
    ] as const) {
      expect(isFallbackEligible(new AppError(code))).toBe(false);
    }
  });
});

describe("FallbackChatGateway", () => {
  it("falls back before output, records attempts and reports the answering model", async () => {
    const primary = new StubGateway({
      failWith: new AppError("PROVIDER_UNAVAILABLE", { providerFailureKind: "network" }),
    });
    const secondary = new StubGateway({
      steps: [
        { type: "text", text: "from fallback" },
        { type: "usage", usage: { inputTokens: 3, outputTokens: 2 } },
        { type: "finish", reason: "stop" },
      ],
    });
    let now = 0;
    const gateway = new FallbackChatGateway(
      [
        { id: "primary", gateway: primary },
        { id: "secondary", gateway: secondary },
      ],
      () => {
        now += 5;
        return now;
      },
    );
    const chunks = await collect(
      gateway.stream(
        {
          modelId: "primary",
          system: [],
          messages: [{ role: "user", content: "hi" }],
          maxOutputTokens: 100,
          temperature: 0.2,
          providerIdempotencyKey: "req-1",
        },
        new AbortController().signal,
      ),
    );
    expect(chunks.filter((chunk) => chunk.type === "text").map((chunk) => chunk.text)).toEqual([
      "from fallback",
    ]);
    expect(primary.requests[0].modelId).toBe("primary");
    expect(secondary.requests[0].modelId).toBe("secondary");
    expect(gateway.answeredModelId).toBe("secondary");
    expect(gateway.attempts).toEqual([
      { modelId: "primary", outcome: "failed", errorCode: "PROVIDER_UNAVAILABLE", durationMs: 5 },
      { modelId: "secondary", outcome: "success", durationMs: 5 },
    ]);
  });

  it("never falls back after partial output was emitted", async () => {
    const primary = new StubGateway({
      steps: [{ type: "text", text: "partial" }],
      failWith: new AppError("PROVIDER_UNAVAILABLE", { providerFailureKind: "stream" }),
      failAfterText: true,
    });
    const secondary = new StubGateway();
    const gateway = new FallbackChatGateway([
      { id: "primary", gateway: primary },
      { id: "secondary", gateway: secondary },
    ]);
    await expect(
      collect(
        gateway.stream(
          {
            modelId: "primary",
            system: [],
            messages: [],
            maxOutputTokens: 100,
            temperature: 0.2,
            providerIdempotencyKey: "req-2",
          },
          new AbortController().signal,
        ),
      ),
    ).rejects.toMatchObject({ code: "PROVIDER_UNAVAILABLE" });
    expect(secondary.requests).toHaveLength(0);
    expect(gateway.answeredModelId).toBe("primary");
    expect(gateway.attempts[0].outcome).toBe("failed");
  });

  it.each(["auth", "rate-limit", "validation"] as const)(
    "does not fall back on %s failure",
    async (kind) => {
      const primary = new StubGateway({
        failWith: new AppError("PROVIDER_UNAVAILABLE", { providerFailureKind: kind }),
      });
      const secondary = new StubGateway();
      const gateway = new FallbackChatGateway([
        { id: "primary", gateway: primary },
        { id: "secondary", gateway: secondary },
      ]);
      await expect(
        collect(
          gateway.stream(
            {
              modelId: "primary",
              system: [],
              messages: [],
              maxOutputTokens: 100,
              temperature: 0.2,
              providerIdempotencyKey: "req-3",
            },
            new AbortController().signal,
          ),
        ),
      ).rejects.toMatchObject({ code: "PROVIDER_UNAVAILABLE" });
      expect(secondary.requests).toHaveLength(0);
    },
  );

  it("stops when the request is aborted instead of trying another model", async () => {
    const controller = new AbortController();
    const primary = new StubGateway({
      steps: [{ type: "text", text: "too late" }],
      failWith: new AppError("PROVIDER_UNAVAILABLE", { providerFailureKind: "network" }),
      failAfterText: true,
    });
    const secondary = new StubGateway();
    const gateway = new FallbackChatGateway([
      { id: "primary", gateway: primary },
      { id: "secondary", gateway: secondary },
    ]);
    controller.abort();
    await expect(
      collect(
        gateway.stream(
          {
            modelId: "primary",
            system: [],
            messages: [],
            maxOutputTokens: 100,
            temperature: 0.2,
            providerIdempotencyKey: "req-4",
          },
          controller.signal,
        ),
      ),
    ).rejects.toBeDefined();
    expect(secondary.requests).toHaveLength(0);
  });

  it("reserves the cumulative worst case across every candidate", () => {
    const gateway = new FallbackChatGateway([
      { id: "a", gateway: new StubGateway({ maxTokensValue: 120 }) },
      { id: "b", gateway: new StubGateway({ maxTokensValue: 450 }) },
    ]);
    expect(
      gateway.maxTokens({
        modelId: "a",
        system: [],
        messages: [],
        maxOutputTokens: 100,
        temperature: 0.2,
        providerIdempotencyKey: "req-5",
      }),
    ).toBe(570);
    expect(gateway.failedAttemptCount).toBe(0);
  });

  it("counts failed attempts so a caller can settle conservatively", async () => {
    const primary = new StubGateway({
      failWith: new AppError("PROVIDER_UNAVAILABLE", { providerFailureKind: "network" }),
    });
    const secondary = new StubGateway();
    const gateway = new FallbackChatGateway([
      { id: "primary", gateway: primary },
      { id: "secondary", gateway: secondary },
    ]);
    await collect(
      gateway.stream(
        {
          modelId: "primary",
          system: [],
          messages: [],
          maxOutputTokens: 100,
          temperature: 0.2,
          providerIdempotencyKey: "req-6",
        },
        new AbortController().signal,
      ),
    );
    expect(gateway.answeredModelId).toBe("secondary");
    expect(gateway.failedAttemptCount).toBe(1);
  });
});

describe("chat turn with provider-managed models", () => {
  async function setupProviderRuntime() {
    const { manager } = createTestManager();
    const created = await manager.createConnection("guest-hash", {
      providerId: "mock",
      label: "Mock",
      fields: {},
      credential: { label: "k", secret: "" },
    });
    await manager.testConnection("guest-hash", created.id);
    const connection = await manager.discoverModels("guest-hash", created.id);
    const byUpstream = (upstreamId: string) => {
      const model = connection.models.find((candidate) => candidate.upstreamId === upstreamId);
      if (!model) throw new Error(`missing ${upstreamId}`);
      return model;
    };
    const outage = byUpstream("mock/outage");
    const fast = byUpstream("mock/tutor-fast");
    const authFailure = byUpstream("mock/auth-failure");
    const resolver: AuthorizedModelResolver = {
      resolve: (ownerHash, modelId) => manager.resolveAuthorizedModel(ownerHash, modelId),
      list: (ownerHash) => manager.listAvailableModels(ownerHash),
    };
    const now = 10_000;
    const clock = { now: () => now };
    const defaultGateway: ChatModelGateway = {
      kind: "simulated",
      billing: "none",
      maxTokens: () => 1_000,
      async *stream() {
        throw new Error("default gateway must not be called for a provider model");
      },
    };
    const deps = {
      clock,
      conversations: new MemoryConversationStore(clock),
      ledger: new MemorySpendLedger({
        globalFree: LIMITS.globalFreeTokenAllowance,
        guest: LIMITS.guestTokenAllowance,
      }),
      rateLimiter: new MemoryRateLimiter(clock),
      gateway: defaultGateway,
      telemetry: new NoopTelemetry(),
      modelResolver: resolver,
    };
    return { manager, deps, outage, fast, authFailure };
  }

  async function runTurn(
    result: Awaited<ReturnType<typeof beginTurn>>,
  ): Promise<TurnEvent[]> {
    const events: TurnEvent[] = [];
    for await (const event of result.run(new AbortController().signal)) events.push(event);
    return events;
  }

  it("accepts opaque provider model ids through chat request validation", () => {
    const parsed = validateChatRequest({
      requestId: "req_00000001",
      message: "hello",
      mode: "learning",
      language: "en",
      modelId: "pm-0123456789abcdef",
      exerciseId: "debug",
    });
    expect(parsed.modelId).toBe("pm-0123456789abcdef");
  });

  it("streams a mock provider answer, labels it mock and marks the turn", async () => {
    const { manager, deps, fast } = await setupProviderRuntime();
    manager.updateConfiguration("guest-hash", {
      defaultModelId: fast.id,
      fallbackEnabled: false,
      fallbackModelIds: [],
    });
    const result = await beginTurn({
      guestHash: "guest-hash",
      request: body({ modelId: fast.id }),
      deps,
    });
    const events = await runTurn(result);
    const meta = events.find((event) => event.type === "meta");
    expect(meta).toMatchObject({
      type: "meta",
      meta: {
        modelId: fast.id,
        simulated: true,
        mock: true,
        answeredByModelId: fast.id,
      },
    });
    const deltas = events
      .filter((event): event is Extract<TurnEvent, { type: "delta" }> => event.type === "delta")
      .map((event) => event.text)
      .join("");
    expect(deltas).toContain("Mock Tutor Fast");
    expect(events.at(-1)).toEqual({ type: "finish", finishReason: "stop" });
    const stored = deps.conversations.getForGuest("guest-hash");
    expect(stored?.turns[0].status).toBe("complete");
    expect(stored?.turns[0].assistantText).toContain("Mock Tutor Fast");
  });

  it("falls back before output and reports the actual answering model", async () => {
    const { manager, deps, outage, fast } = await setupProviderRuntime();
    manager.updateConfiguration("guest-hash", {
      defaultModelId: outage.id,
      fallbackEnabled: true,
      fallbackModelIds: [fast.id],
    });
    const result = await beginTurn({
      guestHash: "guest-hash",
      request: body({ modelId: outage.id, requestId: "req_provider_0002" }),
      deps,
    });
    const events = await runTurn(result);
    const metaEvents = events.filter(
      (event): event is Extract<TurnEvent, { type: "meta" }> => event.type === "meta",
    );
    expect(metaEvents).toHaveLength(2);
    expect(metaEvents[1].meta.answeredByModelId).toBe(fast.id);
    expect(metaEvents[1].meta.providerLabel).toContain("Mock Tutor Fast");
    const deltas = events
      .filter((event): event is Extract<TurnEvent, { type: "delta" }> => event.type === "delta")
      .map((event) => event.text)
      .join("");
    expect(deltas).toContain("Mock Tutor Fast");
    expect(deltas).not.toContain("Mock Outage");
  });

  it("does not fall back when authentication fails", async () => {
    const { manager, deps, authFailure, fast } = await setupProviderRuntime();
    manager.updateConfiguration("guest-hash", {
      defaultModelId: authFailure.id,
      fallbackEnabled: true,
      fallbackModelIds: [fast.id],
    });
    const result = await beginTurn({
      guestHash: "guest-hash",
      request: body({ modelId: authFailure.id, requestId: "req_provider_0003" }),
      deps,
    });
    const events = await runTurn(result);
    const error = events.find(
      (event): event is Extract<TurnEvent, { type: "error" }> => event.type === "error",
    );
    expect(error?.error.code).toBe("PROVIDER_UNAVAILABLE");
    expect(events.some((event) => event.type === "delta")).toBe(false);
    const stored = deps.conversations.getForGuest("guest-hash");
    expect(stored?.turns[0].status).toBe("error");
  });

  it("rejects unknown and upstream model strings at turn start", async () => {
    const { deps, fast } = await setupProviderRuntime();
    await expect(
      beginTurn({
        guestHash: "guest-hash",
        request: body({ modelId: "mock/tutor-fast" }),
        deps,
      }),
    ).rejects.toMatchObject({ code: "MODEL_NOT_AVAILABLE" });
    await expect(
      beginTurn({
        guestHash: "guest-hash",
        request: body({ modelId: `pm-${"f".repeat(16)}` }),
        deps,
      }),
    ).rejects.toMatchObject({ code: "MODEL_NOT_AVAILABLE" });
    const ok = await beginTurn({
      guestHash: "guest-hash",
      request: body({ modelId: fast.id, requestId: "req_provider_0004" }),
      deps,
    });
    expect(ok.meta.modelId).toBe(fast.id);
  });
});
