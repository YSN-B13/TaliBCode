# TaliBCode - Live Provider Readiness Specification (Phase 5C.1)

| Document information | Value |
|---|---|
| Version | 0.1 - Phase 5C.1 deliverable for founder review |
| Date | 17 December 2026 |
| Status | **Readiness specification, not live activation.** Real inference remains disabled; connections, discovery and chat are deterministic mocks only. Durable storage, live custom endpoints and spending are not implemented or authorized. |
| Scope | Verified contracts for provider states, spending lifecycle, fallback accounting, security controls, UI readiness and the complete Phase 5C.2 activation plan |
| Companion documents | [Founder decisions](../decisions/FOUNDER_DECISIONS_REQUIRED.md), [ADR-015](../decisions/ADR-015-PROVIDER_MANAGEMENT.md), [ADR-016](../decisions/ADR-016-DURABLE_STORAGE.md), [First live provider selection](../research/FIRST_LIVE_PROVIDER_SELECTION.md), [Provider management spec](./PROVIDER_MANAGEMENT.md), [Provider catalogue](../research/PROVIDER_CATALOG.md), [Technical design](../TECHNICAL_DESIGN.md) |

> **What is verified vs proposed.** Sections 1-7 describe behavior implemented in this repository and verified by deterministic offline tests. Section 8 describes the Phase 5C.2 work that has **not** been executed and must not begin without the listed founder approvals. No provider was contacted, no credential was validated, no money was spent and no database dependency was added in Phase 5C.1.

---

## 1. Verified baseline and current limits

| Area | Implemented and tested | Not implemented / disabled |
|---|---|---|
| Live inference | Simulator by default; fail-closed Phase 5A provider config gates | Any live provider call. In-memory ledger fails `TALIB_LEDGER=durable`; `TALIB_REAL_INFERENCE` is unset |
| Provider catalogue | 20-entry registry `2026-12-16.1`: 7 available, 9 experimental, 4 planned, 0 unavailable | Live discovery/validation; native Azure/Bedrock adapters; OAuth providers |
| Connections/credentials | Owner-scoped CRUD, AES-256-GCM envelopes with AAD, masked hints, active credential selection/replacement/deletion, lifecycle view | Durable storage, key rotation/backup runbook implementation, production persistence |
| Chat with provider models | Opaque `pm-…` ids, mock-verified model selection, mock chat with usage, honest mock label | Live chat, live usage reconciliation |
| Spending ledger | In-memory atomic reserve/hold/markDispatched/settleRequest/markUnknown/releaseHold per process, per-guest and global free allowances | Durable shared ledger, startup sweep, external reconciliation, spend caps in currency |
| Fallback | Opt-in, max 3, cost-monotonic, outage-only, cumulative worst-case reservation, conservative settlement after failed attempts | Automatic fallback for first live pilot (recommended disabled); live multi-attempt reconciliation |
| Endpoint security | `validateEndpoint` SSRF checks, `ENDPOINT_FETCH_OPTIONS`, `redirect: "error"`, `cache: "no-store"`, `revalidateEndpointForDispatch` requires DNS resolver | Wiring revalidation into a live adapter network path; custom endpoints disabled in production; DNS pinning/connection destination enforcement |
| UI | `/provider` connected-providers section, lifecycle labels, model search, expandable diagnostics, EN/FR, responsive screenshots | Live-verified state (unreachable by design), formal WCAG audit |
| Hosting | `assertLocalPrototype()` refuses `TALIB_DEPLOYMENT=hosted` | Durable guest/conversation/ledger adapters required for hosted mode (ADR-014) |

---

## 2. Provider and model state vocabulary

These labels must not be conflated. The catalogue `status` describes integration support; the connection `lifecycle` describes one owner's saved connection; live verification is a separate future fact.

