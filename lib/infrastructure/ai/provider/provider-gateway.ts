import type { ChatModelGateway, ModelChunk, ModelRequest } from "@/lib/application/ports";
import { AppError } from "@/lib/domain/errors";
import { estimateTokens } from "@/lib/learning/version";
import type { ProviderRuntimeConfig } from "./config";
import { OpenAICompatibleProvider, type ProviderStreamEvent } from "./openai-compatible";

/**
 * Provider-backed gateway. It is a thin translation layer between the
 * provider-neutral application port and the OpenAI-compatible transport.
 *
 * The browser never supplies a provider URL, credential, system prompt or raw
 * upstream model string. The upstream model is server-configured and the public
 * model id must match the configured allowlist entry.
 */
export class ProviderChatGateway implements ChatModelGateway {
  readonly kind = "provider" as const;
  readonly billing = "metered" as const;

  constructor(
    private readonly config: ProviderRuntimeConfig,
    private readonly provider = new OpenAICompatibleProvider(config),
  ) {}

  maxTokens(request: ModelRequest): number {
    const input =
      request.system.reduce((total, section) => total + estimateTokens(section), 0) +
      request.messages.reduce((total, message) => total + estimateTokens(message.content), 0);
    // A small safety margin covers role markers and provider-side formatting.
    return input + request.maxOutputTokens + 256;
  }

  async *stream(request: ModelRequest, signal: AbortSignal): AsyncGenerator<ModelChunk> {
    if (request.simulation) {
      // Defence in depth: simulation context is a prototype-only concept and
      // must never be forwarded to a real provider.
      throw new AppError("INTERNAL_ERROR", { detail: "simulation context rejected by provider gateway" });
    }
    if (request.modelId !== this.config.publicModelId) {
      throw new AppError("MODEL_NOT_AVAILABLE");
    }

    const messages = [
      { role: "system" as const, content: request.system.join("\n\n") },
      ...request.messages.map((message) => ({
        role: message.role,
        content: message.content,
      })),
    ];

    const events = this.provider.stream({
      messages,
      maxOutputTokens: request.maxOutputTokens,
      temperature: request.temperature,
      idempotencyKey: request.providerIdempotencyKey,
      signal,
    });

    for await (const event of events) {
      yield mapEvent(event);
    }
  }
}

function mapEvent(event: ProviderStreamEvent): ModelChunk {
  switch (event.type) {
    case "text":
      return { type: "text", text: event.text };
    case "usage":
      return {
        type: "usage",
        usage: { inputTokens: event.inputTokens, outputTokens: event.outputTokens },
      };
    case "request-id":
      return { type: "provider-ref", providerRequestId: event.id };
    case "finish":
      return { type: "finish", reason: event.reason };
  }
}
