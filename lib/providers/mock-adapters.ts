import type { ChatModelGateway, ModelChunk, ModelRequest } from "@/lib/application/ports";
import { AppError } from "@/lib/domain/errors";
import { estimateTokens } from "@/lib/learning/version";
import type { ModelDescriptor, NormalizedModel, ProviderAdapter, ProviderDefinition } from "./types";

/**
 * Deterministic provider adapters for Phase 5B.
 *
 * They never open a socket, read an environment secret or contact a provider.
 * The UI labels every result `mock-verified`. Live verification requires the
 * Phase 5A activation gates and founder approval (D-11).
 */

const MOCK_MODELS: Record<string, NormalizedModel[]> = {
  mock: [
    { upstreamId: "mock/tutor-fast", displayName: "Mock Tutor Fast", costClass: "free", contextWindow: 16_000, maxOutputTokens: 900 },
    { upstreamId: "mock/tutor-balanced", displayName: "Mock Tutor Balanced", costClass: "free", contextWindow: 16_000, maxOutputTokens: 1_200 },
    { upstreamId: "mock/outage", displayName: "Mock Outage (always fails)", costClass: "free", contextWindow: 8_000, maxOutputTokens: 800 },
    { upstreamId: "mock/auth-failure", displayName: "Mock Auth Failure (never falls back)", costClass: "free", contextWindow: 8_000, maxOutputTokens: 800 },
    { upstreamId: "mock/paid-pro", displayName: "Mock Paid Pro", costClass: "paid", contextWindow: 32_000, maxOutputTokens: 1_200 },
  ],
  openai: [
    { upstreamId: "gpt-4o-mini", displayName: "GPT-4o mini", costClass: "paid", contextWindow: 128_000, maxOutputTokens: 4_096 },
    { upstreamId: "gpt-4o", displayName: "GPT-4o", costClass: "paid", contextWindow: 128_000, maxOutputTokens: 4_096 },
  ],
  anthropic: [
    { upstreamId: "claude-3-5-haiku-latest", displayName: "Claude 3.5 Haiku", costClass: "paid", contextWindow: 200_000, maxOutputTokens: 4_096 },
    { upstreamId: "claude-3-7-sonnet-latest", displayName: "Claude 3.7 Sonnet", costClass: "paid", contextWindow: 200_000, maxOutputTokens: 8_192 },
  ],
  "google-gemini": [
    { upstreamId: "gemini-2.0-flash", displayName: "Gemini 2.0 Flash", costClass: "unknown", contextWindow: 1_000_000, maxOutputTokens: 8_192 },
  ],
  groq: [
    { upstreamId: "llama-3.3-70b-versatile", displayName: "Llama 3.3 70B", costClass: "unknown", contextWindow: 128_000, maxOutputTokens: 8_192 },
    { upstreamId: "llama-3.1-8b-instant", displayName: "Llama 3.1 8B Instant", costClass: "unknown", contextWindow: 128_000, maxOutputTokens: 8_192 },
  ],
  mistral: [
    { upstreamId: "mistral-large-latest", displayName: "Mistral Large", costClass: "unknown", contextWindow: 128_000, maxOutputTokens: 8_192 },
    { upstreamId: "codestral-latest", displayName: "Codestral", costClass: "unknown", contextWindow: 256_000, maxOutputTokens: 8_192 },
  ],
  openrouter: [
    { upstreamId: "openrouter/auto", displayName: "OpenRouter Auto", costClass: "unknown" },
    { upstreamId: "meta-llama/llama-3.3-70b-instruct:free", displayName: "Llama 3.3 70B (free variant)", costClass: "free" },
  ],
  "cloudflare-workers-ai": [],
  together: [
    { upstreamId: "meta-llama/Llama-3.3-70B-Instruct-Turbo", displayName: "Llama 3.3 70B Turbo", costClass: "paid", contextWindow: 128_000, maxOutputTokens: 8_192 },
  ],
  deepseek: [
    { upstreamId: "deepseek-chat", displayName: "DeepSeek Chat", costClass: "paid", contextWindow: 64_000, maxOutputTokens: 8_192 },
  ],
  xai: [
    { upstreamId: "grok-3-mini", displayName: "Grok 3 mini", costClass: "paid", contextWindow: 131_072, maxOutputTokens: 8_192 },
  ],
  cohere: [
    { upstreamId: "command-r-plus", displayName: "Command R+", costClass: "unknown", contextWindow: 128_000, maxOutputTokens: 4_096 },
  ],
  "github-models": [],
  ollama: [
    { upstreamId: "qwen2.5-coder:7b", displayName: "Qwen2.5 Coder 7B", costClass: "free", contextWindow: 32_768, maxOutputTokens: 4_096 },
    { upstreamId: "llama3.1:8b", displayName: "Llama 3.1 8B", costClass: "free", contextWindow: 32_768, maxOutputTokens: 4_096 },
  ],
  "lm-studio": [
    { upstreamId: "local-model", displayName: "Loaded local model", costClass: "free", contextWindow: 32_768, maxOutputTokens: 4_096 },
  ],
  "custom-openai-compatible": [
    { upstreamId: "custom/model", displayName: "Custom model (confirm the exact id)", costClass: "unknown" },
  ],
};