| Concept | Values | Meaning in this build |
|---|---|---|
| Catalogue-listed | 20 entries | Public registry entry with category, protocol, limitations, dated official sources and `verificationDate` |
| Catalogue status | `available` (7), `experimental` (9), `planned` (4), `unavailable` (0) | Integration path inside TaliBCode, **not** live account verification. `planned`/`unavailable` are not configurable |
| Mock-compatible | Configurable entries (16 non-planned: cloud OpenAI-compatible, local, custom, mock) | Has a deterministic in-repo mock adapter path for test/discovery/chat; never contacts a network. Local/custom endpoints are only configurable in authorized development, not production |
| Configured | Connection lifecycle `configured` | Connection exists with a credential envelope and has not passed a mock connection test (or verification was reset by field/credential changes) |
| Mock-verified | Connection lifecycle `mock-verified`; model `mockVerified: true` for discovered models | Only the deterministic mock connection test succeeded. Manual models remain `mockVerified: false` and are not chat-selectable until verified according to the current rule |
| Live-verified | Lifecycle `live-verified` (reserved); model `verified` (always `false`) | **Unreachable in Phase 5C.1.** Only a future authorized live check with synthetic prompts may set this |
| Connection-error | Lifecycle `connection-error` when status is `invalid`, `rate-limited` or `unavailable` | Last mock test failed; does not imply live provider behavior |
| Disconnected | Lifecycle `disconnected` when no credential envelope remains | No active credential; cannot be mock-verified |
| Unavailable | Catalogue status `unavailable` | Reserved; currently no entry uses it |

Additional model rules: cost class is explicit (`free`, `paid`, `unknown`). Chat/fallback selection accepts only `free`/`paid` models from `mock-verified` connections; `unknown` is shown on the connection but excluded. Browser requests carry only opaque model ids; upstream ids are server-owned.

---

## 3. Spending lifecycle and accounting contract

### 3.1 States

The `SpendLedger` port (`lib/application/ports.ts`) and `MemorySpendLedger` (`lib/infrastructure/memory/stores.ts`) implement request holds with explicit states:

| State | Meaning | Allowed next transitions |
|---|---|---|
| `reserved` | Hold created before prompt construction/dispatch; budget is counted immediately | `dispatched` (metered dispatch), `released` (provably not billed), `unknown`, `settled` (direct completion) |
| `dispatched` | Metered request marked immediately before the provider stream begins | `settled` or `unknown`; **never** `released` |
| `settled` | Terminal: hold released from reserved and final amount added to spent (capped at limit in memory adapter) | terminal |
| `unknown` | Terminal/unresolved: hold amount moved into spent and kept counted; cannot be released | Reconciled later (not implemented in memory adapter) |
| `released` | Terminal: reserved hold returned to budget; only permitted when the request provably never reached a billable provider | terminal |

`reservationState(scope, requestId)` exposes the state for tests/diagnostics. Holds are keyed by `(scope, requestId)`; `hold` returns `false` for a duplicate key or insufficient budget; `releaseHold` only works from `reserved`; `markUnknown` refuses `settled`/`released` and moves the full hold to spent.

### 3.2 Turn flow in `lib/application/send-message.ts`

1. Validate request, conversation, mode, exercise, model authorization (`AuthorizedModelResolver`), rate limit and single active request.
2. Build the provider-independent learning plan (or simulator plan).
3. `reservation = executionGateway.maxTokens(modelRequest)`.
4. Hold `global:free` (or lane scope) then `guest:<hash>` with the same `requestId`. If the guest hold fails, the global hold is released before throwing `BUDGET_EXHAUSTED`; if the global hold fails, `FREE_LANE_UNAVAILABLE` (no hold created). No silent paid substitution.
5. Create the streaming turn; on metered execution mark both scopes `dispatched` before iterating the provider stream.
6. Outcomes:
   - **Success with reported usage:** settle reported `input+output` (or conservative estimate if missing/null).
   - **Success without usage:** settle estimated input + estimated output tokens (tested: greater than 0, below allowance; never treated as free).
   - **Empty completion / guardrail rejection:** settle the full reservation; emit `EMPTY_COMPLETION`.
   - **Failure after partial text (unmetered or metered):** keep partial text with `INCOMPLETE` guardrail; settle conservative amount (`settlementAmount`).
   - **Cancellation (client abort) or metered failure with no output:** `markUnknown` (kept counted); cancellation sets turn status `cancelled`.
   - **Unmetered failure with no output** (simulator only): `release` both holds.
   - **Late completion after conversation cleared/expired:** `finally` re-checks current conversation; never resurrects it. Billing still settles/unknowns.
7. Settlement/release/unknown is guarded by a local `settled` flag so each turn performs exactly one terminal transition.

**Important honesty note:** with a metered provider, current code calls `markUnknown` on **every** pre-output failure and on client abort because it cannot prove the provider did not bill input. That is deliberately conservative. Only `releaseHold` on a `reserved` hold is safe; the memory adapter does not reconcile `unknown` back to a lower amount.

