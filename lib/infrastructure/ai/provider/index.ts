import type { ChatModelGateway } from "@/lib/application/ports";
import { SimulatedChatGateway } from "../simulated-gateway";
import { readProviderConfig, type ProviderEnv, type ProviderReadiness } from "./config";
import { ProviderChatGateway } from "./provider-gateway";

export interface GatewayComposition {
  gateway: ChatModelGateway;
  simulated: boolean;
  readiness: ProviderReadiness;
}

/**
 * Server composition for the model gateway.
 *
 * The deterministic simulator is the default. A provider gateway is only
 * composed when every gate in `readProviderConfig` passes. Because the
 * repository has no durable ledger yet, the accounting gate keeps real
 * inference disabled even if the other environment variables are present.
 */
export function createChatGateway(env: ProviderEnv = process.env): GatewayComposition {
  const readiness = readProviderConfig(env);
  if (!readiness.ready) {
    return { gateway: new SimulatedChatGateway(), simulated: true, readiness };
  }
  return { gateway: new ProviderChatGateway(readiness.config), simulated: false, readiness };
}

export { describeReadiness, readProviderConfig } from "./config";
export type { ProviderEnv, ProviderReadiness, ProviderRuntimeConfig } from "./config";
