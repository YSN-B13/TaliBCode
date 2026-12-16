import { LIMITS } from "@/lib/config/limits";
import type {
  ChatModelGateway,
  Clock,
  ConversationStore,
  GuestStore,
  RateLimiter,
  SpendLedger,
  Telemetry,
} from "@/lib/application/ports";
import type { AuthorizedModelResolver } from "@/lib/providers/types";
import { createChatGateway, describeReadiness, type ProviderReadiness } from "./ai/provider";
import {
  MemoryConversationStore,
  MemoryGuestStore,
  MemoryRateLimiter,
  MemorySpendLedger,
  systemClock,
} from "./memory/stores";
import { createTelemetry } from "./telemetry";
import {
  createCredentialCipher,
  endpointPolicyFromEnv,
  MemoryProviderRepository,
  ProviderManager,
} from "@/lib/providers";

/**
 * Local composition root.
 *
 * The model gateway is simulated by default. A real provider is only composed
 * when every gate in `lib/infrastructure/ai/provider/config.ts` passes; the
 * durable-accounting gate intentionally keeps metered inference disabled until
 * a durable ledger exists. Provider management (Phase 5B) is backed by
 * process-memory stores and deterministic mock adapters: saving a connection
 * or key never activates live inference.
 */
export interface PrototypeRuntime {
  clock: Clock;
  guests: GuestStore;
  conversations: ConversationStore;
  ledger: SpendLedger;
  rateLimiter: RateLimiter;
  gateway: ChatModelGateway;
  providers: ProviderManager;
  modelResolver: AuthorizedModelResolver;
  telemetry: Telemetry;
  /** True when the deterministic in-repo simulator is active. */
  simulated: boolean;
  /** Secret-free provider readiness summary for diagnostics. */
  providerReadiness: ReturnType<typeof describeReadiness>;
}

function createRuntime(): PrototypeRuntime {
  const composition = createChatGateway();
  const providerRepository = new MemoryProviderRepository();
  const cipherFactory = createCredentialCipher();
  const providers = new ProviderManager({
    clock: systemClock,
    connections: providerRepository.connections,
    credentials: providerRepository.credentials,
    configs: providerRepository.configs,
    cipherFactory,
    endpointPolicy: endpointPolicyFromEnv(process.env),
    requireConfiguredKey: process.env.NODE_ENV === "production",
  });
  const modelResolver: AuthorizedModelResolver = {
    resolve: (ownerHash, modelId) => providers.resolveAuthorizedModel(ownerHash, modelId),
    list: (ownerHash) => providers.listAvailableModels(ownerHash),
  };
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
    providers,
    modelResolver,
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