### 3.3 What is proven vs not proven

| Property | Status | Evidence / limitation |
|---|---|---|
| Atomicity under concurrency | Proven only within one Node process/event loop; `reserve` checks and increments synchronously | Unit tests with concurrent holds/turns; cross-process atomicity requires durable SQL transaction (ADR-016) |
| Duplicate request prevention | Conversation rejects duplicate `requestId` (`REQUEST_CONFLICT`); ledger rejects duplicate `(scope, requestId)` hold | Unit tests; resets across restart/multiple processes |
| Restart recovery | **Not present**; memory state is lost on restart | Test documents loss contract: unknown holds and full allowance reset; ADR-016 requires startup sweep/reconciliation |
| Per-guest and global limits | In-memory token allowances (`LIMITS.guestTokenAllowance`, `globalFreeTokenAllowance`) checked atomically per process | Tokens only; no currency ledger or provider-price model yet; per-guest daily request cap not yet added |
| Never release after dispatch | Enforced by `MemorySpendLedger.releaseHold` state check and tested for metered failure/cancellation | Cross-process/durable enforcement pending |
| Missing usage | Conservative token estimate | Tested |
| Cancellation before dispatch | Request validation/rate-limit failures occur before hold; guest hold failure releases global hold | Tested |
| Cancellation during stream | `markUnknown` for metered provider; aborted partial reply not saved as complete | Tested |
| Provider attempt persistence | **Not present**; fallback attempts are in-memory diagnostics only | Phase 5C.2 durable attempt ledger required for reconciliation/audit |
| External reconciliation | **Not present** | Must be designed before live metered/free billing trust |

---

## 4. Fallback accounting validation

Phase 5B reserved only `max(individual estimates)` across candidates, which was insufficient if the primary failed and a fallback was also billable. Phase 5C.1 implements and tests cumulative worst-case accounting:

- `FallbackChatGateway.maxTokens(request)` **sums** every eligible candidate's `maxTokens` (existing test expects 570 for estimates 120 + 450). This is the amount held before dispatch.
- `failedAttemptCount` counts attempts whose outcome is `failed`. If any attempt failed, `send-message.ts` settles the **full cumulative reservation** for the successful or partially successful turn because failed attempts may have billed input whose usage is unknown.
- If the primary answers with no failed attempt, settlement uses reported usage or conservative estimate and releases the unused portion of the reservation.
- If **every** candidate fails: metered gateway marks the full hold `unknown` (kept counted); no fallback error is masked. Non-eligible failures (auth, rate-limit, validation, safety, spend, empty completion) do not trigger fallback.
- Concurrency test: a shared budget of 1,000 with primary 300 + fallback 450 reserves 750 per turn; of two concurrent turns exactly one is authorized (`FREE_LANE_UNAVAILABLE` for the second), the winner holds 250 remaining while streaming, then settles 8 tokens of reported usage leaving 992. The budget cannot be over-committed by concurrent cumulative reservations in the single-process adapter.
- Additional tests cover: cumulative reservation sum, conservative full-reservation settlement after a fallback answered, all-fallback failure keeping the hold counted, missing usage estimate, cancellation before dispatch vs during stream, duplicate holds, concurrent holds, unknown billing, and restart-loss contract.

**Limitations / residual risks:**

1. If a failed attempt actually incurs no billing (e.g. connection refused before any request reached the provider), conservative settlement over-charges the student's token allowance until reconciliation; acceptable fail-closed behavior but should be monitored.
2. Failed attempts' usage is not observed or persisted; a durable provider-attempt record and provider-side reconciliation are needed before paid fallback is ever enabled.
3. Memory ledger is single-process only; restart/cross-instance correctness requires ADR-016.
4. **Recommendation:** keep automatic fallback **disabled** for the first live pilot (see [FOUNDER_DECISIONS_REQUIRED.md](../decisions/FOUNDER_DECISIONS_REQUIRED.md)) to avoid multi-attempt billing ambiguity altogether. Free→paid fallback remains prohibited in all cases.

---

## 5. Security and privacy review

### 5.1 Controls verified in code/tests

