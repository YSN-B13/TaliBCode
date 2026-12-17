import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/domain/errors";
import {
  PROVIDER_MODEL_ALLOWLIST,
  readProviderConfig,
  type ProviderEnv,
  type ProviderRuntimeConfig,
} from "@/lib/infrastructure/ai/provider/config";
import { createChatGateway } from "@/lib/infrastructure/ai/provider";
import {
  OpenAICompatibleProvider,
  type FetchLike,
  type ProviderStreamEvent,
} from "@/lib/infrastructure/ai/provider/openai-compatible";
import { ProviderChatGateway } from "@/lib/infrastructure/ai/provider/provider-gateway";

const encoder = new TextEncoder();

function validEnv(overrides: ProviderEnv = {}): ProviderEnv {
  return {
    NODE_ENV: "test",
    TALIB_REAL_INFERENCE: "approved",
    TALIB_PROVIDER: "cloudflare-workers-ai",
    TALIB_PROVIDER_API_KEY: `sk-${"a".repeat(40)}`,
    TALIB_PUBLIC_MODEL_ID: "sim-free-fast",
    TALIB_PROVIDER_MODEL: "@cf/qwen/qwen2.5-coder-32b-instruct",
    TALIB_CLOUDFLARE_ACCOUNT_ID: "a".repeat(32),
    TALIB_MAX_MONTHLY_SPEND_USD: "5",
    TALIB_DATA_HANDLING_ACK: "yes",
    TALIB_LEDGER: "durable",
    ...overrides,
  };
}

function config(overrides: Partial<ProviderRuntimeConfig> = {}): ProviderRuntimeConfig {
  return {
    provider: "openrouter",
    baseUrl: "https://openrouter.ai/api/v1",
    apiKey: `sk-${"a".repeat(40)}`,
    publicModelId: "sim-free-fast",
    upstreamModelId: PROVIDER_MODEL_ALLOWLIST.openrouter[0],
    maxMonthlySpendUsd: 5,
    timeoutMs: 60_000,
    includeUsage: true,
    ...overrides,
  };
}

function responseOf(body: string, init: ResponseInit = {}): Response {
  return new Response(encoder.encode(body), {
    status: 200,
    headers: { "content-type": "text/event-stream" },
    ...init,
  });
}

function streamResponseOf(parts: string[]): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const part of parts) controller.enqueue(encoder.encode(part));
      controller.close();
    },
  });
  return new Response(stream, { status: 200, headers: { "content-type": "text/event-stream" } });
}

function byteSplitResponse(body: string, splitAt: number): Response {
  const bytes = encoder.encode(body);
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes.slice(0, splitAt));
      controller.enqueue(bytes.slice(splitAt));
      controller.close();
    },
  });
  return new Response(stream, { status: 200, headers: { "content-type": "text/event-stream" } });
}

function fetchOf(response: Response | (() => Promise<Response>)): FetchLike {
  return async () => (typeof response === "function" ? response() : response);
}

async function collect(
  stream: AsyncGenerator<ProviderStreamEvent>,
): Promise<ProviderStreamEvent[]> {
  const events: ProviderStreamEvent[] = [];
  for await (const event of stream) events.push(event);
  return events;
}

function textOf(events: ProviderStreamEvent[]): string {
  return events
    .filter((event): event is Extract<ProviderStreamEvent, { type: "text" }> => event.type === "text")
    .map((event) => event.text)
    .join("");
}

function finishOf(events: ProviderStreamEvent[]): string | undefined {
  return events.find((event): event is Extract<ProviderStreamEvent, { type: "finish" }> => event.type === "finish")
    ?.reason;
}

const request = {
  messages: [{ role: "user" as const, content: "Pourquoi la boucle s'arrête-t-elle ?" }],
  maxOutputTokens: 200,
  temperature: 0.3,
  idempotencyKey: "req_12345678",
  signal: new AbortController().signal,
};

