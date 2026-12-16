/**
 * Deterministic post-generation checks. No second model, no grading, no
 * mastery estimation. The execution-claim scan is a heuristic safety net, not
 * a guarantee: it is documented as such in the prototype specification.
 *
 * Checks never rewrite the reply. They return a code, and the UI renders the
 * localized notice from the i18n catalogue, so the streamed text, the stored
 * text and a reloaded transcript stay identical.
 */

export type GuardrailCode = "EXECUTION_CLAIM" | "INCOMPLETE";

export type CompletionCheck =
  | { ok: true; text: string; incomplete: boolean; guardrail?: GuardrailCode }
  | { ok: false; code: "EMPTY_COMPLETION" };

const CLAIM_PATTERNS: readonly RegExp[] = [
  /\bI (?:ran|executed|compiled|tested)\b/i,
  /\bI(?:'ve| have) (?:run|executed|compiled|tested)\b/i,
  /\b(?:the )?tests? (?:pass(?:ed|es)?|fail(?:ed|s)?)\b/i,
  /\b(?:the )?(?:output|result) (?:is|was) shown\b/i,
  /\bj'ai (?:exécuté|lancé|testé|compilé)/i,
  /\b(?:les )?tests? (?:passent|échouent|ont réussi|ont échoué)\b/i,
  /\b(?:la )?sortie (?:est|était) affichée\b/i,
];

const NEGATION_PATTERN =
  /\b(?:can't|cannot|can not|unable to|not able to|didn't|did not|never|without running|without executing|no tools?)\b|\b(?:je ne peux pas|je n'ai pas|ne peut pas|n'a pas|sans exécuter|sans lancer|pas de terminal)\b/i;

/** True when a sentence asserts that code was executed or its output observed. */
export function hasExecutionClaim(text: string): boolean {
  const sentences = text.split(/(?<=[.!?…])\s+|\n+/).filter((sentence) => sentence.trim().length > 0);
  for (const sentence of sentences) {
    if (!CLAIM_PATTERNS.some((pattern) => pattern.test(sentence))) continue;
    if (NEGATION_PATTERN.test(sentence)) continue;
    return true;
  }
  return false;
}

export interface CheckCompletionInput {
  text: string;
  finishReason: "stop" | "length" | "safety" | "error";
}

export function checkCompletion({ text, finishReason }: CheckCompletionInput): CompletionCheck {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return { ok: false, code: "EMPTY_COMPLETION" };
  }

  // `safety` and `error` are never presented as a complete answer. A safety
  // stop or a truncated provider stream must remain visibly incomplete.
  const incomplete = finishReason !== "stop";
  if (hasExecutionClaim(trimmed)) {
    return { ok: true, text: trimmed, incomplete, guardrail: "EXECUTION_CLAIM" };
  }

  return {
    ok: true,
    text: trimmed,
    incomplete,
    ...(incomplete ? { guardrail: "INCOMPLETE" as const } : {}),
  };
}