| Control | Implemented behavior | Tests / limits |
|---|---|---|
| Credential encryption | AES-256-GCM, random 12-byte IV, AAD `talib.credential.v1:<ownerHash>:<connectionId>:<credentialId>`; key from `TALIB_CREDENTIAL_KEY` base64 32 bytes; keyVersion persisted; malformed configured key fails closed; production refuses credential writes without configured key | Unit tests: round-trip, fresh IV, AAD binding, tamper, key/version validation, masking, env vs ephemeral key, fail-closed. Not a key-management/HSM audit; rotation/backup not implemented |
| Secret exposure | Full secrets only accepted in write body; responses/errors contain masked hint (`••••last4`); adapter never logs prompts/completions/credentials/bodies; error envelopes omit provider bodies | Unit/API tests; not a formal redaction audit of future logs |
| Owner isolation / guest boundary | Owner hash derived from signed guest cookie; all provider reads/writes recheck ownership and return 404 for missing/foreign resources; read-only catalogue uses `peekGuest` without minting; writes use `resolveGuest` lazily | Provider service/API tests; guest cookie remains pseudonymous, no account auth |
| API auth and CSRF | Same-origin enforcement on writes (`ORIGIN_REJECTED`); JSON media type; 16 KiB body cap; strictly parsed schemas rejecting unknown keys; per-guest write rate limit (60 / 10 min, `Retry-After`); `Cache-Control: no-store`, `X-Content-Type-Options: nosniff` | Provider API tests. No user login/authorization beyond guest cookie; same-origin is not a substitute for authentication |
| Endpoint/SSRF | Scheme/host/port validation; reject URL credentials/query/fragment; block private, loopback, link-local, CGNAT, metadata and internal suffixes; loopback/HTTP only non-production with explicit env opt-in; injected DNS checks every resolved address; `revalidateEndpointForDispatch` requires a resolver and re-validates | Unit tests for all rejections and DNS rebinding/public reset cases. **Revalidation is not wired to a live network path** and there is no DNS pinning/connection-time destination enforcement or proxy/DNS audit; unit tests are not a penetration test |
| Redirects/caching | `OpenAICompatibleProvider` sets `redirect: "error"` and `cache: "no-store"`; `ENDPOINT_FETCH_OPTIONS` documents same | Adapter test asserts options. Live path not enabled; redirect/credential replay cannot occur in the current provider adapter |
| Timeout/cancellation | Combined client `AbortSignal` + `AbortSignal.timeout(timeoutMs)` on fetch; streaming abort maps to abort/timeout `PROVIDER_UNAVAILABLE`; reader released in `finally` | Adapter tests include abort mid-stream, split multi-byte chunks, unknown chunk types, missing `[DONE]`. `AbortSignal.any` fallback to request signal if unavailable could omit timeout on older runtimes |
| Model boundary | Browser sends only opaque `pm-…` or static ids; server resolves owner-bound model; unverified/foreign/unknown/upstream strings rejected | Provider service/turn tests. Live allowlist still only Phase 5A configs (`openrouter`, `cloudflare-workers-ai`, local) — Groq is **not yet** in the live allowlist |
| Custom endpoints | Disabled in production; local only dev with env flag; explicit UI limitation labels | E2E production build rejects local endpoint. Live custom endpoints remain disabled pending network-security review |
| Hosting | `TALIB_DEPLOYMENT=hosted` refused; no durable state | Must not be bypassed before ADR-016 |

### 5.2 Findings and required fixes before live traffic

1. **Real-provider network path not hardened yet.** `revalidateEndpointForDispatch` exists and is tested but unused; the existing `OpenAICompatibleProvider` does not re-validate DNS/connection destination per request or pin the validated address. Do not enable live custom endpoints; fixed allowlisted cloud base URLs must still be re-validated/DNS-checked in Phase 5C.2. A unit test is not a penetration test.
2. **No durable credentials/accounting.** Hosted mode refused; a crash loses holds/allowances; multi-instance unsafe. Address with ADR-016 before any live pilot.
3. **Guest auth is not account auth.** Anyone with a guest cookie can manage that guest's connections; cookies must be HttpOnly/Secure/SameSite as already configured, but there is no login/recovery. Students must understand a guest session is not a durable account.
4. **Provider data leaves the server.** Live prompts include exercise context, current-session history, mode/language and code; disclose provider identity, processing country and retention/ZDR terms. Do not log raw content; keep telemetry content-free.
5. **Currency spend control absent.** Ledger counts tokens, not USD. A live paid lane needs a documented per-model price/max-cost conversion, a currency budget, atomic reservation and reconciliation; until then keep server-funded spend at $0 and only allow free-classified BYOK models.
6. **Rate limiting is process-local.** In-memory rate limiter resets on restart and is per instance; durable shared limits are needed for hosted/multi-instance.
7. **Key lifecycle incomplete.** Single env key; rotation/re-encryption, backup/restore, deletion verification and access control runbook must be approved and implemented (ADR-016). Never commit keys; Playwright fixture key is test-only and must not be reused.
8. **No formal security audit.** Accessibility, penetration testing, dependency audit and privacy review remain separate gates; report limitations honestly.

