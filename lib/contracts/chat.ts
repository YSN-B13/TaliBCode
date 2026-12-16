import type { ErrorCode } from "@/lib/domain/errors";
import type { GuardrailCode } from "@/lib/learning/guardrails";
import type { AssistanceMode, Language } from "@/lib/learning/types";

/**
 * The public streaming contract between the route handler and the browser.
 *
 * The wire format is the AI SDK UI Message Stream: one `data: <json>` line per
 * chunk, terminated by `data: [DONE]`. Only the documented subset below is
 * emitted; `data-guardrail` is a Phase 4 addition, recorded in the design.
 */
export interface TurnMeta {
  conversationId: string;
  requestId: string;
  messageId: string;
  modelId: string;
  mode: AssistanceMode;
  language: Language;
  lane: "free" | "paid";
  policyVersion: string;
  /**
   * True when the reply came from the deterministic in-repo simulator or a
   * deterministic mock provider. Never true for a live model.
   */
  simulated: boolean;
  /** True only when no network request and no real model call could occur. */
  mock?: boolean;
  /** Model that actually produced the answer (may differ after a fallback). */
  answeredByModelId?: string;
  /** Human-readable label of the answering model, when not a catalogue model. */
  providerLabel?: string;
}

export type TalibUIChunk =
  | { type: "start"; messageId: string }
  | { type: "data-meta"; data: TurnMeta }
  | { type: "text-start"; id: string }
  | { type: "text-delta"; id: string; delta: string }
  | { type: "text-end"; id: string }
  | { type: "data-guardrail"; data: { code: GuardrailCode } }
  | { type: "finish"; finishReason: "stop" | "length" }
  | { type: "error"; errorText: string; data: { code: ErrorCode; retryAfterSeconds?: number } };

export interface ConversationTurnView {
  id: string;
  userText: string;
  assistantText: string;
  status: "complete" | "incomplete" | "error" | "cancelled";
  errorCode?: ErrorCode;
  guardrail?: GuardrailCode;
  createdAt: string;
}

export interface ConversationView {
  conversationId: string;
  expiresAt: string;
  mode: AssistanceMode;
  language: Language;
  modelId: string;
  turns: ConversationTurnView[];
}
