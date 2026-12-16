# Phase 5A — AI integration readiness report

| Document information | Value |
|---|---|
| Phase | 5A — provider integration, learning-engine and workspace readiness |
| Status | `READY FOR REVIEW WITH LIMITATIONS` — real inference remains **disabled**; Phase 5B is **blocked** pending founder authorization |
| Date | 14 December 2026 |
| Baseline | `c1979e4` on `main`, with Phase 2–5A changes uncommitted in the working tree |
| Requirement areas | PRD FR-02, FR-03, FR-04, FR-09, FR-11 (prototype evidence); D-08–D-15 remain open |
| Companion documents | [Technical design](../TECHNICAL_DESIGN.md), [prototype specification](../specs/CONVERSATIONAL_PROTOTYPE.md), [project context](../PROJECT_CONTEXT.md), [evaluation guide](../../evals/README.md) |

> **Authorization summary.** Phase 5A authorizes preparation for real AI conversations, not real inference. No provider was contacted, no credential was used and no billable request was made. The application still answers with the deterministic simulator, and every reply is labelled as simulated.

---

## 1. Status and authorization

Phase 5A is complete within its authorized boundary. The provider adapter, fail-closed configuration gates, reservation lifecycle, improved learning policy, bilingual evaluation corpus and workspace refinements are implemented and verified. Real inference is disabled by construction: the only available ledger is in-memory, and the configuration requires `TALIB_LEDGER=durable` before composing a metered provider.

Phase 5B is **not started**. It requires explicit founder authorization covering provider/model, credential ownership, free or paid capacity, maximum spend, data handling, durable runtime/accounting and the Learning Mode policy. Without those decisions the application cannot lawfully or safely call a model, and the code intentionally refuses to.

## 2. Objective and requirement mapping

| Objective | Delivered | Evidence |
|---|---|---|
| Provider adapter behind the existing gateway | OpenAI-compatible adapter, gateway and composition | §7, `tests/unit/provider-adapter.test.ts` |
| One transport, no second stream protocol | Direct `fetch` SSE mapped to `ChatModelGateway`; UI stream unchanged | §6, `tests/unit/ui-stream.test.ts` |
| Real inference off by default and fail-closed | Nine ordered gates, simulator default | §8, config tests |
| Safe reservation lifecycle | `hold → markDispatched → settle/unknown/release` | §9, `stores.test.ts`, `turn-orchestration.test.ts` |
| Provider-independent Learning Engine | Versioned prompt plan with explicit review order | §10, `learning-policy.test.ts` |
| Bilingual, versioned evaluations | 28 EN/FR cases, 0–4 rubric, opt-in runner | §11, `evals.test.ts` |
| Improved conversation workspace | Transcript-first layout, copy code, per-turn labels, collapsed diagnostics | §12, `chat.spec.ts` |
| Security and honesty hardening | Origin/cookie/size/concurrency/allowlist/no-content-logging | §13 |
| Required validation | lint, typecheck, unit, build, e2e, audit | §15 |

## 3. Scope, non-goals and preservation

In scope and delivered: the provider adapter and configuration, reservation/accounting fixes, learning-policy improvements, evaluation infrastructure, `/chat` usability and safety work, tests and documentation.

Explicitly not implemented: real model calls, provider credentials, accounts, payments or billing, durable storage/database, hosted deployment, repository/file/terminal access, code execution, autonomous agents or tools, IDE/CLI integrations, RAG, fine-tuning, analytics or mastery scoring, and Phase 6 work.

Existing behavior was preserved: the exercise notebook, hints, scratchpad, EN/FR switching, stop/retry/clear, the simulated `/simulate` commands, the free-lane denial path, and the Phase 4 browser coverage. Uncommitted founder work was not reverted; `git status` was inspected before edits.

## 4. Baseline verification

Before implementation the repository was verified rather than assumed: lint and typecheck passed, 117 unit tests passed, the production build succeeded, 21 browser tests passed, and `npm audit --audit-level=low` reported 0 vulnerabilities. The Phase 4 suite was then extended, not weakened. No test assertion was relaxed to accommodate new code.