function mockModelList(providerId: string): NormalizedModel[] {
  return (MOCK_MODELS[providerId] ?? []).map((model) => ({ ...model }));
}

export function createMockProviderAdapter(definition: ProviderDefinition): ProviderAdapter {
  return {
    async testConnection({ fields, credentialSecret }) {
      if (definition.status === "planned" || definition.status === "unavailable") {
        return { ok: false, code: "PROVIDER_NOT_SUPPORTED" };
      }

      const requiresKey = definition.fields.some(
        (field) => field.key === "apiKey" && field.required,
      );
      if (requiresKey && credentialSecret.trim().length < 8) {
        return { ok: false, code: "CREDENTIAL_INVALID" };
      }

      for (const field of definition.fields) {
        // The API key is supplied as `credentialSecret`, never as a field.
        if (field.key === "apiKey") continue;
        if (field.required && (fields[field.key] ?? "").trim().length === 0) {
          return { ok: false, code: "INVALID_REQUEST" };
        }
      }

      const probe = credentialSecret.toLowerCase();
      if (probe.includes("fail")) return { ok: false, code: "PROVIDER_UNAVAILABLE" };
      if (probe.includes("invalid")) return { ok: false, code: "CREDENTIAL_INVALID" };
      if (probe.includes("ratelimit") || probe.includes("rate-limit")) {
        return { ok: false, code: "RATE_LIMITED" };
      }

      return { ok: true, accountLabel: `${definition.name} (mock)` };
    },

    async discoverModels() {
      if (!definition.supportsModelDiscovery) {
        throw new AppError("PROVIDER_NOT_SUPPORTED", { detail: "discovery is not implemented" });
      }
      return mockModelList(definition.id);
    },
  };
}

export interface MockChatGatewayOptions {
  definition: ProviderDefinition;
  model: ModelDescriptor;
}

/**
 * Deterministic chat gateway for one stored connection model.
 *
 * It refuses simulation context (defence in depth, like the real adapter),
 * checks that the public model id matches, and reports synthetic usage. It
 * never claims to have executed code or contacted a provider.
 */
export class MockProviderChatGateway implements ChatModelGateway {
  readonly kind = "mock-provider" as const;
  readonly billing = "none" as const;
  readonly mock = true;

  constructor(private readonly options: MockChatGatewayOptions) {}

  maxTokens(request: ModelRequest): number {
    const input =
      request.system.reduce((total, section) => total + estimateTokens(section), 0) +
      request.messages.reduce((total, message) => total + estimateTokens(message.content), 0);
    return input + request.maxOutputTokens + 256;
  }

  async *stream(request: ModelRequest, signal: AbortSignal): AsyncGenerator<ModelChunk> {
    if (request.simulation) {
      throw new AppError("INTERNAL_ERROR", {
        detail: "simulation context rejected by mock provider gateway",
      });
    }
    if (request.modelId !== this.options.model.id) {
      throw new AppError("MODEL_NOT_AVAILABLE");
    }

    const { definition, model } = this.options;
    if (model.upstreamId === "mock/outage") {
      throw new AppError("PROVIDER_UNAVAILABLE", {
        detail: "mock provider outage",
        providerFailureKind: "network",
      });
    }
    if (model.upstreamId === "mock/auth-failure") {
      throw new AppError("PROVIDER_UNAVAILABLE", {
        detail: "mock provider auth failure",
        providerFailureKind: "auth",
      });
    }

    const text =
      model.upstreamId === "mock/tutor-balanced"
        ? `Mock provider reply from ${definition.name} (${model.displayName}). No network request was made and no code was run. Take the reasoning one step at a time: identify the input, trace one iteration, then check the expected output.`
        : `Mock provider reply from ${definition.name} (${model.displayName}). No network request was made and no code was run.`;

    const chunks = text.match(/.{1,36}/g) ?? [text];
    yield { type: "provider-ref", providerRequestId: `mock_${model.id}` };
    for (const chunk of chunks) {
      if (signal.aborted) {
        const error = new Error("The mock provider stream was aborted.");
        error.name = "AbortError";
        throw error;
      }
      yield { type: "text", text: chunk };
    }
    const last = request.messages.at(-1)?.content ?? "";
    yield {
      type: "usage",
      usage: { inputTokens: estimateTokens(last), outputTokens: estimateTokens(text) },
    };
    yield { type: "finish", reason: "stop" };
  }
}

/** Exposed for tests and documentation. */
export const MOCK_PROVIDER_MODELS = MOCK_MODELS;
