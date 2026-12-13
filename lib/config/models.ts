/**
 * Server-owned model catalogue.
 *
 * Public ids and labels only: no provider names, account ids, upstream model
 * strings or prices. The paid lane is present so the UI can disclose it
 * honestly, and it is disabled because provider/funding is founder decision
 * D-11.
 */
export type Lane = "free" | "paid";
export type ModelLabelKey = "freeFast" | "freeBalanced" | "paidPro";

export interface ModelCatalogueEntry {
  id: string;
  labelKey: ModelLabelKey;
  lane: Lane;
  enabled: boolean;
  available: boolean;
  contextWindow: number;
  maxOutputTokens: number;
  /** Reservation assumption used before dispatch. */
  maxAssumedInputTokens: number;
  maxAssumedOutputTokens: number;
  nativeUnit: "tokens";
}

export const MODEL_CATALOGUE: readonly ModelCatalogueEntry[] = [
  {
    id: "sim-free-fast",
    labelKey: "freeFast",
    lane: "free",
    enabled: true,
    available: true,
    contextWindow: 16_000,
    maxOutputTokens: 900,
    maxAssumedInputTokens: 6_000,
    maxAssumedOutputTokens: 900,
    nativeUnit: "tokens",
  },
  {
    id: "sim-free-balanced",
    labelKey: "freeBalanced",
    lane: "free",
    enabled: true,
    available: true,
    contextWindow: 16_000,
    maxOutputTokens: 1_200,
    maxAssumedInputTokens: 6_000,
    maxAssumedOutputTokens: 1_200,
    nativeUnit: "tokens",
  },
  {
    id: "sim-paid-pro",
    labelKey: "paidPro",
    lane: "paid",
    enabled: false,
    available: false,
    contextWindow: 32_000,
    maxOutputTokens: 1_200,
    maxAssumedInputTokens: 6_000,
    maxAssumedOutputTokens: 1_200,
    nativeUnit: "tokens",
  },
] as const;

export const DEFAULT_MODEL_ID = "sim-free-fast";

export function findModel(modelId: string): ModelCatalogueEntry | undefined {
  return MODEL_CATALOGUE.find((entry) => entry.id === modelId);
}

export function publicModelCatalogue(): Array<{
  id: string;
  labelKey: ModelLabelKey;
  lane: Lane;
  available: boolean;
}> {
  return MODEL_CATALOGUE.map(({ id, labelKey, lane, available }) => ({ id, labelKey, lane, available }));
}
