import { LIMITS } from "@/lib/config/limits";
import { findModel, type ModelCatalogueEntry } from "@/lib/config/models";
import type { TurnMeta } from "@/lib/contracts/chat";
import { AppError, toAppError } from "@/lib/domain/errors";
import { checkCompletion } from "@/lib/learning/guardrails";
import type { GuardrailCode } from "@/lib/learning/guardrails";
import { buildLearningContext } from "@/lib/learning/prompt-builder";
import type { ChatMessage } from "@/lib/learning/types";
import { estimateTokens } from "@/lib/learning/version";
import type { ExerciseContext } from "@/lib/learning/types";
import { defaultSimulationPrompt, parsePrototypeCommand, scenarioForControl } from "./prototype-commands";
import { resolveExerciseContext } from "./exercises";
import { FallbackChatGateway } from "./fallback-gateway";
import type { AuthorizedModel, AuthorizedModelResolver } from "@/lib/providers/types";
import type {
  ChatModelGateway,
  Clock,
  Conversation,
  ConversationStore,
  ConversationTurn,
  ModelUsage,
  RateLimiter,
  SpendLedger,
  Telemetry,
} from "./ports";
import type { ChatRequestBody } from "./validate-chat-request";

export interface SendMessageDependencies {
  clock: Clock;
  conversations: ConversationStore;
  ledger: SpendLedger;
  rateLimiter: RateLimiter;
  gateway: ChatModelGateway;
  telemetry: Telemetry;
  /**
   * Optional owner-scoped resolver for provider-managed models. When it returns
   * a model, the gateway and limits come from that model, not the default one.
   * The browser only ever sends the server-issued opaque model id.
   */
  modelResolver?: AuthorizedModelResolver;
}

interface TurnModel {
  id: string;
  lane: "free" | "paid";
  gateway: ChatModelGateway;
  fallbacks: AuthorizedModel[];
  mock: boolean;
  providerLabel?: string;
  maxOutputTokens?: number;
  temperature?: number;
}

function fromAuthorized(model: AuthorizedModel): TurnModel {
  return {
    id: model.id,
    lane: model.lane,
    gateway: model.gateway,
    fallbacks: model.fallbacks,
    mock: model.mock,
    providerLabel: model.label,
    maxOutputTokens: model.maxOutputTokens,
    temperature: model.temperature,
  };
}

export type TurnEvent =
  | { type: "meta"; meta: TurnMeta }
  | { type: "delta"; text: string }
  | { type: "guardrail"; code: GuardrailCode }
  | { type: "finish"; finishReason: "stop" | "length" }
  | { type: "error"; error: AppError };

export interface BeginTurnResult {
  conversationId: string;
  meta: TurnMeta;
  /** Runs the turn. The caller supplies the client-abort signal. */
  run: (signal: AbortSignal) => AsyncGenerator<TurnEvent>;
}

const MAX_STORED_TURNS = 40;

function guestScope(guestHash: string): string {
  return `guest:${guestHash}`;
}

function laneScope(lane: "free" | "paid"): string {
  return lane === "free" ? "global:free" : "global:paid";
}

function historyOf(conversation: Conversation): ChatMessage[] {
  const messages: ChatMessage[] = [];
  for (const turn of conversation.turns) {
    messages.push({ role: "user", content: turn.userText });
    if (
      (turn.status === "complete" || turn.status === "incomplete") &&
      turn.assistantText.trim().length > 0
    ) {
      messages.push({ role: "assistant", content: turn.assistantText });
    }
  }
  return messages;
}

/**
 * Starts one turn: validates ownership-facing state, applies rate and budget
 * controls, builds the prompt plan, reserves budget, records the user message
 * and returns a generator that performs the simulated dispatch and settles.
 *
 * Throws `AppError` for every failure that must be reported before streaming
 * starts (HTTP status mapping happens in the route).
 */
