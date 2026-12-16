import {
  buildCodeReviewSection,
  buildContextSection,
  buildExerciseSection,
  buildFormatSection,
  buildIdentitySection,
  buildLanguageSection,
  getModePolicy,
} from "./mode-policy";
import type { AssistanceMode, ChatMessage, ExerciseContext, Language, PromptPlan } from "./types";
import { CONTEXT_LIMITS, POLICY_VERSION, estimateTokens } from "./version";

export interface BuildLearningContextInput {
  mode: AssistanceMode;
  language: Language;
  exercise?: ExerciseContext;
  /** Committed conversation history, oldest first. */
  history?: readonly ChatMessage[];
  /** The validated student message for this turn. */
  message: string;
}

/**
 * Deterministic, side-effect-free prompt assembly.
 *
 * The same input always produces the same plan: no timestamps, no random ids,
 * no locale-time formatting. Everything the model sees is server-owned.
 */
export function buildLearningContext(input: BuildLearningContextInput): PromptPlan {
  const policy = getModePolicy(input.mode);

  const system = [
    buildIdentitySection(),
    `2. TASK POLICY — ${input.mode === "learning" ? "LEARNING MODE" : "EXECUTION MODE"}\n${policy.taskSection}`,
    buildLanguageSection(input.language),
    buildContextSection(),
  ];
  if (input.exercise) {
    system.push(buildExerciseSection(input.exercise, CONTEXT_LIMITS.maxExerciseStatementChars));
  }
  system.push(buildFormatSection());
  system.push(buildCodeReviewSection());
  system.push(`7. CLOSING INSTRUCTION\n${policy.closer}`);

  const { kept, droppedMessages } = boundHistory(input.history ?? []);
  const message = input.message.slice(0, CONTEXT_LIMITS.maxMessageChars);
  const messages: ChatMessage[] = [...kept, { role: "user", content: message }];

  const estimatedInputTokens =
    system.reduce((total, section) => total + estimateTokens(section), 0) +
    messages.reduce((total, item) => total + estimateTokens(item.content), 0);

  return {
    policyVersion: POLICY_VERSION,
    mode: input.mode,
    language: input.language,
    system,
    messages,
    maxOutputTokens: policy.maxOutputTokens,
    temperature: policy.temperature,
    guardrails: policy.guardrails,
    modeDecisionStatus: "proposed-default",
    context: {
      droppedMessages,
      truncatedMessage: input.message.length > CONTEXT_LIMITS.maxMessageChars,
      estimatedInputTokens,
    },
  };
}

/**
 * Keeps the newest turns, then enforces a token budget by dropping the oldest
 * message first. Dropping is explicit in the returned count; nothing is
 * silently summarised or invented.
 */
export function boundHistory(history: readonly ChatMessage[]): {
  kept: ChatMessage[];
  droppedMessages: number;
} {
  const normalized = history
    .filter(
      (item) =>
        (item.role === "user" || item.role === "assistant") &&
        typeof item.content === "string" &&
        item.content.trim().length > 0,
    )
    .map((item) => ({ role: item.role, content: item.content.trim() }));

  let start = Math.max(0, normalized.length - CONTEXT_LIMITS.maxHistoryMessages);
  let kept = normalized.slice(start);

  let tokens = kept.reduce((total, item) => total + estimateTokens(item.content), 0);
  while (kept.length > 1 && tokens > CONTEXT_LIMITS.maxInputTokens) {
    tokens -= estimateTokens(kept[0].content);
    kept = kept.slice(1);
    start += 1;
  }

  return { kept, droppedMessages: start };
}
