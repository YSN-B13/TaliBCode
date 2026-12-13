/**
 * Core learning-domain types.
 *
 * This module is framework-free and has no I/O. It is the shared vocabulary of
 * the learning policy, the application layer and the UI.
 *
 * `allowCompleteSolution` is a *proposed* value derived from the PRD's FR-03
 * matrix. The definitive boundary is founder decision D-10 and is reported to
 * the UI as `modeDecisionStatus: "proposed-d10-default"`.
 */

export const ASSISTANCE_MODES = ["learning", "execution"] as const;
export type AssistanceMode = (typeof ASSISTANCE_MODES)[number];

export const LANGUAGES = ["en", "fr"] as const;
export type Language = (typeof LANGUAGES)[number];

export function isAssistanceMode(value: unknown): value is AssistanceMode {
  return typeof value === "string" && (ASSISTANCE_MODES as readonly string[]).includes(value);
}

export function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && (LANGUAGES as readonly string[]).includes(value);
}

/** Exercise background supplied by the local catalogue; always treated as data. */
export interface ExerciseContext {
  id: string;
  title: string;
  statement: string;
  language?: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

/**
 * Guardrail flags are informational for reviewers and tests. They do not grant
 * capabilities: no tool is ever exposed to the model.
 */
export interface GuardrailFlags {
  allowCompleteSolution: boolean;
  requireAttemptReviewFirst: boolean;
  forbidExecutionClaims: true;
}

export interface PromptPlan {
  policyVersion: string;
  mode: AssistanceMode;
  language: Language;
  /** Ordered, server-owned policy messages. */
  system: string[];
  messages: ChatMessage[];
  maxOutputTokens: number;
  temperature: number;
  guardrails: GuardrailFlags;
  /** Which decision the guardrail values come from. Never claims approval. */
  modeDecisionStatus: "proposed-d10-default";
  context: {
    droppedMessages: number;
    truncatedMessage: boolean;
    estimatedInputTokens: number;
  };
}
