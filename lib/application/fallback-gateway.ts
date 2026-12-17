import type { ChatModelGateway, ModelChunk, ModelRequest } from "./ports";
import { toAppError } from "@/lib/domain/errors";
import { isFallbackEligible } from "@/lib/providers/fallback";

/**
 * Ordered, pre-output-only fallback across model gateways.
 *
 * It never switches after the first text chunk, so a student never receives two
 * partial answers glued together. Only a provider outage is eligible; the
 * policy module rejects auth, rate-limit, validation and spend failures.
 */

export interface FallbackCandidateGateway {
  id: string;
  gateway: ChatModelGateway;
}

export interface FallbackAttempt {
  modelId: string;
  outcome: "success" | "failed";
  errorCode?: string;
  durationMs: number;
}

export class FallbackChatGateway implements ChatModelGateway {
  readonly kind: "simulated" | "provider" | "mock-provider";
  readonly billing: "none" | "metered";
  readonly mock: boolean;
  readonly attempts: FallbackAttempt[] = [];
  private answered: string;

  constructor(
    private readonly candidates: readonly FallbackCandidateGateway[],
    private readonly clock: () => number = () => Date.now(),
  ) {
    if (candidates.length === 0) {
      throw new Error("A fallback gateway needs at least one candidate.");
    }
    const kinds = candidates.map((candidate) => candidate.gateway.kind ?? "provider");
    this.kind = kinds.every((kind) => kind === "simulated")
      ? "simulated"
      : kinds.every((kind) => kind === "mock-provider")
        ? "mock-provider"
        : "provider";
    this.billing = candidates.some(
      (candidate) => (candidate.gateway.billing ?? "metered") !== "none",
    )
      ? "metered"
      : "none";
    this.mock = candidates.every((candidate) => candidate.gateway.mock === true);
    this.answered = candidates[0].id;
  }

  /** The model that actually produced the answer. */
  get answeredModelId(): string {
    return this.answered;
  }

  /** Number of candidates that were tried and failed before this point. */
  get failedAttemptCount(): number {
    return this.attempts.reduce(
      (count, attempt) => count + (attempt.outcome === "failed" ? 1 : 0),
      0,
    );
  }

  /**
   * Cumulative worst-case reservation.
   *
   * Every eligible candidate may be dispatched, and a failed attempt can still
   * be billed for the input it consumed. Reserving only the largest single
   * estimate would let N billable attempts exceed the held amount, so the
   * reservation is the sum of all candidate estimates. The turn then settles
   * the full reservation whenever any attempt failed, because the failed
   * attempts' real usage is unknown.
   */
  maxTokens(request: ModelRequest): number {
    return this.candidates.reduce(
      (total, candidate) =>
        total + candidate.gateway.maxTokens({ ...request, modelId: candidate.id }),
      0,
    );
  }

  async *stream(request: ModelRequest, signal: AbortSignal): AsyncGenerator<ModelChunk> {
    let emitted = false;

    for (let index = 0; index < this.candidates.length; index += 1) {
      const candidate = this.candidates[index];
      const startedAt = this.clock();
      try {
        for await (const chunk of candidate.gateway.stream(
          { ...request, modelId: candidate.id },
          signal,
        )) {
          if (chunk.type === "text" && chunk.text.length > 0) emitted = true;
          yield chunk;
        }
        this.answered = candidate.id;
        this.attempts.push({
          modelId: candidate.id,
          outcome: "success",
          durationMs: Math.max(0, this.clock() - startedAt),
        });
        return;
      } catch (error) {
        const appError = toAppError(error);
        this.attempts.push({
          modelId: candidate.id,
          outcome: "failed",
          errorCode: appError.code,
          durationMs: Math.max(0, this.clock() - startedAt),
        });

        const isLast = index === this.candidates.length - 1;
        if (emitted || signal.aborted || isLast || !isFallbackEligible(appError)) {
          throw error;
        }
        // A provider outage before any output: try the next ordered candidate.
      }
    }
  }
}
