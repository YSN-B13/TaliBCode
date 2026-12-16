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

/**
 * Explicit reservation lifecycle for one request on one scope.
 *
 * `reserved`   — funds are held, but nothing was sent to a provider.
 * `dispatched` — a provider request may have started; billing may have occurred.
 * `settled`    — the actual (or conservative) amount has been charged.
 * `unknown`    — dispatch happened but billing/usage is unknown; the hold stays
 *                counted and can never be released.
 * `released`   — provably never dispatched, so the hold was returned.
 */
export type ReservationState = "reserved" | "dispatched" | "settled" | "unknown" | "released";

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

  /**
   * Request-scoped lifecycle. A hold is atomic and tied to a server-issued
   * request id, so settlement and release cannot be confused with another turn.
   */
  hold(scope: string, requestId: string, amount: number): boolean;
  markDispatched(scope: string, requestId: string): void;
  /** Converts a held amount into spend. No-op after release or unknown. */
  settleRequest(scope: string, requestId: string, spentAmount: number): void;
  /** Keeps the held amount counted forever because billing is unknown. */
  markUnknown(scope: string, requestId: string): void;
  /** Returns a hold only while it is still provably undispatched. */
  releaseHold(scope: string, requestId: string): void;
  reservationState(scope: string, requestId: string): ReservationState | undefined;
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
  /**
   * Whether a request can incur provider billing. Omitted values are treated
   * as `metered` (fail-closed): a missing declaration must never release funds
   * that a provider may already have consumed.
   */
  readonly billing?: "none" | "metered";
  /**
   * Whether this gateway is the deterministic in-repo simulator, a real
   * provider adapter, or a deterministic mock provider. Omitted values are
   * treated as a real provider adapter: simulation context is not forwarded.
   */
  readonly kind?: "simulated" | "provider" | "mock-provider";
  /** True only when no network request and no real model call can occur. */
  readonly mock?: boolean;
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
