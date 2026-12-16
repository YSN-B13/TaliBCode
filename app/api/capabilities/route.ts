import { DEFAULT_MODEL_ID, publicModelCatalogue } from "@/lib/config/models";
import { POLICY_VERSION } from "@/lib/learning/version";
import { ASSISTANCE_MODES, LANGUAGES } from "@/lib/learning/types";
import { getPrototypeRuntime } from "@/lib/infrastructure/runtime";

/**
 * Public, server-owned catalogue for UI controls. It deliberately exposes no
 * provider names, account ids, upstream model ids or prices.
 */
export async function GET(): Promise<Response> {
  const runtime = getPrototypeRuntime();
  const body = {
    modes: ASSISTANCE_MODES.map((id) => ({ id })),
    languages: LANGUAGES.map((id) => ({ id })),
    models: publicModelCatalogue(),
    defaultMode: "learning" as const,
    defaultModelId: DEFAULT_MODEL_ID,
    modeDecisionStatus: "proposed-default" as const,
    policyVersion: POLICY_VERSION,
    /** Coarse signal, not a guarantee. */
    freeLaneAvailable: true,
    simulated: runtime.simulated,
  };

  return new Response(JSON.stringify(body), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