export async function beginTurn(input: {
  guestHash: string;
  request: ChatRequestBody;
  deps: SendMessageDependencies;
}): Promise<BeginTurnResult> {
  const { guestHash, request, deps } = input;
  const { clock, conversations, ledger, rateLimiter, telemetry } = deps;
  const now = clock.now();

  const rate = rateLimiter.take(guestScope(guestHash), LIMITS.guestRequestsPerWindow, LIMITS.rateWindowMs);
  if (!rate.allowed) {
    throw new AppError("RATE_LIMITED", { retryAfterSeconds: rate.retryAfterSeconds });
  }

  const authorized = deps.modelResolver?.resolve(guestHash, request.modelId);
  let model: TurnModel;
  if (authorized) {
    model = fromAuthorized(authorized);
  } else {
    const foundModel = findModel(request.modelId);
    if (!foundModel) throw new AppError("MODEL_NOT_AVAILABLE");
    if (!foundModel.enabled || !foundModel.available) {
      // Paid access is not enabled: fail loudly, never substitute a free model.
      throw new AppError("BUDGET_EXHAUSTED", { detail: "model disabled" });
    }
    const catalogueEntry: ModelCatalogueEntry = foundModel;
    model = {
      id: catalogueEntry.id,
      lane: catalogueEntry.lane,
      gateway: deps.gateway,
      fallbacks: [],
      mock: deps.gateway.mock === true,
    };
  }

  const executionGateway: ChatModelGateway =
    model.fallbacks.length > 0
      ? new FallbackChatGateway([
          { id: model.id, gateway: model.gateway },
          ...model.fallbacks.map((fallback) => ({
            id: fallback.id,
            gateway: fallback.gateway,
          })),
        ])
      : model.gateway;

  let exercise: ExerciseContext | undefined;
  if (request.exerciseId !== undefined) {
    exercise = resolveExerciseContext(request.exerciseId);
    if (!exercise) throw new AppError("EXERCISE_NOT_FOUND");
  }

  const existing = conversations.getForGuest(guestHash);
  const conversation: Conversation = existing ?? {
    id: crypto.randomUUID(),
    guestHash,
    createdAt: now,
    lastSeenAt: now,
    expiresAt: now + LIMITS.conversationIdleMs,
    language: request.language,
    mode: request.mode,
    modelId: model.id,
    turns: [],
  };

  if (conversation.activeRequestId) {
    throw new AppError("CONVERSATION_BUSY");
  }
  if (conversation.turns.some((turn) => turn.requestId === request.requestId)) {
    throw new AppError("REQUEST_CONFLICT");
  }

  const control = parsePrototypeCommand(request.message);
  // Prototype simulation commands belong to the in-repo simulator only. A
  // deterministic mock provider is labelled simulated in the UI, but must not
  // accept simulator control commands or simulation context.
  const simulator = model.gateway.kind === "simulated";
  const simulated = simulator || model.mock;
  const metered = executionGateway.billing !== "none";
  const scenario = simulator ? scenarioForControl(control) : "answer";
  const effectiveMessage =
    simulator && control ? control.message || defaultSimulationPrompt(request.language) : request.message;

  if (simulator && control?.kind === "free-lane-unavailable") {
    // Prototype-only, guest-scoped simulation of a lane denial. It takes the
    // same pre-stream error path as a genuinely exhausted lane, and the client
    // proves that no paid model is substituted.
    throw new AppError("FREE_LANE_UNAVAILABLE", { retryAfterSeconds: 600 });
  }

  const plan = buildLearningContext({
    mode: request.mode,
    language: request.language,
    exercise,
    history: historyOf(conversation),
    message: effectiveMessage,
  });

  const modelRequest = {
    modelId: model.id,
    system: plan.system,
    messages: plan.messages,
    maxOutputTokens: model.maxOutputTokens ?? plan.maxOutputTokens,
    temperature: model.temperature ?? plan.temperature,
    providerIdempotencyKey: request.requestId,
    // Simulation context is only attached to the in-repo simulator. A missing
    // `kind` is treated as a real adapter, so this field can never reach one.
    ...(simulator ? { simulation: { scenario, mode: request.mode, language: request.language } } : {}),
  };

  const reservation = executionGateway.maxTokens(modelRequest);
  const globalScope = laneScope(model.lane);
  const guestTokenScope = guestScope(guestHash);
  const requestId = request.requestId;

  if (!ledger.hold(globalScope, requestId, reservation)) {
    throw new AppError("FREE_LANE_UNAVAILABLE", { retryAfterSeconds: 600 });
  }
  if (!ledger.hold(guestTokenScope, requestId, reservation)) {
    // The global hold was never dispatched, so releasing it is provably safe.
    ledger.releaseHold(globalScope, requestId);
    throw new AppError("BUDGET_EXHAUSTED", { retryAfterSeconds: 600 });
  }

  const turn: ConversationTurn = {
    id: crypto.randomUUID(),
    requestId: request.requestId,
    userText: request.message,
    assistantText: "",
    status: "streaming",
    createdAt: now,
  };

  conversation.turns.push(turn);
  if (conversation.turns.length > MAX_STORED_TURNS) {
    conversation.turns.splice(0, conversation.turns.length - MAX_STORED_TURNS);
  }
  conversation.activeRequestId = request.requestId;
  conversation.lastSeenAt = now;
  conversation.language = request.language;
  conversation.mode = request.mode;
  conversation.modelId = model.id;
  conversation.expiresAt = Math.min(
    conversation.createdAt + LIMITS.conversationAbsoluteMs,
    now + LIMITS.conversationIdleMs,
  );
  conversations.save(conversation);

  const meta: TurnMeta = {
    conversationId: conversation.id,
    requestId: request.requestId,
    messageId: turn.id,
    modelId: model.id,
    mode: request.mode,
    language: request.language,
    lane: model.lane,
    policyVersion: plan.policyVersion,
    simulated,
    ...(model.mock ? { mock: true } : {}),
    ...(model.providerLabel
      ? { answeredByModelId: model.id, providerLabel: model.providerLabel }
      : {}),
  };

  async function* run(signal: AbortSignal): AsyncGenerator<TurnEvent> {
    const startedAt = clock.now();
    yield { type: "meta", meta };

    let text = "";
    let usage: ModelUsage | null = null;
    let finishReason: "stop" | "length" | "safety" | "error" = "stop";
    let settled = false;

    const actualTokens = (finalText: string): number => {
      if (usage && usage.inputTokens !== null && usage.outputTokens !== null) {
        return usage.inputTokens + usage.outputTokens;
      }
      return plan.context.estimatedInputTokens + estimateTokens(finalText);
    };

    /**
     * Settlement amount for a completed (or partially completed) turn.
     *
     * When an ordered fallback was used, earlier candidates may already have
     * been billed even though they produced no output. Their real usage is not
     * reported to us, so the only safe amount is the cumulative worst-case
     * reservation. Without a failed attempt, the final usage (or a conservative
     * token estimate) is accurate enough.
     */
    const settlementAmount = (finalText: string): number => {
      if (
        executionGateway instanceof FallbackChatGateway &&
        executionGateway.failedAttemptCount > 0
      ) {
        return reservation;
      }
      return actualTokens(finalText);
    };

    const settle = (spent: number): void => {
      if (settled) return;
      settled = true;
      ledger.settleRequest(globalScope, requestId, spent);
      ledger.settleRequest(guestTokenScope, requestId, spent);
    };

    const release = (): void => {
      if (settled) return;
      settled = true;
      ledger.releaseHold(globalScope, requestId);
      ledger.releaseHold(guestTokenScope, requestId);
    };

    const markUnknown = (): void => {
      if (settled) return;
      settled = true;
      ledger.markUnknown(globalScope, requestId);
      ledger.markUnknown(guestTokenScope, requestId);
    };

    try {
      // Only a metered request can incur billing, so only it needs the
      // dispatched marker. A simulator hold stays releasable.
      if (metered) {
        ledger.markDispatched(globalScope, requestId);
        ledger.markDispatched(guestTokenScope, requestId);
      }

      for await (const chunk of executionGateway.stream(modelRequest, signal)) {
        if (chunk.type === "text") {
          text += chunk.text;
          yield { type: "delta", text: chunk.text };
        } else if (chunk.type === "usage") {
          usage = chunk.usage;
        } else if (chunk.type === "finish") {
          finishReason = chunk.reason;
        }
      }

      const checked = checkCompletion({ text, finishReason });
      if (!checked.ok) {
        settle(reservation);
        turn.status = "error";
        turn.errorCode = checked.code;
        yield { type: "error", error: new AppError("EMPTY_COMPLETION") };
        return;
      }

      settle(settlementAmount(checked.text));
      turn.assistantText = checked.text;
      turn.status = checked.incomplete ? "incomplete" : "complete";
      if (usage?.inputTokens !== null && usage?.inputTokens !== undefined) {
        turn.inputTokens = usage.inputTokens;
      }
      if (usage?.outputTokens !== null && usage?.outputTokens !== undefined) {
        turn.outputTokens = usage.outputTokens;
      }
      if (checked.guardrail) {
        turn.guardrail = checked.guardrail;
        yield { type: "guardrail", code: checked.guardrail };
      }
      if (executionGateway instanceof FallbackChatGateway) {
        const answeredBy = executionGateway.answeredModelId;
        const answering = model.fallbacks.find((candidate) => candidate.id === answeredBy);
        if (answering && answering.id !== model.id) {
          // Disclose which model actually answered after a fallback, and
          // re-label the reply honestly as mock/simulated if the fallback is.
          const answeringMock = answering.mock || answering.gateway.mock === true;
          yield {
            type: "meta",
            meta: {
              ...meta,
              answeredByModelId: answering.id,
              providerLabel: answering.label,
              mock: answeringMock,
              simulated: answeringMock || simulator,
            },
          };
        }
      }
      yield { type: "finish", finishReason: checked.incomplete ? "length" : "stop" };
    } catch (error) {
      const aborted = signal.aborted || (error instanceof Error && error.name === "AbortError");
      if (aborted) {
        // Dispatched work may already have been billed. Keep the hold counted
        // in an explicit `unknown` state; never blindly release it.
        turn.status = "cancelled";
        markUnknown();
        return;
      }

      const appError = toAppError(error);
      if (text.trim().length > 0) {
        settle(settlementAmount(text));
        turn.assistantText = text.trim();
        turn.status = "incomplete";
        turn.guardrail = "INCOMPLETE";
        yield { type: "guardrail", code: "INCOMPLETE" };
        yield { type: "finish", finishReason: "stop" };
        return;
      }

      if (metered) {
        // A metered provider may have billed input tokens before failing, so
        // billing is unknown. Keep it counted rather than returning funds.
        markUnknown();
      } else {
        // The simulator is provably network-free and unmetered.
        release();
      }
      turn.status = "error";
      turn.errorCode = appError.code;
      yield { type: "error", error: appError };
    } finally {
      // A clear or an expiry during the stream must win: never resurrect a
      // conversation the guest already discarded.
      const current = conversations.getForGuest(guestHash);
      if (current && current.id === conversation.id) {
        conversation.activeRequestId = undefined;
        conversation.lastSeenAt = clock.now();
        conversations.save(conversation);
      }
      telemetry.turn({
        event: "turn",
        status: turn.status,
        ...(turn.errorCode ? { code: turn.errorCode } : {}),
        lane: model.lane,
        modelId: model.id,
        policyVersion: plan.policyVersion,
        durationMs: Math.max(0, clock.now() - startedAt),
        ...(turn.inputTokens !== undefined ? { inputTokens: turn.inputTokens } : {}),
        ...(turn.outputTokens !== undefined ? { outputTokens: turn.outputTokens } : {}),
      });
    }
  }

  return { conversationId: conversation.id, meta, run };
}