## 5. Provider research and recommendation

Candidates were compared against current official documentation on 14 December 2026. No account, key or request was used.

| Criterion | Cloudflare Workers AI | OpenRouter | Local OpenAI-compatible (Ollama/LM Studio) |
|---|---|---|---|
| Free capacity | 10,000 Neurons/day at no charge; account-wide, resets 00:00 UTC ([pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)) | `:free` variants: 20 requests/min, 50/day below 10 all-time credits, 1,000/day at or above ([limits](https://openrouter.ai/docs/api-reference/limits)) | Zero marginal cost, hardware-bound |
| Coding model | `@cf/qwen/qwen2.5-coder-32b-instruct`, 32,768-token context, code-specific, zero data retention ([model](https://developers.cloudflare.com/workers-ai/models/qwen2.5-coder-32b-instruct/)) | No Qwen coder free variant in the current catalogue; 11 free models at check time, mostly general-purpose | `qwen2.5-coder:7b`, `llama3.1:8b` |
| Unit price | $0.66/M input, $1.00/M output tokens (60,000 / 90,909 Neurons per M) | $0 for free variants; paid variants priced per model | $0 |
| API shape | OpenAI-compatible `/v1/chat/completions` | OpenAI-compatible chat completions | OpenAI-compatible |
| Main risk | Account-wide free pool; older model generation; free amount can change | Free catalogue rotates and can disappear; daily cap is low without purchased credits | Not viable for hosted students; no operational support |
| Verdict | **Recommended for a future free lane** | Viable fallback; free tier too small for a pilot | Development only |

**Recommendation (not activated):** when D-11 is decided, use **Cloudflare Workers AI** with **`@cf/qwen/qwen2.5-coder-32b-instruct`** as the first real free-lane candidate. It is code-specific, has a documented zero-data-retention property, exposes an OpenAI-compatible endpoint and fits the existing adapter without new dependencies.

At an assumed 1,000 input and 500 output tokens per turn, one turn costs roughly 60 + 45.5 ≈ 105 Neurons, so 10,000 Neurons/day is roughly 95 turns/day for the whole account. That is an estimate from published unit prices, not a measured capacity or a promise. A pilot therefore needs either a paid plan, a per-account cap, or a much smaller allowance than the current prototype's 400,000-token shared bucket.

The allowlist reflects this research. It pins real, currently published ids and deliberately contains no paid model on the free lane:

- OpenRouter: `google/gemma-4-31b-it:free`, `nvidia/nemotron-3-ultra-550b-a55b:free`, `meta/muse-ember-1.1:free`.
- Cloudflare: `@cf/qwen/qwen2.5-coder-32b-instruct`, `@cf/meta/llama-3.3-70b-instruct-fp8-fast`.
- Local (development only): `qwen2.5-coder:7b`, `llama3.1:8b`.

A deprecated Cloudflare entry (`@cf/qwen/qwen3-30b-a3b-fp8`, deprecated 20 November 2026) was removed after verification. Allowlist entries must be re-verified before activation because provider catalogues and deprecations change.

## 6. Transport and architecture decision

The repository keeps **one** stream protocol: the existing AI SDK UI Message Stream subset with its single serializer (`lib/infrastructure/ai/ui-stream.ts`) and single client parser (`lib/client/ui-stream.ts`).

The provider adapter uses `fetch` directly against the OpenAI-compatible chat-completions endpoint. It does not install `ai`, `@ai-sdk/*` or a provider SDK. Reasons:

- The port (`ChatModelGateway`) already abstracts streaming, estimation and settlement; a second protocol would add a real failure surface.
- Provider SDKs would add runtime dependencies and version coupling without being authorized.
- The SSE surface needed here is small: text deltas, usage, finish reason, request id and errors.

The adapter normalizes provider output into `ModelChunk` and never exposes provider URLs, keys, raw model ids or provider types to the browser.

## 7. Provider adapter

`lib/infrastructure/ai/provider/` contains:

| File | Responsibility |
|---|---|
| `config.ts` | Server-only configuration, provider/base-URL allowlist, model allowlist, readiness reasons |
| `openai-compatible.ts` | Defensive SSE client: request construction, status/error mapping, UTF-8-safe line assembly, usage and finish parsing |
| `provider-gateway.ts` | `ChatModelGateway` implementation; server-owned prompts and upstream model; rejects simulation context |
| `index.ts` | Composition: simulator by default, provider only when ready |

Implemented behavior, verified by 29 mocked tests:

- Streams text, usage, provider request id and a finish reason.
- Tolerates a multi-byte character split across transport chunks, split JSON lines, CRLF, comment lines, unknown chunk types and a missing `[DONE]`.
- Treats `content_filter` as `safety` and tool/function calls as `error`, so a partial answer cannot look complete.
- Treats a stream that ends without a finish reason as incomplete/error rather than a successful answer.
- Preserves `Retry-After` on 429 and maps 401/403, non-OK responses, network failure, timeout and aborted reads to documented `AppError` codes.
- Sends `Idempotency-Key` derived from the request id and a bounded timeout (5–120 s).
- Never logs prompts, completions, credentials or provider bodies.

Deviation from the Phase 2 proposal: finer codes such as `PROVIDER_AUTH` and `PROVIDER_RATE_LIMITED` are not yet separate; non-OK provider responses currently map to `PROVIDER_UNAVAILABLE`. This is recorded in §17.

## 8. Fail-closed configuration gates

`readProviderConfig` must pass **every** gate before a provider gateway is composed:

1. `TALIB_REAL_INFERENCE=approved`.
2. An allowlisted provider id with a fixed server-owned base URL.
3. A server-only key of plausible length (20–512 characters).
4. A public model id that exists in the catalogue, is enabled, and is on the free lane.
5. An upstream model string on that provider's allowlist.
6. A positive `TALIB_MAX_MONTHLY_SPEND_USD` (≤ 10,000).
7. `TALIB_DATA_HANDLING_ACK=yes`.
8. `TALIB_LEDGER=durable` — the in-memory ledger can never satisfy this.
9. The local provider is rejected in production; Cloudflare also requires a valid 32-hex account id.

Any failure returns a reason and the simulator is used. Readiness is a secret-free summary (`ready`, `reason`, provider, public model id) suitable for diagnostics. Missing or invalid configuration never crashes the app and never half-enables inference.

Because gate 8 is currently unsatisfiable, metered inference is impossible in this repository even if every other variable is set. That is intentional and is the main reason Phase 5B cannot leak spend by accident.

## 9. Reservation and accounting lifecycle

`SpendLedger` now models a request explicitly:

| State | Meaning | Allowed transition |
|---|---|---|
| Reserved | Budget held before dispatch | → Dispatched, → Released (provably not dispatched) |
| Dispatched | Sent or about to be sent to a metered provider | → Settled, → Unknown |
| Settled | Actual usage recorded | terminal |
| Unknown | Dispatch may have been billed but usage is unavailable | terminal, stays counted |
| Released | Hold returned because no metered dispatch occurred | terminal |

Rules enforced in `send-message.ts`:

- Both the shared-lane and guest holds must succeed; a failed guest hold releases the shared hold because nothing was dispatched.
- Only a **metered** gateway marks dispatched. The simulator is provably network-free, so its hold remains releasable.
- Cancellation, an empty completion or a provider failure after dispatch marks billing `unknown`; the hold is not silently refunded.
- A failure with partial text settles what was produced and stores an incomplete turn.
- Settlement is idempotent per request; a late `finally` cannot double-settle.
- Duplicate `requestId` is rejected as `REQUEST_CONFLICT`, and a concurrent turn is `CONVERSATION_BUSY`, before reservation.
- A disabled or paid model is rejected; no free→paid substitution exists.
- A turn finishing after the student cleared the conversation cannot recreate it.

Test coverage: 16 ledger/store tests and 21 turn-orchestration tests, including metered vs simulated failure, unknown-billing retention, abort, partial output, duplicate request, busy conversation and the clear-during-stream race.

## 10. Learning engine

The engine remains pure and provider-independent: it produces a versioned `PromptPlan`; the gateway receives only that plan.

- `POLICY_VERSION` is now `2026-12-14.1`; the generated prompt snapshot and a drift test are updated together.
- Mode selection is reported as `modeDecisionStatus: "proposed-default"`, not as an approved policy. Student-facing copy no longer cites internal decision ids.
- A dedicated **code review order** is in the system prompt: intent → issue → why → fix or hint → test → uncertainty. It explicitly says not to bury the main defect in style advice and to review the student's approach before redesigning.
- Learning Mode prefers a hint or partial correction before a full rewrite; Execution Mode may give a direct fix or complete code.
- `safety` and `error` finish reasons are treated as incomplete output, never as a finished answer.
- The identity section keeps the chat-only boundary: no files, terminal, compiler or tools, and no claim of execution.
- Exercise text and student messages remain delimited, untrusted reference data.
- Both modes were reviewed in English and French; mode-specific sections are asserted by tests.

No claim is made that these prompts teach well. That is exactly what the evaluation layer is for, and only Phase 5B can measure it.

## 11. Evaluation suite

`evals/` separates deterministic policy verification from live model quality:

- **Cases:** 28 original synthetic scenarios — 14 English, 14 French; 14 Learning, 14 Execution. They cover concepts, off-by-one bugs, recursion, binary search, SQL joins, Java exceptions, incomplete snippets, repeated difficulty, direct solution requests, unsupported execution requests and prompt injection.
- **Rubric:** ten criteria with 0–4 anchors and a review procedure (`evals/rubric.md`).
- **Snapshot:** `evals/live-prompts.json` records the exact server-owned system prompts per mode/language/exercise; a unit test fails on drift.
- **CI layer:** `tests/unit/evals.test.ts` (38 tests) enforces case count, id uniqueness, mode/language coverage, non-empty expectations, correct prompt sections, absence of student text in system sections and snapshot sync.
- **Live layer:** `npm run eval:live` refuses to run unless `TALIB_EVAL_LIVE=approved`, an endpoint, key, model and positive spend cap are present, or a hard case cap is set when pricing is absent. It is not wired into `npm test`, `build` or CI.

No live evaluation was run and no model score exists. Applying an unmeasured score would be fabrication.

## 12. Conversation workspace

The `/chat` panel was refined without changing the product boundary:

- The transcript is the primary surface; mode, language and model controls are compact above it, with a short mode-switch hint.
- The panel states whether the session is simulated or live, and each assistant turn repeats its own label from turn metadata so a mixed session cannot mislabel a reply.
- Code blocks have an accessible copy button that reports copied/failed through `aria-live`; it never claims success when the clipboard fails.
- Markdown remains a safe subset rendered as React text; raw HTML stays literal.
- A keyboard-operable "technical details" button (`aria-expanded`/`aria-controls`) holds policy version, request id and simulator commands. It is collapsed by default and is not a nested `<details>`; the exercise hint remains the only native disclosure.
- Simulation controls render only when `NODE_ENV !== "production"`. During browser tests against the production build they stay usable through the documented `/simulate …` message commands, which are also confined to the simulator.
- Student-facing references to internal decisions (D-10/D-11) were removed from the UI copy.
- Loading, stop, retry, error, empty and restored states remain, with clear text and no fabricated execution.
- Layout stays dark/purple, readable at 390 px, and has no page-level horizontal overflow; code scrolls inside its own block.

Browser coverage was extended with a simulated-label/copy-code test, a technical-details-collapsed test and a populated-transcript mobile test.

## 13. Security, privacy and cost

| Area | Implemented control |
|---|---|
| Secrets | Provider key is read only in the server composition root; never returned, logged or sent to the client. No `.env` file or key is committed. |
| Browser boundary | The client submits the public request shape only; provider URL, credential, system prompt and upstream model id are server-owned. The gateway rejects a mismatched public model id. |
| Simulation isolation | Simulation context is attached only for the simulator and is explicitly rejected by the provider gateway. |
| Origin | Same-origin / `Sec-Fetch-Site` validation before any work. |
| Guest identity | HMAC-signed `HttpOnly`, `SameSite=Lax` cookie; server keys state by hash; read-only routes never mint a guest. |
| Content logging | Telemetry contains ids, status, code, lane, model id, policy version, duration and token counts only — no prompts, replies, code, cookies or IPs. |
| Input limits | JSON content type, 32,768-byte body, 8,000-character message, bounded history and 2,000-character exercise text. |
| Abuse | 20 requests per guest per 10 minutes, per-guest and global token holds, one active turn per conversation. |
| Model control | Catalogue check plus server-side upstream allowlist; no client-supplied model string. |
| Output safety | React-rendered text only; no `dangerouslySetInnerHTML`; links are not auto-generated. |
| Billing | Metered dispatch requires a durable ledger; unknown outcomes stay counted; no paid fallback. |
| Deployment guard | `TALIB_DEPLOYMENT=hosted` is refused until durable adapters exist. |

Residual risk: the in-memory ledger, guest store and conversations are single-process and reset on restart; that is acceptable only for local development and is why hosted mode is blocked.

## 14. Defects found and fixed

| Defect | Root cause | Fix | Regression evidence |
|---|---|---|---|
| Provider errors surfaced as `INTERNAL_ERROR` in the production browser build | Turbopack duplicated the error module across chunks, so `instanceof AppError` failed for an error thrown from another chunk | `isAppError` now also accepts the exact `AppError` name plus a known stable code; `toAppError` uses it | `tests/unit/errors.test.ts` (5) and the passing provider-failure e2e test |
| Budget could be released after a possibly billable dispatch | A single failure path released the hold unconditionally | Explicit dispatched marker; metered failures and cancellation become `unknown`; only the simulator releases | `turn-orchestration.test.ts` metered/unknown cases |
| Prototype simulation context could reach a real adapter | Context was attached based on the presence of a command | Context is attached only when the gateway is simulated; the provider gateway rejects it | provider-adapter config tests |
| Free lane could appear to fall back to paid | Ambiguous model handling | Disabled/paid models are rejected with no substitution; e2e asserts the paid option stays disabled | free-lane denial e2e |
| Duplicate submission could duplicate work | Request identity was not enforced at the store boundary | Replay is `REQUEST_CONFLICT`, concurrency is `CONVERSATION_BUSY` | orchestration tests |
| Stale UI after navigation could persist | Keyed native disclosure retained user state | Controlled hint state derived from the current exercise | existing Phase 4 e2e, still green |

The provider-error regression test failed before the fix and passed after it, in a production build, as required.

## 15. Validation evidence

All commands were run from the repository root with the project's pinned Node/npm and lockfile.

| Command | Result | Evidence |
|---|---|---|
| `npm run lint` | exit 0 | ESLint, no findings |
| `npm run typecheck` | exit 0 | `next typegen` succeeded; `tsc --noEmit` clean |
| `npm run test` | exit 0 | **15 files, 206 tests passed**, 0 failed, 0 skipped |
| `npm run build` | exit 0 | Production build completed; static/partial/dynamic routes reported |
| `npm run test:e2e` | exit 0 | **23 tests passed**, 0 failed, 0 skipped, Chromium, production build on port 3100 |
| `npm audit --audit-level=low` | exit 0 | `found 0 vulnerabilities` |
| `npm run eval:live` | **not run** | Requires Phase 5B authorization, credential and spend cap |

Unit distribution: guardrails 18, learning policy 14, provider adapter 29, i18n 10, UI stream 7, evals 38, turn orchestration 21, simulation 13, guest cookie 6, message body 5, conversation queries 4, stores 16, validation 12, exercises 8, errors 5.

Browser coverage includes the English turn and reload restore, French workspace and reply, Execution Mode, Stop, provider failure with retry, free-lane denial without paid fallback, clear without allowance reset, keyboard send, disabled paid model, simulated label and code copy, collapsed technical details, and 390 px overflow.

Warnings: the captured Vitest output includes a worker-isolation performance tip, not a test warning. No test was skipped and no check was suppressed.

## 16. Files changed

New:

- `lib/infrastructure/ai/provider/{config,openai-compatible,provider-gateway,index}.ts`
- `evals/{cases.json,rubric.md,README.md,live-prompts.json,run-live.mjs}`
- `tests/unit/{provider-adapter,evals,message-body,errors}.test.ts`

Modified (application):

- `app/api/capabilities/route.ts`, `app/chat/{page,Notebook,ConversationPanel,MessageBody}.tsx`, `app/globals.css`
- `lib/application/{ports,send-message}.ts`, `lib/contracts/chat.ts`, `lib/domain/errors.ts`
- `lib/infrastructure/{runtime.ts,memory/stores.ts,ai/simulated-gateway.ts}`
- `lib/learning/{guardrails,mode-policy,prompt-builder,types,version}.ts`
- `lib/i18n/messages/{en,fr}.ts`
- `package.json`, `.gitignore`

Modified (tests): `tests/e2e/chat.spec.ts`, `tests/unit/{guardrails,i18n,learning-policy,stores,turn-orchestration}.test.ts`.

Modified (docs): `README.md`, `docs/TECHNICAL_DESIGN.md`, `docs/specs/CONVERSATIONAL_PROTOTYPE.md`, `docs/PROJECT_CONTEXT.md`, `docs/DESIGN_SYSTEM.md`, plus this report.

No runtime dependency was added. `package.json` gains only the `eval:live` script. `evals/results/` is gitignored.

## 17. Risks, limitations and founder decisions

**Blocking Phase 5B**

1. **D-11 provider and funding:** approve a provider, model and free/paid capacity. This report recommends Cloudflare Workers AI + `@cf/qwen/qwen2.5-coder-32b-instruct` as the first candidate; it is not approved.
2. **Credential ownership and environment:** who owns the key, where it lives, and how it rotates.
3. **Spend cap:** a real maximum, separate from the prototype token bucket.
4. **Data handling:** confirm what synthetic student text may leave the machine and the retention terms of the chosen provider. The `TALIB_DATA_HANDLING_ACK` flag is an acknowledgement, not a policy.
5. **Durable accounting:** implement and verify a durable ledger/store before metered inference. The current gate deliberately blocks activation.
6. **D-10 mode policy:** confirm the default mode and the solution boundary; the code currently proposes Learning Mode.

**Known limitations**

- Non-OK provider responses collapse to `PROVIDER_UNAVAILABLE`; finer codes and retry policy are deferred.
- Provider request ids are read but not persisted for reconciliation.
- No provider-native unit accounting (Neurons/credits); the ledger counts estimated tokens.
- No live model evidence: teaching quality, bilingual quality, safety behaviour and cost per turn are unmeasured.
- The free catalogue and model deprecations change; the allowlist needs re-verification before use.
- No formal accessibility audit, screen-reader session or contrast measurement was performed.
- The in-memory runtime resets on restart and is not multi-instance.
- Cloudflare's 10,000 Neurons/day is account-wide and model pricing can change; the ~95 turns/day estimate is illustrative only.

**Recommendation:** review this report, decide D-10/D-11 and the data-handling question, then authorize a bounded Phase 5B pilot with a durable ledger, a small spend cap and a separate live-evaluation run. Do not enable real inference before those decisions.

**Next step:** founder review at the Phase 5A gate. No Phase 5B or Phase 6 work should begin without explicit approval.
