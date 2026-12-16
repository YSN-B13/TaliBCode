/**
 * Version stamp for the learning policy. Bump whenever prompt content or
 * guardrail behaviour changes so a stored turn can be explained later.
 */
export const POLICY_VERSION = "2026-12-14.1";

/**
 * Bounded context limits. These are prototype values, not founder-approved
 * limits (D-09/D-11). They are exported so tests and the UI copy agree.
 */
export const CONTEXT_LIMITS = {
  maxHistoryMessages: 12,
  maxInputTokens: 6_000,
  maxMessageChars: 8_000,
  maxMessageBytes: 32_768,
  maxExerciseStatementChars: 2_000,
} as const;

/** Rough token estimate. Deliberately deterministic; never provider-specific. */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}
