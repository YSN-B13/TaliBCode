import { AppError } from "@/lib/domain/errors";
import type { ProviderRuntimeConfig } from "./config";

/**
 * Minimal OpenAI-compatible streaming client.
 *
 * It uses `fetch` directly rather than an SDK so the repository does not gain a
 * second streaming protocol or an unapproved runtime dependency. The SSE parser
 * is deliberately small and defensive: it tolerates chunk boundaries that split
 * UTF-8 characters or JSON lines, ignores unknown event types, and treats a
 * stream that ends without a finish reason as incomplete.
 *
 * It never logs prompts, completions, credentials or provider response bodies.
 */

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface ProviderMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ProviderStreamRequest {
  messages: ProviderMessage[];
  maxOutputTokens: number;
  temperature: number;
  idempotencyKey: string;
  signal: AbortSignal;
}

export type ProviderFinishReason = "stop" | "length" | "safety" | "error";

export type ProviderStreamEvent =
  | { type: "text"; text: string }
  | { type: "usage"; inputTokens: number | null; outputTokens: number | null }
  | { type: "request-id"; id: string | null }
  | { type: "finish"; reason: ProviderFinishReason };

function abortError(): Error {
  const error = new Error("The provider stream was aborted.");
  error.name = "AbortError";
  return error;
}

function mapFinishReason(value: unknown): ProviderFinishReason {
  switch (value) {
    case "stop":
      return "stop";
    case "length":
      return "length";
    case "content_filter":
      return "safety";
    default:
      // Tool calls and function calls are out of scope for the MVP; treating
      // them as an error prevents a partial answer from looking complete.
      return "error";
  }
}

function retryAfterSeconds(response: Response): number | undefined {
  const raw = response.headers.get("retry-after");
  if (!raw) return undefined;
  const seconds = Number(raw);
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : undefined;
}

export class OpenAICompatibleProvider {
  constructor(
    private readonly config: ProviderRuntimeConfig,
    private readonly fetchImpl: FetchLike = (input, init) => fetch(input, init),
  ) {}

  async *stream(request: ProviderStreamRequest): AsyncGenerator<ProviderStreamEvent> {
    const url = `${this.config.baseUrl.replace(/\/$/, "")}/chat/completions`;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
      Authorization: `Bearer ${this.config.apiKey}`,
      "Idempotency-Key": request.idempotencyKey,
    };
    if (this.config.provider === "openrouter") {
      headers["HTTP-Referer"] = "https://talibcode.local";
      headers["X-Title"] = "TaliBCode";
    }

    const body: Record<string, unknown> = {
      model: this.config.upstreamModelId,
      messages: request.messages,
      stream: true,
      max_tokens: request.maxOutputTokens,
      temperature: request.temperature,
    };
    if (this.config.includeUsage) {
      body.stream_options = { include_usage: true };
    }

