import type { ErrorCode } from "@/lib/domain/errors";
import type { GuardrailCode } from "@/lib/learning/guardrails";
import type { AssistanceMode, ChatMessage, Language } from "@/lib/learning/types";

/**
 * Ports. The application layer depends on these interfaces only; concrete
 * adapters live in `lib/infrastructure`. No SDK or framework type crosses them.
 */

export interface Clock {
  now(): number;
}

export interface GuestRecord {
  id: string;
  createdAt: number;
  lastSeenAt: number;
  expiresAt: number;
}

export interface GuestStore {
  get(id: string): GuestRecord | undefined;
  put(record: GuestRecord): void;
}

export type TurnStatus = "streaming" | "complete" | "incomplete" | "error" | "cancelled";

export interface ConversationTurn {
  id: string;
  requestId: string;
  userText: string;
  assistantText: string;
  status: TurnStatus;
  errorCode?: ErrorCode;
  guardrail?: GuardrailCode;
  inputTokens?: number;
  outputTokens?: number;
  createdAt: number;
}

export interface Conversation {
  id: string;
  guestHash: string;
  createdAt: number;
  lastSeenAt: number;
  expiresAt: number;
  language: Language;
  mode: AssistanceMode;
  modelId: string;
  turns: ConversationTurn[];
  activeRequestId?: string;
}

export interface ConversationStore {
  /** Returns a live (non-expired) conversation owned by this guest hash. */
  getForGuest(guestHash: string): Conversation | undefined;
  save(conversation: Conversation): void;
  remove(conversationId: string): void;
  /** Removes the guest's conversation. Returns true when one existed. */
  clearForGuest(guestHash: string): boolean;
}

export interface SpendLedger {
  /** Atomically holds `amount`; false when the scope cannot afford it. */
  reserve(scope: string, amount: number): boolean;
  /** Returns held funds for a request that provably never reached a provider. */
  release(scope: string, amount: number): void;
  /** Converts a hold into spend, using the conservative amount when usage is unknown. */
  settle(scope: string, reservedAmount: number, spentAmount: number): void;
  remaining(scope: string): number;
  /** Prototype-only: makes a scope unaffordable so denial paths can be exercised. */
  exhaust(scope: string): void;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds?: number;
}

export interface RateLimiter {
  take(key: string, limit: number, windowMs: number): RateLimitResult;
}

export type SimulationScenario = "answer" | "slow" | "empty" | "provider-error";

export interface ModelRequest {
  modelId: string;
  system: string[];
  messages: ChatMessage[];
  maxOutputTokens: number;
  temperature: number;
  providerIdempotencyKey: string;
  /**
   * Prototype-only simulation context. A real provider adapter must ignore or
   * reject this field: mode and language are already encoded in `system`. It
   * exists so deterministic failure paths are testable without a network or
   * credentials, and it is removed when a provider is adopted.
   */
  simulation?: {
    scenario: SimulationScenario;
    mode: AssistanceMode;
    language: Language;
  };
}

export interface ModelUsage {
  inputTokens: number | null;
  outputTokens: number | null;
}

export type ModelChunk =
  | { type: "text"; text: string }
  | { type: "usage"; usage: ModelUsage }
  | { type: "provider-ref"; providerRequestId: string | null }
  | { type: "finish"; reason: "stop" | "length" | "safety" | "error" };

export interface ChatModelGateway {
  stream(request: ModelRequest, signal: AbortSignal): AsyncIterable<ModelChunk>;
  /** Conservative maximum token count used for reservation. */
  maxTokens(request: ModelRequest): number;
}

export interface TelemetryEvent {
  event: "turn";
  status: TurnStatus;
  code?: ErrorCode;
  lane: "free" | "paid";
  modelId: string;
  policyVersion: string;
  durationMs: number;
  inputTokens?: number;
  outputTokens?: number;
}

export interface Telemetry {
  turn(event: TelemetryEvent): void;
}
