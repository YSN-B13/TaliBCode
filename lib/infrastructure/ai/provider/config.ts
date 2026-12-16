import { findModel } from "@/lib/config/models";

/**
 * Server-owned provider configuration.
 *
 * Real inference is **disabled by default**. Every gate below must pass before
 * a provider adapter can be composed:
 *
 *  1. explicit founder-authorization marker;
 *  2. an allowlisted provider id and fixed base URL (no client-supplied URL);
 *  3. a server-only credential;
 *  4. a public model id that exists in the catalogue and an allowlisted
 *     upstream model string;
 *  5. a positive monthly spend cap;
 *  6. an explicit data-handling acknowledgement;
 *  7. a durable ledger (in-memory accounting is never enough for metered work);
 *  8. a local provider only outside production.
 *
 * This module reads `process.env` but never logs, returns or throws a secret.
 * It is imported only by the server composition root.
 */

export type ProviderId = "openrouter" | "cloudflare-workers-ai" | "local-openai-compatible";

export const PROVIDER_BASE_URLS: Record<ProviderId, string> = {
  openrouter: "https://openrouter.ai/api/v1",
  "cloudflare-workers-ai": "https://api.cloudflare.com/client/v4/accounts",
  "local-openai-compatible": "http://127.0.0.1:11434/v1",
};

/**
 * Upstream model allowlist. This is a safety boundary, not a recommendation:
 * update it deliberately after a founder decision and a licence review.
 *
 * The free lane must never point at a paid upstream model. OpenRouter free
 * variants are therefore pinned explicitly and must be re-verified against the
 * official model list before enabling a provider (the free catalogue changes).
 */
export const PROVIDER_MODEL_ALLOWLIST: Record<ProviderId, readonly string[]> = {
  openrouter: [
    "google/gemma-4-31b-it:free",
    "nvidia/nemotron-3-ultra-550b-a55b:free",
    "meta/muse-ember-1.1:free",
  ],
  "cloudflare-workers-ai": [
    "@cf/qwen/qwen2.5-coder-32b-instruct",
    "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  ],
  "local-openai-compatible": ["qwen2.5-coder:7b", "llama3.1:8b"],
};

export const PROVIDER_BLOCK_REASONS = [
  "not_approved",
  "unsupported_provider",
  "missing_credentials",
  "public_model_not_available",
  "model_not_allowlisted",
  "missing_budget",
  "data_handling_unacknowledged",
  "accounting_not_durable",
  "provider_unsupported_in_production",
] as const;

export type ProviderBlockReason = (typeof PROVIDER_BLOCK_REASONS)[number];

export interface ProviderRuntimeConfig {
  provider: ProviderId;
  baseUrl: string;
  apiKey: string;
  publicModelId: string;
  upstreamModelId: string;
  maxMonthlySpendUsd: number;
  timeoutMs: number;
  includeUsage: boolean;
}

export type ProviderReadiness =
  | { ready: true; config: ProviderRuntimeConfig }
  | { ready: false; reason: ProviderBlockReason; detail: string };

export type ProviderEnv = Record<string, string | undefined>;

function parsePositiveNumber(value: string | undefined, max: number): number | null {
  if (!value) return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > max) return null;
  return parsed;
}

export function readProviderConfig(env: ProviderEnv = process.env): ProviderReadiness {
  if (env.TALIB_REAL_INFERENCE !== "approved") {
    return { ready: false, reason: "not_approved", detail: "real inference is disabled by default" };
  }

  const provider = env.TALIB_PROVIDER as ProviderId | undefined;
  if (!provider || !(provider in PROVIDER_BASE_URLS)) {
    return { ready: false, reason: "unsupported_provider", detail: "provider is not allowlisted" };
  }

  if (provider === "local-openai-compatible" && env.NODE_ENV === "production") {
    return {
      ready: false,
      reason: "provider_unsupported_in_production",
      detail: "the local provider is development-only",
    };
  }

  const apiKey = env.TALIB_PROVIDER_API_KEY?.trim() ?? "";
  if (apiKey.length < 20 || apiKey.length > 512) {
    return { ready: false, reason: "missing_credentials", detail: "provider credential is missing or malformed" };
  }

  const publicModelId = env.TALIB_PUBLIC_MODEL_ID?.trim() ?? "";
  const catalogueEntry = publicModelId ? findModel(publicModelId) : undefined;
  if (!catalogueEntry || !catalogueEntry.enabled || catalogueEntry.lane !== "free") {
    return {
      ready: false,
      reason: "public_model_not_available",
      detail: "public model id is not an enabled free catalogue entry",
    };
  }

  const upstreamModelId = env.TALIB_PROVIDER_MODEL?.trim() ?? "";
  if (!PROVIDER_MODEL_ALLOWLIST[provider].includes(upstreamModelId)) {
    return { ready: false, reason: "model_not_allowlisted", detail: "upstream model is not allowlisted" };
  }

  const maxMonthlySpendUsd = parsePositiveNumber(env.TALIB_MAX_MONTHLY_SPEND_USD, 10_000);
  if (maxMonthlySpendUsd === null) {
    return { ready: false, reason: "missing_budget", detail: "a positive monthly spend cap is required" };
  }

  if (env.TALIB_DATA_HANDLING_ACK !== "yes") {
    return {
      ready: false,
      reason: "data_handling_unacknowledged",
      detail: "data-handling acknowledgement is required",
    };
  }

  if (env.TALIB_LEDGER !== "durable") {
    return {
      ready: false,
      reason: "accounting_not_durable",
      detail: "metered inference requires a durable ledger; the in-memory ledger is not sufficient",
    };
  }

  let baseUrl = PROVIDER_BASE_URLS[provider];
  if (provider === "cloudflare-workers-ai") {
    const accountId = env.TALIB_CLOUDFLARE_ACCOUNT_ID?.trim() ?? "";
    if (!/^[a-f0-9]{32}$/.test(accountId)) {
      return {
        ready: false,
        reason: "missing_credentials",
        detail: "a valid Cloudflare account id is required",
      };
    }
    baseUrl = `${baseUrl}/${accountId}/ai/v1`;
  }

  const timeoutMs = Math.min(120_000, Math.max(5_000, Number(env.TALIB_PROVIDER_TIMEOUT_MS ?? 60_000) || 60_000));

  return {
    ready: true,
    config: {
      provider,
      baseUrl,
      apiKey,
      publicModelId,
      upstreamModelId,
      maxMonthlySpendUsd,
      timeoutMs,
      includeUsage: provider !== "local-openai-compatible",
    },
  };
}

/** Content-free, secret-free summary suitable for a startup log or health page. */
export function describeReadiness(readiness: ProviderReadiness): {
  ready: boolean;
  reason?: ProviderBlockReason;
  detail?: string;
  provider?: ProviderId;
  publicModelId?: string;
} {
  if (!readiness.ready) {
    return { ready: false, reason: readiness.reason, detail: readiness.detail };
  }
  return {
    ready: true,
    provider: readiness.config.provider,
    publicModelId: readiness.config.publicModelId,
  };
}
