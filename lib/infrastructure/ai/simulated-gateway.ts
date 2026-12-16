import type {
  ChatModelGateway,
  ModelChunk,
  ModelRequest,
  ModelUsage,
} from "@/lib/application/ports";
import { AppError } from "@/lib/domain/errors";
import { estimateTokens } from "@/lib/learning/version";
import { simulateAnswer } from "./simulation";

/**
 * Deterministic, network-free model gateway.
 *
 * This is a *simulator*: it produces fixed text with fixed pacing and reports
 * synthetic usage. It never contacts a provider, never reads credentials and
 * never claims that anything was executed. Every response is labelled as
 * simulated in the stream metadata and in the UI.
 */
const CHUNK_CODE_POINTS = 20;
const DEFAULT_DELAY_MS = 10;
const SLOW_DELAY_MS = 220;
const ERROR_DELAY_MS = 15;

function abortError(): Error {
  const error = new Error("The simulated stream was aborted.");
  error.name = "AbortError";
  return error;
}

function delay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(abortError());
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    function onAbort(): void {
      clearTimeout(timer);
      signal.removeEventListener("abort", onAbort);
      reject(abortError());
    }
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

function splitIntoChunks(text: string, size: number): string[] {
  const codePoints = Array.from(text);
  const chunks: string[] = [];
  for (let index = 0; index < codePoints.length; index += size) {
    chunks.push(codePoints.slice(index, index + size).join(""));
  }
  return chunks;
}

function lastUserMessage(request: ModelRequest): string {
  for (let index = request.messages.length - 1; index >= 0; index -= 1) {
    if (request.messages[index].role === "user") return request.messages[index].content;
  }
  return "";
}

export class SimulatedChatGateway implements ChatModelGateway {
  readonly kind = "simulated" as const;
  readonly billing = "none" as const;

  maxTokens(request: ModelRequest): number {
    const input =
      request.system.reduce((total, section) => total + estimateTokens(section), 0) +
      request.messages.reduce((total, message) => total + estimateTokens(message.content), 0);
    return input + request.maxOutputTokens;
  }

  async *stream(request: ModelRequest, signal: AbortSignal): AsyncGenerator<ModelChunk> {
    const simulation = request.simulation;
    const scenario = simulation?.scenario ?? "answer";
    yield { type: "provider-ref", providerRequestId: `sim_${request.providerIdempotencyKey}` };

    if (scenario === "provider-error") {
      await delay(ERROR_DELAY_MS, signal);
      throw new AppError("PROVIDER_UNAVAILABLE");
    }

    const message = lastUserMessage(request);
    const text =
      scenario === "empty" || !simulation
        ? ""
        : simulateAnswer({ mode: simulation.mode, language: simulation.language, message });

    const usage = (): ModelUsage => ({
      inputTokens: this.maxTokens(request) - request.maxOutputTokens,
      outputTokens: estimateTokens(text),
    });

    const pause = scenario === "slow" ? SLOW_DELAY_MS : DEFAULT_DELAY_MS;
    for (const chunk of splitIntoChunks(text, CHUNK_CODE_POINTS)) {
      await delay(pause, signal);
      yield { type: "text", text: chunk };
    }

    await delay(pause, signal);
    yield { type: "usage", usage: usage() };
    yield { type: "finish", reason: "stop" };
  }
}
