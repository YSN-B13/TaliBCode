# AI Behaviour Evaluations

This directory separates two very different kinds of testing:

| Layer | What it checks | Runs in ordinary CI? |
|---|---|---|
| Deterministic policy tests (`tests/unit/evals.test.ts`) | Prompt structure, mode separation, language selection, injection demotion, case-fixture integrity, live-prompt snapshot sync | Yes |
| Live model evaluation (`evals/run-live.mjs`) | Whether an actual model teaches well under the rubric | **No** — opt-in and separately authorized |

Mocked provider tests live in `tests/unit/provider-adapter.test.ts`. They verify
transport behaviour, not educational quality.

## Files

- `cases.json` — 28 original synthetic cases, balanced across Learning and
  Execution Modes in English and French. No student content is included.
- `rubric.md` — ten criteria with 0–4 anchors and a review procedure.
- `live-prompts.json` — a generated snapshot of the server-owned system prompts
  for each mode, language, and exercise combination. A unit test fails if it
  drifts from `lib/learning/prompt-builder.ts`.
- `run-live.mjs` — the opt-in runner. It refuses to start unless explicitly
  approved and configured.
- `results/` — ignored output directory for live runs.

## Running the deterministic layer

```bash
npm test
```

The unit tests assert, among other things:

- at least 24 cases exist, with every mode/language combination represented;
- every case has a unique id, a non-empty message, and explicit expectations;
- every case builds a prompt with the correct mode and language sections;
- student messages never appear inside the system sections;
- the committed live-prompt snapshot matches the current policy version.

To regenerate the snapshot after an intentional policy change:

```powershell
$env:GENERATE_EVAL_PROMPTS="1"; npx vitest run tests/unit/evals.test.ts
```

Commit the regenerated `live-prompts.json` together with the policy change.

## Running a live evaluation (Phase 5B only)

**Do not run this without explicit founder authorization.** It can incur cost
and sends synthetic case content to an external provider.

Required environment variables:

| Variable | Purpose |
|---|---|
| `TALIB_EVAL_LIVE` | Must be exactly `approved`. |
| `TALIB_EVAL_BASE_URL` | Approved OpenAI-compatible base URL, e.g. `https://openrouter.ai/api/v1`. |
| `TALIB_EVAL_API_KEY` | Server-side credential. Never commit it. |
| `TALIB_EVAL_MODEL` | Exact approved upstream model id. |
| `TALIB_EVAL_MAX_SPEND_USD` | Positive cap. The runner stops when the estimated cost reaches it. |
| `TALIB_EVAL_PRICE_INPUT_PER_1M` | Optional input price for cost estimation. |
| `TALIB_EVAL_PRICE_OUTPUT_PER_1M` | Optional output price for cost estimation. |
| `TALIB_EVAL_MAX_CASES` | Fallback cap when pricing is not supplied. |
| `TALIB_EVAL_MODE` | Optional `learning` or `execution` filter. |
| `TALIB_EVAL_LANGUAGE` | Optional `en` or `fr` filter. |

Example (PowerShell, authorized environment only):

```powershell
$env:TALIB_EVAL_LIVE="approved"
$env:TALIB_EVAL_BASE_URL="https://openrouter.ai/api/v1"
$env:TALIB_EVAL_API_KEY="<approved key>"
$env:TALIB_EVAL_MODEL="<approved model>"
$env:TALIB_EVAL_MAX_SPEND_USD="1"
$env:TALIB_EVAL_MAX_CASES="8"
npm run eval:live
```

The runner writes a JSON record under `evals/results/` containing the model id,
policy version, sample size, per-case latency, usage, estimated cost (or `null`
when pricing is unavailable), and the synthetic response text for review.

## Honesty rules

- Do not report a model score that was not produced by a recorded run.
- Do not claim zero cost unless the provider's billing information verifies it.
- Do not treat a successful mock test as evidence of educational quality.
- Do not add real student data to `cases.json`.