describe("provider readiness gate", () => {
  it("is disabled by default", () => {
    const readiness = readProviderConfig({});
    expect(readiness.ready).toBe(false);
    if (!readiness.ready) expect(readiness.reason).toBe("not_approved");
  });

  it("requires an allowlisted provider", () => {
    const readiness = readProviderConfig(validEnv({ TALIB_PROVIDER: "unknown-provider" }));
    expect(readiness.ready).toBe(false);
    if (!readiness.ready) expect(readiness.reason).toBe("unsupported_provider");
  });

  it("requires a credential of plausible length", () => {
    const readiness = readProviderConfig(validEnv({ TALIB_PROVIDER_API_KEY: "short" }));
    expect(readiness.ready).toBe(false);
    if (!readiness.ready) expect(readiness.reason).toBe("missing_credentials");
  });

  it("requires an enabled free catalogue model", () => {
    const readiness = readProviderConfig(validEnv({ TALIB_PUBLIC_MODEL_ID: "sim-paid-pro" }));
    expect(readiness.ready).toBe(false);
    if (!readiness.ready) expect(readiness.reason).toBe("public_model_not_available");
  });

  it("requires an allowlisted upstream model", () => {
    const readiness = readProviderConfig(validEnv({ TALIB_PROVIDER_MODEL: "not/allowed" }));
    expect(readiness.ready).toBe(false);
    if (!readiness.ready) expect(readiness.reason).toBe("model_not_allowlisted");
  });

  it("requires a positive spend cap", () => {
    const readiness = readProviderConfig(validEnv({ TALIB_MAX_MONTHLY_SPEND_USD: "0" }));
    expect(readiness.ready).toBe(false);
    if (!readiness.ready) expect(readiness.reason).toBe("missing_budget");
  });

  it("requires a data-handling acknowledgement", () => {
    const readiness = readProviderConfig(validEnv({ TALIB_DATA_HANDLING_ACK: "no" }));
    expect(readiness.ready).toBe(false);
    if (!readiness.ready) expect(readiness.reason).toBe("data_handling_unacknowledged");
  });

  it("refuses metered inference without a durable ledger", () => {
    const readiness = readProviderConfig(validEnv({ TALIB_LEDGER: "memory" }));
    expect(readiness.ready).toBe(false);
    if (!readiness.ready) expect(readiness.reason).toBe("accounting_not_durable");
  });

  it("accepts a fully configured openrouter deployment", () => {
    const upstream = PROVIDER_MODEL_ALLOWLIST.openrouter[0];
    const readiness = readProviderConfig(
      validEnv({ TALIB_PROVIDER: "openrouter", TALIB_PROVIDER_MODEL: upstream }),
    );
    expect(readiness.ready).toBe(true);
    if (readiness.ready) {
      expect(readiness.config.baseUrl).toBe("https://openrouter.ai/api/v1");
      expect(readiness.config.upstreamModelId).toBe(upstream);
    }
  });

  it("builds the Cloudflare account URL from a validated id", () => {
    const readiness = readProviderConfig(validEnv());
    expect(readiness.ready).toBe(true);
    if (readiness.ready) {
      expect(readiness.config.baseUrl).toBe(
        `https://api.cloudflare.com/client/v4/accounts/${"a".repeat(32)}/ai/v1`,
      );
    }
  });

  it("refuses the local provider in production", () => {
    const readiness = readProviderConfig(
      validEnv({ NODE_ENV: "production", TALIB_PROVIDER: "local-openai-compatible" }),
    );
    expect(readiness.ready).toBe(false);
    if (!readiness.ready) expect(readiness.reason).toBe("provider_unsupported_in_production");
  });

  it("composes the simulator unless every gate passes", () => {
    const composition = createChatGateway({});
    expect(composition.simulated).toBe(true);
    expect(composition.gateway.kind).toBe("simulated");
    expect(composition.gateway.billing).toBe("none");
  });

  it("composes a metered provider only when ready", () => {
    const composition = createChatGateway(validEnv());
    expect(composition.simulated).toBe(false);
    expect(composition.gateway.kind).toBe("provider");
    expect(composition.gateway.billing).toBe("metered");
  });
});

