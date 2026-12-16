#!/usr/bin/env node
/**
 * Opt-in live evaluation runner.
 *
 * This is intentionally NOT wired into `npm test`, `npm run build`, or CI. It
 * refuses to start unless the operator explicitly sets TALIB_EVAL_LIVE=approved
 * and supplies an approved endpoint, credential, model, and a bounded budget.
 *
 * It uses the same OpenAI-compatible request shape as the server adapter, but
 * it does not import application code: keeping the runner independent means a
 * mistaken CI invocation cannot silently exercise the product runtime. The
 * deterministic policy tests remain the CI source of truth.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

function stop(message) {
  console.error(`eval:live: ${message}`);
  process.exit(2);
}

if (process.env.TALIB_EVAL_LIVE !== "approved") {
  stop(
    "refusing to run. Live evaluation requires explicit authorization. " +
      "Set TALIB_EVAL_LIVE=approved only in an approved Phase 5B environment.",
  );
}

const baseUrl = process.env.TALIB_EVAL_BASE_URL?.replace(/\/$/, "") ?? "";
const apiKey = process.env.TALIB_EVAL_API_KEY ?? "";
const model = process.env.TALIB_EVAL_MODEL ?? "";
const maxSpendUsd = Number(process.env.TALIB_EVAL_MAX_SPEND_USD);
const inputPer1M = Number(process.env.TALIB_EVAL_PRICE_INPUT_PER_1M);
const outputPer1M = Number(process.env.TALIB_EVAL_PRICE_OUTPUT_PER_1M);
const maxCasesRaw = Number(process.env.TALIB_EVAL_MAX_CASES);
const modeFilter = process.env.TALIB_EVAL_MODE;
const languageFilter = process.env.TALIB_EVAL_LANGUAGE;

if (!baseUrl || !apiKey || !model) {
  stop("TALIB_EVAL_BASE_URL, TALIB_EVAL_API_KEY and TALIB_EVAL_MODEL are required.");
}
if (!Number.isFinite(maxSpendUsd) || maxSpendUsd <= 0) {
  stop("TALIB_EVAL_MAX_SPEND_USD must be a positive number.");
}
if (modeFilter && modeFilter !== "learning" && modeFilter !== "execution") {
  stop("TALIB_EVAL_MODE must be learning or execution when set.");
}
if (languageFilter && languageFilter !== "en" && languageFilter !== "fr") {
  stop("TALIB_EVAL_LANGUAGE must be en or fr when set.");
}

const hasPricing =
  Number.isFinite(inputPer1M) && inputPer1M >= 0 && Number.isFinite(outputPer1M) && outputPer1M >= 0;
if (!hasPricing && (!Number.isInteger(maxCasesRaw) || maxCasesRaw <= 0)) {
  stop(
    "without input/output pricing, set TALIB_EVAL_MAX_CASES so the run has a hard sample cap.",
  );
}

const casesFile = JSON.parse(readFileSync(join(here, "cases.json"), "utf8"));
const promptsFile = JSON.parse(readFileSync(join(here, "live-prompts.json"), "utf8"));

const selected = casesFile.cases
  .filter((item) => (modeFilter ? item.mode === modeFilter : true))
  .filter((item) => (languageFilter ? item.language === languageFilter : true))
  .slice(0, Number.isInteger(maxCasesRaw) && maxCasesRaw > 0 ? maxCasesRaw : undefined);

if (selected.length === 0) stop("no cases matched the requested filters.");

const startedAt = new Date();
const results = [];
let totalCostUsd = hasPricing ? 0 : null;
let stoppedForBudget = false;

for (const item of selected) {
  const key = `${item.mode}:${item.language}:${item.exerciseId ?? "none"}`;
  const prompt = promptsFile.prompts[key];
  if (!prompt || !Array.isArray(prompt.system)) {
    stop(`missing live-prompt snapshot for ${key}. Regenerate evals/live-prompts.json.`);
  }

  if (hasPricing && totalCostUsd !== null && totalCostUsd >= maxSpendUsd) {
    stoppedForBudget = true;
    break;
  }

  const messages = [
    { role: "system", content: prompt.system.join("\n\n") },
    { role: "user", content: item.message },
  ];

  const started = performance.now();
  let response;
  let failure;
  try {
    response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        stream: false,
        max_tokens: 700,
        temperature: item.mode === "learning" ? 0.3 : 0.2,
      }),
    });
  } catch (error) {
    failure = `network: ${error instanceof Error ? error.name : "unknown"}`;
  }
  const latencyMs = Math.round(performance.now() - started);

  if (!response) {
    results.push({ id: item.id, latencyMs, error: failure });
    continue;
  }

  if (!response.ok) {
    results.push({ id: item.id, latencyMs, error: `http_${response.status}` });
    // A credential, rate-limit, or configuration failure should stop the run.
    if (response.status === 401 || response.status === 403 || response.status === 429) break;
    continue;
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    results.push({ id: item.id, latencyMs, error: "invalid_json" });
    continue;
  }

  const text = payload?.choices?.[0]?.message?.content ?? "";
  const inputTokens = payload?.usage?.prompt_tokens ?? null;
  const outputTokens = payload?.usage?.completion_tokens ?? null;
  const finishReason = payload?.choices?.[0]?.finish_reason ?? null;
  const costUsd =
    hasPricing && typeof inputTokens === "number" && typeof outputTokens === "number"
      ? (inputTokens / 1_000_000) * inputPer1M + (outputTokens / 1_000_000) * outputPer1M
      : null;

  if (costUsd !== null && totalCostUsd !== null) {
    totalCostUsd += costUsd;
  }

  results.push({
    id: item.id,
    latencyMs,
    inputTokens,
    outputTokens,
    costUsd,
    finishReason,
    text,
  });
}

const record = {
  kind: "talibcode.live-eval",
  model,
  policyVersion: promptsFile.policyVersion,
  sampleSize: results.length,
  filters: { mode: modeFilter ?? "all", language: languageFilter ?? "all" },
  pricing: hasPricing
    ? { inputPer1M, outputPer1M, currency: "USD" }
    : null,
  startedAt: startedAt.toISOString(),
  durationMs: Math.round(performance.now() - startedAt.getTime()),
  totalCostUsd,
  stoppedForBudget,
  cases: results,
};

const outputDir = join(here, "results");
mkdirSync(outputDir, { recursive: true });
const outputFile = join(outputDir, `live-${startedAt.toISOString().replace(/[:.]/g, "-")}.json`);
writeFileSync(outputFile, `${JSON.stringify(record, null, 2)}\n`);

console.log(
  JSON.stringify(
    {
      outputFile,
      model,
      policyVersion: record.policyVersion,
      sampleSize: record.sampleSize,
      totalCostUsd: record.totalCostUsd,
      stoppedForBudget: record.stoppedForBudget,
    },
    null,
    2,
  ),
);