    const timeoutSignal =
      typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(this.config.timeoutMs) : undefined;
    const signal =
      timeoutSignal && typeof AbortSignal.any === "function"
        ? AbortSignal.any([request.signal, timeoutSignal])
        : request.signal;

    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal,
        // Never let a redirect replay the credential or move the request to a
        // destination that bypassed endpoint validation.
        redirect: "error",
        cache: "no-store",
      });
    } catch (error) {
      if (request.signal.aborted) throw abortError();
      void error;
      throw new AppError("PROVIDER_UNAVAILABLE", {
        detail: timeoutSignal?.aborted ? "provider timeout" : "provider network failure",
        providerFailureKind: timeoutSignal?.aborted ? "timeout" : "network",
      });
    }

    if (!response.ok) {
      const failureKind =
        response.status === 401 || response.status === 403
          ? "auth"
          : response.status === 429
            ? "rate-limit"
            : "server";
      throw new AppError("PROVIDER_UNAVAILABLE", {
        ...(retryAfterSeconds(response) !== undefined
          ? { retryAfterSeconds: retryAfterSeconds(response) }
          : {}),
        detail: `provider status ${response.status}`,
        providerFailureKind: failureKind,
      });
    }

    const headerRequestId = response.headers.get("x-request-id") ?? response.headers.get("cf-ray");
    if (headerRequestId) yield { type: "request-id", id: headerRequestId };

    if (!response.body) {
      throw new AppError("PROVIDER_UNAVAILABLE", {
        detail: "provider returned no body",
        providerFailureKind: "stream",
      });
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let finished = false;
    let sawDone = false;

    const processLine = function* (line: string): Generator<ProviderStreamEvent> {
      // Nothing after the terminal sentinel is accepted.
      if (sawDone) return;
      const trimmed = line.trim();
      if (trimmed.length === 0 || trimmed.startsWith(":") || !trimmed.startsWith("data:")) return;

      const payload = trimmed.slice(5).trim();
      if (payload === "[DONE]") {
        sawDone = true;
        return;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(payload);
      } catch {
        return;
      }
      if (typeof parsed !== "object" || parsed === null) return;
      const record = parsed as Record<string, unknown>;

      if (record.error) {
        throw new AppError("PROVIDER_UNAVAILABLE", {
          detail: "provider stream error",
          providerFailureKind: "stream",
        });
      }

      if (typeof record.id === "string" && record.id.length > 0) {
        yield { type: "request-id", id: record.id };
      }

      const usage = record.usage;
      if (typeof usage === "object" && usage !== null) {
        const usageRecord = usage as Record<string, unknown>;
        yield {
          type: "usage",
          inputTokens: typeof usageRecord.prompt_tokens === "number" ? usageRecord.prompt_tokens : null,
          outputTokens:
            typeof usageRecord.completion_tokens === "number" ? usageRecord.completion_tokens : null,
        };
      }

      const choices = record.choices;
      if (!Array.isArray(choices)) return;
      for (const choice of choices) {
        if (typeof choice !== "object" || choice === null) continue;
        const choiceRecord = choice as Record<string, unknown>;

        const delta = choiceRecord.delta;
        if (!finished && typeof delta === "object" && delta !== null) {
          const content = (delta as Record<string, unknown>).content;
          if (typeof content === "string" && content.length > 0) {
            yield { type: "text", text: content };
          } else if (Array.isArray(content)) {
            for (const part of content) {
              if (
                typeof part === "object" &&
                part !== null &&
                (part as Record<string, unknown>).type === "text" &&
                typeof (part as Record<string, unknown>).text === "string"
              ) {
                const text = (part as Record<string, unknown>).text as string;
                if (text.length > 0) yield { type: "text", text };
              }
            }
          }
        }

        if (!finished && typeof choiceRecord.finish_reason === "string") {
          finished = true;
          yield { type: "finish", reason: mapFinishReason(choiceRecord.finish_reason) };
        }
      }
    };

    try {
      for (;;) {
        let chunk: ReadableStreamReadResult<Uint8Array>;
        try {
          chunk = await reader.read();
        } catch (error) {
          if (request.signal.aborted) throw abortError();
          void error;
          throw new AppError("PROVIDER_UNAVAILABLE", {
            detail: timeoutSignal?.aborted ? "provider timeout" : "provider stream read failed",
            providerFailureKind: timeoutSignal?.aborted ? "timeout" : "stream",
          });
        }
        if (chunk.done) break;

        buffer += decoder.decode(chunk.value, { stream: true });
        let newline = buffer.indexOf("\n");
        while (newline >= 0) {
          const line = buffer.slice(0, newline).replace(/\r$/, "");
          buffer = buffer.slice(newline + 1);
          yield* processLine(line);
          newline = buffer.indexOf("\n");
        }
      }

      buffer += decoder.decode();
      if (buffer.trim().length > 0) {
        yield* processLine(buffer.replace(/\r$/, ""));
      }
    } finally {
      try {
        reader.releaseLock();
      } catch {
        // The reader is already released or the stream errored.
      }
    }

    if (!finished) {
      // A stream without a finish reason is either a provider-truncated answer
      // or a normal end that only sent `[DONE]`.
      yield { type: "finish", reason: sawDone ? "stop" : "error" };
    }
  }
}
