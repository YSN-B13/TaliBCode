import { LIMITS } from "@/lib/config/limits";
import type { ChatModelGateway, Clock, ConversationStore, GuestStore, RateLimiter, SpendLedger, Telemetry } from "@/lib/application/ports";
import { SimulatedChatGateway } from "./ai/simulated-gateway";
import {
  MemoryConversationStore,
  MemoryGuestStore,
  MemoryRateLimiter,
  MemorySpendLedger,
  systemClock,
} from "./memory/stores";
import { createTelemetry } from "./telemetry";

/**
 * Local prototype composition root.
 *
 * Everything here is in-memory and single-process. That is acceptable only for
 * local development and deterministic tests (ADR-014): a hosted pilot requires
 * durable guest, conversation and ledger adapters before inference is enabled.
 */
export interface PrototypeRuntime {
  clock: Clock;
  guests: GuestStore;
  conversations: ConversationStore;
  ledger: SpendLedger;
  rateLimiter: RateLimiter;
  gateway: ChatModelGateway;
  telemetry: Telemetry;
}

function createRuntime(): PrototypeRuntime {
  return {
    clock: systemClock,
    guests: new MemoryGuestStore(),
    conversations: new MemoryConversationStore(systemClock),
    ledger: new MemorySpendLedger({
      globalFree: LIMITS.globalFreeTokenAllowance,
      guest: LIMITS.guestTokenAllowance,
    }),
    rateLimiter: new MemoryRateLimiter(systemClock),
    gateway: new SimulatedChatGateway(),
    telemetry: createTelemetry(),
  };
}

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