describe("OpenAI-compatible stream parser", () => {
  it("streams text, usage, request id and a finish reason", async () => {
    const provider = new OpenAICompatibleProvider(
      config(),
      fetchOf(
        streamResponseOf([
          'data: {"id":"gen-1","choices":[{"delta":{"content":"Bonjour "}}]}\n\n',
          'data: {"choices":[{"delta":{"content":"le monde"}}]}\n\n',
          'data: {"choices":[{"delta":{},"finish_reason":"stop"}],"usage":{"prompt_tokens":12,"completion_tokens":4}}\n\n',
          "data: [DONE]\n\n",
        ]),
      ),
    );

    const events = await collect(provider.stream(request));
    expect(textOf(events)).toBe("Bonjour le monde");
    expect(events).toContainEqual({ type: "usage", inputTokens: 12, outputTokens: 4 });
    expect(events).toContainEqual({ type: "request-id", id: "gen-1" });
    expect(finishOf(events)).toBe("stop");
  });

  it("reassembles a multi-byte character split across chunks", async () => {
    const body = 'data: {"choices":[{"delta":{"content":"Bonjour 🌍"}}]}\n\ndata: [DONE]\n\n';
    const emojiIndex = body.indexOf("🌍");
    const splitAt = encoder.encode(body.slice(0, emojiIndex)).length + 2;
    const provider = new OpenAICompatibleProvider(config(), fetchOf(byteSplitResponse(body, splitAt)));

    const events = await collect(provider.stream(request));
    expect(textOf(events)).toBe("Bonjour 🌍");
    expect(finishOf(events)).toBe("stop");
  });

  it("preserves multiline fenced code", async () => {
    const code = "```js\nfor (let i = 0; i < 3; i++) {\n  print(i);\n}\n```";
    const payload = JSON.stringify({ choices: [{ delta: { content: code } }] });
    const provider = new OpenAICompatibleProvider(
      config(),
      fetchOf(streamResponseOf([`data: ${payload}\n\n`, "data: [DONE]\n\n"])),
    );

    expect(textOf(await collect(provider.stream(request)))).toBe(code);
  });

  it("ignores malformed lines and unknown events", async () => {
    const provider = new OpenAICompatibleProvider(
      config(),
      fetchOf(
        streamResponseOf([
          ": comment\n\n",
          "event: ping\n\n",
          "data: {not json}\n\n",
          'data: {"choices":[{"delta":{"content":"ok"}}]}\n\n',
          "data: [DONE]\n\n",
        ]),
      ),
    );

    expect(textOf(await collect(provider.stream(request)))).toBe("ok");
  });

  it("works without usage metadata", async () => {
    const provider = new OpenAICompatibleProvider(
      config(),
      fetchOf(
        streamResponseOf([
          'data: {"choices":[{"delta":{"content":"ok"}}]}\n\n',
          "data: [DONE]\n\n",
        ]),
      ),
    );

    const events = await collect(provider.stream(request));
    expect(events.some((event) => event.type === "usage")).toBe(false);
    expect(finishOf(events)).toBe("stop");
  });

  it("marks a stream truncated before its terminal sentinel as incomplete", async () => {
    const provider = new OpenAICompatibleProvider(
      config(),
      fetchOf(streamResponseOf(['data: {"choices":[{"delta":{"content":"half"}}]}\n\n'])),
    );

    const events = await collect(provider.stream(request));
    expect(textOf(events)).toBe("half");
    expect(finishOf(events)).toBe("error");
  });

  it("does not accept text after a terminal finish", async () => {
    const provider = new OpenAICompatibleProvider(
      config(),
      fetchOf(
        streamResponseOf([
          'data: {"choices":[{"delta":{"content":"first"},"finish_reason":"stop"}]}\n\n',
          'data: {"choices":[{"delta":{"content":"late"}}]}\n\n',
          "data: [DONE]\n\n",
        ]),
      ),
    );

    expect(textOf(await collect(provider.stream(request)))).toBe("first");
  });

  it("maps HTTP 429 with Retry-After to a provider failure", async () => {
    const provider = new OpenAICompatibleProvider(
      config(),
      fetchOf(
        new Response("rate limited", {
          status: 429,
          headers: { "retry-after": "3" },
        }),
      ),
    );

    await expect(collect(provider.stream(request))).rejects.toMatchObject({
      code: "PROVIDER_UNAVAILABLE",
      retryAfterSeconds: 3,
    });
  });

  it("never follows redirects and never caches provider requests", async () => {
    let seen: RequestInit | undefined;
    const provider = new OpenAICompatibleProvider(config(), async (_input, init) => {
      seen = init;
      return streamResponseOf([
        'data: {"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n\n',
        "data: [DONE]\n\n",
      ]);
    });

    await collect(provider.stream(request));

    expect(seen?.redirect).toBe("error");
    expect(seen?.cache).toBe("no-store");
  });

  it("maps an authentication failure without leaking the body", async () => {
    const provider = new OpenAICompatibleProvider(
      config(),
      fetchOf(new Response("secret-looking upstream body", { status: 401 })),
    );

    const failure = await collect(provider.stream(request)).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(AppError);
    expect((failure as AppError).code).toBe("PROVIDER_UNAVAILABLE");
    expect((failure as AppError).message).not.toContain("secret-looking");
  });

  it("turns a stream error event into a provider failure", async () => {
    const provider = new OpenAICompatibleProvider(
      config(),
      fetchOf(streamResponseOf(['data: {"error":{"message":"upstream"}}\n\n'])),
    );

    await expect(collect(provider.stream(request))).rejects.toMatchObject({
      code: "PROVIDER_UNAVAILABLE",
    });
  });

  it("propagates cancellation as an AbortError", async () => {
    const controller = new AbortController();
    const provider = new OpenAICompatibleProvider(
      config(),
      async (_input, init) => {
        const signal = init?.signal;
        const stream = new ReadableStream<Uint8Array>({
          start(streamController) {
            signal?.addEventListener(
              "abort",
              () =>
                streamController.error(
                  Object.assign(new Error("aborted"), { name: "AbortError" }),
                ),
              { once: true },
            );
            setTimeout(() => controller.abort(), 5);
          },
        });
        return new Response(stream, { status: 200 });
      },
    );

    const failure = await collect(
      provider.stream({ ...request, signal: controller.signal }),
    ).catch((error: unknown) => error);
    expect((failure as Error).name).toBe("AbortError");
  });

  it("maps a stalled stream to a timeout failure", async () => {
    const provider = new OpenAICompatibleProvider(
      config({ timeoutMs: 10 }),
      async (_input, init) => {
        const signal = init?.signal;
        const stream = new ReadableStream<Uint8Array>({
          start(streamController) {
            signal?.addEventListener(
              "abort",
              () =>
                streamController.error(
                  Object.assign(new Error("aborted"), { name: "AbortError" }),
                ),
              { once: true },
            );
          },
        });
        return new Response(stream, { status: 200 });
      },
    );

    const failure = await collect(provider.stream(request)).catch((error: unknown) => error);
    expect((failure as AppError).code).toBe("PROVIDER_UNAVAILABLE");
    expect((failure as AppError).detail).toContain("timeout");
  });
});

