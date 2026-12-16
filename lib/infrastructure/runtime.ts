import { LIMITS } from "@/lib/config/limits";
import type { ChatModelGateway, Clock, ConversationStore, GuestStore, RateLimiter, SpendLedger, Telemetry } from "@/lib/application/ports";
import { createChatGateway, describeReadiness, type ProviderReadiness } from "./ai/provider";
import {
  MemoryConversationStore,
  MemoryGuestStore,
  MemoryRateLimiter,
  MemorySpendLedger,
  systemClock,
} from "./memory/stores";
import { createTelemetry } from "./telemetry";

/**
 * Local composition root.
 *
 * The model gateway is simulated by default. A real provider is only composed
 * when every gate in `lib/infrastructure/ai/provider/config.ts` passes; the
 * durable-accounting gate intentionally keeps metered inference disabled until
 * a durable ledger exists. Everything else here is in-memory and
 * single-process, which is acceptable only for local development and
 * deterministic tests (ADR-014).
 */
export interface PrototypeRuntime {
  clock: Clock;
  guests: GuestStore;
  conversations: ConversationStore;
  ledger: SpendLedger;
  rateLimiter: RateLimiter;
  gateway: ChatModelGateway;
  telemetry: Telemetry;
  /** True when the deterministic in-repo simulator is active. */
  simulated: boolean;
  /** Secret-free provider readiness summary for diagnostics. */
  providerReadiness: ReturnType<typeof describeReadiness>;
}

function createRuntime(): PrototypeRuntime {
  const composition = createChatGateway();
  return {
    clock: systemClock,
    guests: new MemoryGuestStore(),
    conversations: new MemoryConversationStore(systemClock),
    ledger: new MemorySpendLedger({
      globalFree: LIMITS.globalFreeTokenAllowance,
      guest: LIMITS.guestTokenAllowance,
    }),
    rateLimiter: new MemoryRateLimiter(systemClock),
    gateway: composition.gateway,
    telemetry: createTelemetry(),
    simulated: composition.simulated,
    providerReadiness: describeReadiness(composition.readiness),
  };
}

export type { ProviderReadiness };

const store = globalThis as unknown as { __talibPrototypeRuntime?: PrototypeRuntime };

export function getPrototypeRuntime(): PrototypeRuntime {
  assertLocalPrototype();
  if (!store.__talibPrototypeRuntime) {
    store.__talibPrototypeRuntime = createRuntime();
  }
  return store.__talibPrototypeRuntime;
}

/**
 * Refuses an explicitly hosted deployment. The prototype has no durable
 * adapters, so enabling it for students must wait for D-14 and ADR-014.
 */
export function assertLocalPrototype(): void {
  if (process.env.TALIB_DEPLOYMENT === "hosted") {
    throw new Error(
      "TaliBCode prototype refuses to start in hosted mode: durable guest, conversation and ledger adapters are required (ADR-014).",
    );
  }
}