---

## 6. Provider catalogue review (all 20 entries)

All 20 entries are catalogue-listed in `lib/providers/registry.ts` (`PROVIDER_CATALOGUE_VERSION = "2026-12-16.1"`). "Mock-compatible" means the entry has a configurable path and deterministic mock adapter coverage for Phase 5C.1; no entry is live-verified. `planned` entries are not configurable. See [PROVIDER_CATALOG.md](../research/PROVIDER_CATALOG.md) for sources and full classification.

| # | Provider id | Catalogue status | Mock-compatible | Possible lifecycle in this build | Live-verified |
|---|---|---|---|---|---|
| 1 | `mock` | available | Yes (in-repo fixture) | configured / mock-verified / connection-error / disconnected | Never (mock-only by design) |
| 2 | `openai` | available | Yes | configured / mock-verified / connection-error / disconnected | No |
| 3 | `anthropic` | experimental | Yes (manual ids; compatibility layer) | same | No |
| 4 | `google-gemini` | experimental | Yes | same | No |
| 5 | `groq` | available | Yes (mock fixtures only; not live ids) | same | No |
| 6 | `mistral` | available | Yes | same | No |
| 7 | `openrouter` | available | Yes | same | No |
| 8 | `cloudflare-workers-ai` | experimental | Yes (manual ids; no mock discovery) | same | No |
| 9 | `together` | available | Yes | same | No |
| 10 | `deepseek` | available | Yes | same | No |
| 11 | `xai` | experimental | Yes | same | No |
| 12 | `cohere` | experimental | Yes (manual ids) | same | No |
| 13 | `github-models` | experimental | Yes (manual ids; no mock discovery) | same | No |
| 14 | `azure-openai` | planned | No (not configurable) | none | No |
| 15 | `aws-bedrock` | planned | No (not configurable) | none | No |
| 16 | `ollama` | experimental | Yes in development only (loopback) | configured / mock-verified / connection-error / disconnected (dev only) | No |
| 17 | `lm-studio` | experimental | Yes in development only (loopback) | same (dev only) | No |
| 18 | `custom-openai-compatible` | experimental | Yes in development only; HTTPS public validation | same (production custom endpoint disabled pending network review) | No |
| 19 | `chatgpt-oauth` | planned | No (OAuth not implemented) | none | No |
| 20 | `github-copilot` | planned | No (OAuth not implemented) | none | No |

**Honesty rule:** mock connection tests/discovery/chat are deterministic fixtures. They do not establish live interoperability, current model ids, prices, quotas or data handling. Groq's mock fixtures are known stale relative to the official Dec 2026 model page and must not be used as a live allowlist.

---

## 7. `/provider` UI readiness (implemented in 5C.1)

Within the existing dark/lavender design system, without redesigning unrelated pages:

- **Connected providers section** showing saved connections with lifecycle label (`Configured`, `Mock-verified`, `Live-verified` reserved, `Connection error`, `No credential`), model count and a `Manage` action that opens the matching provider dialog. Empty state explains how to start.
- **Search/filter** retained for the catalogue; model selection in the configuration section has a live text filter by provider or model name; the currently selected default stays visible even when filtered; no-match messages are shown.
- **Provider identity/limitations** retained; no unlicensed logos were added (text names only).
- **Credential management and configuration dialogs** retained (masked hints, add/select/replace/delete, two-step delete connection, manual model entry, discovery, mock test).
- **States:** loading, empty, error (`role="alert"`), saving/working labels, `aria-busy` on the config form, disabled actions and explicit warnings.
- **Free/paid/unknown cost indicators** visible on models; unknown-cost models excluded from chat/fallback selects.
- **Diagnostics disclosure:** essential warnings (live inference disabled, deterministic mock verification, mock notice) remain always visible; storage, encryption key source and catalogue version moved into an accessible native `<details>` disclosure with a localized summary.
- **EN/FR and responsive:** all new strings added to both dictionaries with parity tests; Playwright checks at 1440, 768 and 390 px in both languages with screenshots under `docs/reports/assets/phase-05c1-*`.
- **Not done:** no formal WCAG audit, no live-verified UI state (deliberately unreachable), no provider logos.