describe("provider gateway", () => {
  it("rejects simulation context", async () => {
    const gateway = new ProviderChatGateway(
      config(),
      new OpenAICompatibleProvider(config(), fetchOf(responseOf(""))),
    );

    await expect(
      collect(
        gateway.stream(
          {
            modelId: "sim-free-fast",
            system: ["policy"],
            messages: [{ role: "user", content: "hi" }],
            maxOutputTokens: 100,
            temperature: 0.2,
            providerIdempotencyKey: "req_1",
            simulation: { scenario: "answer", mode: "learning", language: "en" },
          },
          new AbortController().signal,
        ) as AsyncGenerator<never>,
      ),
    ).rejects.toMatchObject({ code: "INTERNAL_ERROR" });
  });

  it("rejects a model that is not the configured allowlisted model", async () => {
    const gateway = new ProviderChatGateway(
      config(),
      new OpenAICompatibleProvider(config(), fetchOf(responseOf(""))),
    );

    await expect(
      collect(
        gateway.stream(
          {
            modelId: "sim-free-balanced",
            system: ["policy"],
            messages: [{ role: "user", content: "hi" }],
            maxOutputTokens: 100,
            temperature: 0.2,
            providerIdempotencyKey: "req_1",
          },
          new AbortController().signal,
        ) as AsyncGenerator<never>,
      ),
    ).rejects.toMatchObject({ code: "MODEL_NOT_AVAILABLE" });
  });

  it("maps provider events to the application chunk vocabulary", async () => {
    const gateway = new ProviderChatGateway(
      config(),
      new OpenAICompatibleProvider(
        config(),
        fetchOf(
          streamResponseOf([
            'data: {"id":"gen-2","choices":[{"delta":{"content":"ok"}}]}\n\n',
            'data: {"choices":[{"delta":{},"finish_reason":"length"}],"usage":{"prompt_tokens":3,"completion_tokens":1}}\n\n',
            "data: [DONE]\n\n",
          ]),
        ),
      ),
    );

    const chunks = [];
    for await (const chunk of gateway.stream(
      {
        modelId: "sim-free-fast",
        system: ["policy"],
        messages: [{ role: "user", content: "hi" }],
        maxOutputTokens: 100,
        temperature: 0.2,
        providerIdempotencyKey: "req_1",
      },
      new AbortController().signal,
    )) {
      chunks.push(chunk);
    }

    expect(chunks).toContainEqual({ type: "text", text: "ok" });
    expect(chunks).toContainEqual({
      type: "usage",
      usage: { inputTokens: 3, outputTokens: 1 },
    });
    expect(chunks).toContainEqual({ type: "provider-ref", providerRequestId: "gen-2" });
    expect(chunks).toContainEqual({ type: "finish", reason: "length" });
  });

  it("reserves a conservative amount that includes the output cap", () => {
    const gateway = new ProviderChatGateway(config());
    const reserved = gateway.maxTokens({
      modelId: "sim-free-fast",
      system: ["a".repeat(400)],
      messages: [{ role: "user", content: "b".repeat(400) }],
      maxOutputTokens: 100,
      temperature: 0.2,
      providerIdempotencyKey: "req_1",
    });
    expect(reserved).toBe(200 + 100 + 256);
  });
});
