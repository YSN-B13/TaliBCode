import type { AppError } from "@/lib/domain/errors";
import type { CostClass } from "./types";

/**
 * Fallback policy.
 *
 * Fallbacks are opt-in, ordered, bounded and cost-monotonic. A free primary may
 * only fall back to free models; a paid primary may fall back to paid or free
 * models; an unknown-cost model may not fall back at all. Authentication,
 * rate-limit, validation, safety, empty-completion and spend failures are never
 * eligible for fallback, because retrying them would hide the real cause or
 * escalate cost.
 */

export const MAX_FALLBACKS = 3;

export interface FallbackCandidate {
  id: string;
  costClass: CostClass;
}

export type FallbackReason =
  | "disabled"
  | "too-many"
  | "duplicate"
  | "primary-included"
  | "unknown-cost"
  | "paid-escalation"
  | "unknown-primary";

export type FallbackValidation =
  | { ok: true; ids: string[] }
  | { ok: false; reason: FallbackReason };

export function validateFallbackChain(input: {
  enabled: boolean;
  primary: FallbackCandidate;
  fallbacks: readonly FallbackCandidate[];
  max?: number;
}): FallbackValidation {
  const { enabled, primary, fallbacks } = input;
  if (!enabled) return { ok: true, ids: [] };

  const max = input.max ?? MAX_FALLBACKS;
  if (fallbacks.length > max) return { ok: false, reason: "too-many" };
  if (primary.costClass === "unknown") return { ok: false, reason: "unknown-primary" };

  const seen = new Set<string>();
  for (const fallback of fallbacks) {
    if (seen.has(fallback.id)) return { ok: false, reason: "duplicate" };
    seen.add(fallback.id);
    if (fallback.id === primary.id) return { ok: false, reason: "primary-included" };
    if (fallback.costClass === "unknown") return { ok: false, reason: "unknown-cost" };
    if (primary.costClass === "free" && fallback.costClass !== "free") {
      return { ok: false, reason: "paid-escalation" };
    }
  }

  return { ok: true, ids: fallbacks.map((fallback) => fallback.id) };
}

/**
 * Only a provider outage before any output is retryable. Everything else —
 * including authentication, rate limits, safety, validation and spend — is a
 * terminal outcome for this request.
 */
export function isFallbackEligible(error: AppError): boolean {
  if (error.code !== "PROVIDER_UNAVAILABLE") return false;
  const kind = error.providerFailureKind;
  if (kind === "auth" || kind === "rate-limit" || kind === "validation") return false;
  return true;
}

/** Deterministic, content-free description for a refusal in tests and docs. */
export function describeFallbackReason(reason: FallbackReason): string {
  switch (reason) {
    case "disabled":
      return "fallbacks are disabled";
    case "too-many":
      return `at most ${MAX_FALLBACKS} fallbacks are allowed`;
    case "duplicate":
      return "the fallback list contains a duplicate";
    case "primary-included":
      return "the primary model cannot also be a fallback";
    case "unknown-cost":
      return "a fallback with unknown cost is not allowed";
    case "paid-escalation":
      return "a free model cannot fall back to a paid model";
    case "unknown-primary":
      return "a model with unknown cost cannot use fallbacks";
  }
}