---

## 8. Phase 5C.2 implementation plan (not executed; requires approval)

Phase 5C.2 is the first authorized live-provider integration path. Each step is a vertical slice with an explicit gate; do not combine steps or bypass gates. **No step below starts until the founder approves D-10, D-11, D-12, D-14, ADR-015 and ADR-016 (as applicable), and authorizes Phase 5C.2 in writing.**

### 8.1 The 10-step live pilot journey and activation gates

| Step | Student/operator journey | Required implementation before this step | Activation gate / evidence |
|---|---|---|---|
| 1 | **Operator enables pilot environment** | Durable storage adapter (ADR-016), configured key, provider allowlist including Groq, kill switch, updated env/ops runbook | Founder approval record; `TALIB_DEPLOYMENT` hosted mode allowed only with durable adapters + valid `TALIB_CREDENTIAL_KEY`; startup self-check passes; kill switch defaults off/enabled safely |
| 2 | **Student opens `/provider` and reads disclosure** | Live vs mock status labels, Groq/provider data-handling notice, consent acknowledgement, EN/FR copy, no logos without permission | Playwright EN/FR + accessibility checks; copy reviewed; live inference ready flag is honest; no mock result shown as live |
| 3 | **Student saves BYOK connection** | Groq added to registry/config as configurable live provider; durable encrypted credential storage; same-origin/body/rate/owner checks; production key active | Encrypted credential persists across restart; owner isolation tests; malformed key/endpoint/secret failures fail closed; no secret in logs/responses; delete removes row + config refs |
| 4 | **Connection verification and model setup** | Authorized live connection check and either bounded `/models` discovery filtered by server allowlist or manual ids with explicit cost class; update Groq fixtures/stale ids | Live test uses synthetic data only; explicit timeout/abort/redirect error/no-cache; Discovery output never trusted for cost/price; model id `openai/gpt-oss-120b` (and `openai/gpt-oss-20b` if approved) confirmed against official page on activation day; live-verified only after successful check |
| 5 | **Student configures default model and cost class** | Server-side model allowlist and explicit `free`/`paid`/`unknown` classification; free→paid prohibition; fallback disabled by default; client cannot submit upstream ids | Config API rejects arbitrary ids/unknown cost/paid fallback from free; default model persists; UI shows cost class and provider identity |
| 6 | **Student starts a `/chat` turn with live model** | Real gateway composition behind all Phase 5A gates extended for Groq/BYOK; provider-independent learning prompts preserved; history disclosure; mode/language policies intact | Readiness diagnostics report live intentionally; EN/FR learning-mode and execution-mode synthetic checks; no simulation context reaches live adapter; prompt injection in code snippet treated as data |
| 7 | **Server authorizes and reserves budget** | Durable atomic spend ledger (`hold → dispatch → settle/unknown/release`), currency/token budget for free BYOK, per-guest/global limits, idempotency `(scope, requestId)`, rate limits shared/durable, `$0` server spend guard | Concurrency tests across connections/processes never exceed cap; duplicate request rejects; restart releases expired `reserved` and keeps dispatched `unknown`; fail-closed `ACCOUNTING_UNAVAILABLE` before provider call |
| 8 | **Single live dispatch with streaming** | Hardened `OpenAICompatibleProvider`/new gateway: connection-time DNS/private-address revalidation and destination pinning, `redirect: "error"`, `cache: "no-store"`, timeout + client abort, defensive SSE parser, usage capture, provider request id; no fallback in pilot | Network security review/threat model complete; no live custom endpoints; synthetic live smoke (one request, authorized budget) confirms stream, usage, abort, timeout, 401/429 mapping and no credential leakage; unit tests are not a pen test |
| 9 | **Settlement, cancellation and failure handling** | Conservative settlement for missing usage/partial output; `unknown` kept counted on cancellation/failure after dispatch; durable provider attempt record (metadata only); reconciliation/operator sweep for `unknown` | Tests for reported/missing usage, cancel before/after dispatch, timeout, 429/auth failures, all-fallback (if ever enabled), duplicate and restart; reconciliation runbook verified on synthetic rows; no release after dispatch |
| 10 | **Pilot monitoring, review and rollback** | Operator dashboard/logs (content-free metrics: state counts, denial codes, latency, token totals), kill switch, rollback steps, pilot feedback and EN/FR quality evaluation with rubric; incident/disable procedure | Invited-cohort pilot charter/consent (D-08), success thresholds (D-09), data retention review (D-14); verify no critical security defect; document limitations; founder decision before expanding providers or enabling fallback/paid lane |

### 8.2 Concrete work packages (ordered, independently reviewable)

1. **Durability foundation (ADR-016):** add SQLite adapter + migrations for guests, conversations, provider connections/credentials/configs, ledger buckets/reservations and provider attempts; startup sweep/reconciliation; key rotation/backup runbook; tests for atomic concurrency, idempotency, restart recovery and owner isolation. Remove refusal of hosted mode only behind explicit durable adapter check.
2. **Spending contract v2:** define currency and token budgets for the pilot (`$0` server-funded BYOK free lane), per-guest daily request cap, reserved/unknown/reconciled semantics, provider-attempt rows, and explicit error codes (`ACCOUNTING_UNAVAILABLE`, `BUDGET_EXHAUSTED`, `FREE_LANE_UNAVAILABLE`). Keep free→paid prohibition and fallback off.
3. **Live provider wiring for Groq:** extend `ProviderRuntimeConfig`/registry/allowlist and a live `AuthorizedModel` path so a saved BYOK Groq connection can be resolved server-side; update stale mock fixtures only as deterministic test fixtures, not live evidence; add production env/bootstrap documentation without secrets.
4. **Network hardening:** wire connection-time endpoint validation/DNS resolution + destination pinning for the allowlisted provider path; ensure no redirect/credential forwarding; audit timeout/cancellation and error redaction; document that DNS pinning still needs review.
5. **Live verification and safety labels:** implement authorized live connection check + bounded model discovery/cost classification and `live-verified` transition; keep mock-only verification clearly labelled; add kill switch.
6. **UI/pilot disclosure:** live consent/data-handling notice, actual provider/model label, error/retry/cap messages in EN/FR, accessible states, screenshots and responsive checks.
7. **Security and quality gates:** threat model update, rate/body/owner tests, dependency and license review (D-13), formal accessibility review recommendation, authorized live smoke with synthetic prompts and recorded cost (must be $0 free plan), EN/FR learning/execution eval cases; rollback verification.
8. **Pilot charter:** D-08 eligibility/consent/retention, D-09 success metrics/budget/timeline, support/escalation path, incident disable procedure, post-pilot report.

### 8.3 Activation gates (all must be true before any live request)

- [ ] Founder approvals recorded for D-10, D-11, D-12, D-14, ADR-015 and ADR-016 (with any modifications).
- [ ] First provider/model allowlist approved; official docs/prices/model ids re-checked on activation day; Groq BYOK free plan confirmed usable from Morocco by an operator without student data.
- [ ] Durable transactional storage + ledger implemented and tested for concurrency, idempotency, restart recovery, unknown billing and owner isolation; key provisioning/rotation/backup/deletion runbook complete; no plaintext or in-memory fallback in hosted mode.
- [ ] Live network path hardened and reviewed: connection-time DNS/private-address checks + destination pinning, no redirects, no cache, timeout/abort, redaction; custom endpoints remain disabled; unit tests are not claimed as penetration testing.
- [ ] Kill switch and rollback verified; `$0` server-funded cap and BYOK-only enforced; free→paid forbidden; fallback disabled for pilot.
- [ ] Honest UI/EN-FR/disclosure/consent implemented; live vs mock labels verified; learning engine and mode distinctions preserved and evaluated with synthetic EN/FR cases.
- [ ] Operator monitoring/reconciliation for `unknown` holds and provider attempts; content-free logs; pilot charter/consent effective; no unresolved critical security/privacy defect.

**Exit criteria for Phase 5C.2:** an invited pilot can complete the 10-step journey with a student's own Groq free-plan key, see honest live/mock labels and clear errors, incur zero TaliBCode-funded provider spend, and demonstrate by deterministic tests plus authorized live smoke evidence that budget cannot be exceeded, credentials do not leak, cancellation/timeout/unknown billing are handled conservatively, and rollback works. No fallback, paid lane, server-funded pool, OAuth flow, custom endpoint or additional provider is enabled without a new explicit approval.
