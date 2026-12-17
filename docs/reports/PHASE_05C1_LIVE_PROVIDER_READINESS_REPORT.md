# TaliBCode - Phase 5C.1 Live Provider Readiness Report

| Document information | Value |
|---|---|
| Phase | 5C.1 - live-provider readiness and founder review package |
| Date | 17 December 2026 |
| Status | **READY FOR REVIEW** - no live activation, database adapter, dependency, deployment or provider spend was performed |
| Baseline | Commit `8d4dbf0` (`feat(provider): add provider manager with encrypted credentials`) on `main`; Phase 5C.1 changes are uncommitted working-tree changes |
| Requirement areas | Readiness for FR-11, FR-02/03/04/09 preservation, proposed amendments to D-10/D-11/D-12/D-14, ADR-015, new proposed ADR-016 |
| Companion documents | [Live provider readiness spec](../specs/LIVE_PROVIDER_READINESS.md), [ADR-016 durable storage](../decisions/ADR-016-DURABLE_STORAGE.md), [Founder decisions required](../decisions/FOUNDER_DECISIONS_REQUIRED.md), [First live-provider selection](../research/FIRST_LIVE_PROVIDER_SELECTION.md), [Provider management spec](../specs/PROVIDER_MANAGEMENT.md), [Provider catalogue](../research/PROVIDER_CATALOG.md), [ADR-015](../decisions/ADR-015-PROVIDER_MANAGEMENT.md) |

> **Honesty statement.** Phase 5C.1 is a readiness pass on a fully simulated/mock-verified application. No provider was contacted, no API key was validated, no money was spent, no real inference was activated, no OAuth flow was implemented, no durable storage adapter or dependency was added and nothing was deployed. Mock tests verify deterministic integration and control flow only; they are not live interoperability, a penetration test, a formal accessibility audit or a teaching-quality evaluation.

---

## 1. Executive summary

Phase 5C.1 prepared TaliBCode for a first authorized real-provider integration (Phase 5C.2) without activating any live capability. The work produced:

- A **defect fix to fallback accounting:** `FallbackChatGateway` now reserves the cumulative worst-case sum of all candidate estimates (previously only the largest single estimate), and `send-message.ts` settles the full cumulative reservation when any fallback attempt failed, because a failed attempt may have billed input whose usage is unknown. Metered failure/cancellation with no output stays `unknown` (kept counted); only an unmetered simulator failure releases.
- **Connection lifecycle** labels (`configured`, `mock-verified`, reserved/unreachable `live-verified`, `connection-error`, `disconnected`) separate from catalogue status, surfaced in API/UI.
- **Network hardening groundwork:** `OpenAICompatibleProvider` now sets `redirect: "error"` and `cache: "no-store"`; `revalidateEndpointForDispatch` re-validates endpoints with a mandatory DNS resolver and is unit-tested for DNS rebinding/private addresses. It is **not yet wired to a live network path**, and custom endpoints remain disabled in production.
- **`/provider` improvements** within the existing dark/lavender design system: connected-providers section with lifecycle badges, searchable model filter (selected default remains visible), expandable storage/encryption/catalogue-version diagnostics while essential live-disabled/mock warnings remain visible, EN/FR strings, responsive screenshots at 1440/768/390 px in both languages.
- **Founder-review package:** live readiness spec with the 10-step live journey and activation gates, ADR-016 recommending SQLite-first durable storage for a single persistent Node instance (PostgreSQL if serverless/multi-instance; Redis not authoritative; in-memory only for local simulation), founder decisions document for D-10/D-11/D-12/D-14/ADR-015/ADR-016 (all unapproved), and first-live-provider research recommending Groq BYOK Free-plan (`openai/gpt-oss-120b`, alternate `openai/gpt-oss-20b`) with automatic fallback disabled, no server-funded spend and custom endpoints disabled.
- **Evidence:** `npm ci`, lint, typecheck, 290 unit tests across 21 files, production build, Playwright browser tests (27 passed, repeated), `npm audit --audit-level=low` (0 vulnerabilities) and `git diff --check` all passed.

The build remains simulated: every connection test, discovery result and provider-model chat reply is a deterministic in-repo mock labelled as such. The work stops at the founder review gate; Phase 5C.2 has not begun.

## 2. Original repository baseline

Verified before any Phase 5C.1 edit:

- Branch `main`, HEAD `8d4dbf0` (`feat(provider): add provider manager with encrypted credentials`), clean working tree.
- Phase 5B baseline: 279 unit tests across 20 files, 26 browser tests, lint/typecheck/build/audit passing, 0 audit vulnerabilities.
- Real inference disabled by default (fail-closed Phase 5A gates); provider connections, encrypted credentials, model config and spending allowances stored in process memory only; `TALIB_DEPLOYMENT=hosted` refused; `MemorySpendLedger` fails `TALIB_LEDGER=durable`, so metered live inference is impossible by construction.
- Catalogue `PROVIDER_CATALOGUE_VERSION = "2026-12-16.1"` with 20 entries: 7 `available`, 9 `experimental`, 4 `planned`, 0 `unavailable`.
- `/provider` had catalogue cards, search/category filters, configuration dialogs, credentials, manual models and default/fallback configuration, with a visible diagnostics panel; `/chat` offered mock-verified provider models and preserved the provider-independent Learning Engine.
- Local Node v22.23.3 available (`node:sqlite` available with ExperimentalWarning on Node 22); no database, Redis, auth SDK or new dependency.

## 3. Architecture findings

1. **Fallback reservation was under-counted.** Taking `max(maxTokens)` across candidates could reserve less than the sum of multiple billable attempts if the primary failed and a later candidate answered. Fixed in `lib/application/fallback-gateway.ts` and `lib/application/send-message.ts`.
2. **Spending correctness was process-local.** The `SpendLedger` port and `MemorySpendLedger` implement atomic-in-process `reserved → dispatched → settle/unknown/release`, duplicate-(scope, requestId) rejection and owner/session scoping, but restart loses unknown holds and resets allowances, and multiple processes cannot share state. Not claimed as durable. ADR-016 proposes SQLite-first durable adapters behind existing ports.
3. **Provider attempts were not persisted.** `FallbackChatGateway` keeps per-attempt records `{modelId, outcome, errorCode?, durationMs}` in memory only; reconciliation/audit requires durable rows (Phase 5C.2).
4. **Catalogue status and connection state were conflated.** Phase 5B exposed `status` (`unverified`/`verified`/`invalid`/`rate-limited`/`unavailable`) which could be read as live verification. Phase 5C.1 adds `ConnectionLifecycle` (`configured`/`mock-verified`/`live-verified`/`connection-error`/`disconnected`); `live-verified` is reserved and unreachable, model `verified` stays `false`, and mock results remain explicitly mock.
5. **Endpoint security helpers were not applied at request dispatch.** `ENDPOINT_FETCH_OPTIONS` existed, but the adapter did not set `redirect`/`cache` explicitly and there was no connection-time revalidation helper. Both addressed; the live path is still not enabled and revalidation is not wired to a live request.
6. **Spending is token-based, not currency-based.** Per-guest/global token allowances exist; there is no USD/price ledger, no provider-attempt reconciliation and no durable shared rate limit. Hence server-funded spend must stay `$0` for a first BYOK free pilot and paid inference stays blocked.
7. **Learning Engine separation held.** Mode/language policy, prompts, history boundaries and structured code review remain provider-independent; Phase 5C.1 changed only accounting, provider state/UI, endpoint hardening and docs.
8. **Optional fallback remains opt-in and cost-monotonic** (`MAX_FALLBACKS = 3`, free→paid prohibited, no fallback after emitted output/abort or on auth/rate-limit/validation/safety/spend/empty-completion failures). Recommendation: keep automatic fallback disabled for the first live pilot.

## 4. Defects and fixes

| Defect | Fix | Evidence |
|---|---|---|
| Phase 5B reserved `max(single estimate)` across fallback candidates, insufficient for multiple billable attempts | `FallbackChatGateway.maxTokens` sums every eligible candidate's estimate; `failedAttemptCount` getter added; `send-message.ts` settles the full cumulative reservation when any attempt failed | Updated fallback tests (sum 570 for 120 + 450), settlement tests, all-fallback-failure test, concurrency test (budget 1,000; 300+450 reserved per turn; exactly one of two concurrent turns authorized; winner settles 8 reported tokens leaving 992) |
| Failed/cancelled metered turns could look releasable | Metered failure/cancellation with no output marks the hold `unknown` (kept counted); `releaseHold` only transitions from `reserved`; unmetered simulator failure releases | `stores.test.ts`, `turn-orchestration.test.ts` |
| Provider connection status could be mistaken for live verification | Added `ConnectionLifecycle`, `lifecycleOf`, `toConnectionView`, UI labels; `live-verified` reserved/unreachable | `provider-service.test.ts` lifecycle tests; UI assertions |
| OpenAI-compatible adapter did not explicitly disable redirects/caching | Added `redirect: "error"` and `cache: "no-store"` to fetch init | `provider-adapter.test.ts` |
| No connection-time endpoint revalidation helper | Added `revalidateEndpointForDispatch` requiring DNS resolver; rejects rebinding/private results; fails closed without resolver | `provider-endpoint.test.ts` (16 tests) |
| `/provider` lacked a connected-providers overview, model search and crowded diagnostics | Added connected-providers section with Manage action, model text filter preserving selected default, expandable native `<details>` for storage/encryption/catalogue version while keeping essential warnings visible | Playwright test + screenshots EN/FR at 3 widths |
| Mocks/fixtures for Groq model ids could be mistaken for live ids | Documented as stale frozen fixtures; not used as live allowlist; first-live research uses re-checked official Dec 2026 ids | `FIRST_LIVE_PROVIDER_SELECTION.md`, `PROVIDER_CATALOG.md` |

## 5. Storage recommendation and approval status

ADR-016 (`docs/decisions/ADR-016-DURABLE_STORAGE.md`) evaluates in-memory, SQLite, PostgreSQL and Redis for guest sessions, conversations, provider connections, encrypted credentials, model configurations, spending allowances, reservations and provider attempts.

- **Recommended (proposed, not approved):** SQLite on a single persistent Node instance behind the existing store ports, using `node:sqlite` or a vetted driver if experimental status on Node 22 is unacceptable. Transactional `reserve`/`dispatch`/`settle`/`unknown`/`release`, unique `(scope, request_id)`, versioned migrations, startup sweep (expired `reserved` → released; stale `dispatched` → `unknown`), encrypted backups, key-version rotation with `TALIB_CREDENTIAL_KEY` kept outside the database, fail-closed on store/key failure.
- **PostgreSQL:** the documented target if the founder chooses serverless/multi-instance hosting; not needed if one persistent instance is acceptable.
- **Redis:** not recommended as the system of record (asynchronous persistence, weaker durability/reconciliation); optional later for ephemeral caches/rate limits.
- **In-memory:** retained only for local development, deterministic tests and the simulated prototype.

**Approval status:** ADR-016 is **Proposed**. No database dependency, schema, migration or adapter was added. Durable storage and real credential persistence require founder approval under D-14/D-11 and explicit Phase 5C.2 authorization.

## 6. Spending model and accounting validation

Verified lifecycle (in-memory adapter, single process): `reserved` (hold before dispatch, counted immediately) → `dispatched` (metered, immediately before provider stream) → `settled` (release hold, add final amount to spent) or `unknown` (move hold to spent, kept counted; no release). `released` is allowed only from `reserved` when the request provably never reached a billable provider. `reservationState(scope, requestId)` exposes state for tests.

Validated by deterministic offline tests:

- Atomic-in-process concurrent holds never over-commit the allowance; duplicate `(scope, requestId)` holds rejected.
- Guest hold failure releases the global hold; global failure returns `FREE_LANE_UNAVAILABLE` with no hold and no paid substitution.
- Reported usage settles actual tokens; missing/null usage settles a conservative positive token estimate.
- Empty completion settles the full reservation; partial output before failure settles conservatively and marks `INCOMPLETE`.
- Metered failure/cancellation with no output marks `unknown` (kept counted); cancellation sets turn `cancelled`; unmetered simulator failure releases.
- Duplicate request to the same conversation rejected (`REQUEST_CONFLICT`).
- Restart-loss contract explicitly tested/documented: in-memory unknown holds and allowances disappear on restart; hosted mode refused. Durable recovery is Phase 5C.2/ADR-016 work.

Limitations: tokens only (no currency ledger or provider price table), no external reconciliation, no shared cross-process limits, no per-guest daily request cap yet. These are recorded as Phase 5C.2 work in the readiness spec.

## 7. Fallback accounting validation

- **Reservation:** cumulative sum of all eligible candidate `maxTokens` estimates (`FallbackChatGateway.maxTokens`); tested with 120 + 450 → 570.
- **Settlement:** if `failedAttemptCount > 0`, full cumulative reservation is charged to spent (failed attempts may have billed input; usage unobserved). With no failed attempt, reported usage or conservative estimate is settled and the remainder released.
- **All candidates failed:** full hold marked `unknown` and kept counted; error surfaced without masking.
- **Ineligible failures** (auth, rate limit, validation, safety, spend, empty completion, abort, post-output) do not trigger fallback.
- **Concurrency:** with a shared 1,000 budget and 300+450 cumulative reservation, one of two concurrent turns is denied with `FREE_LANE_UNAVAILABLE`; the winner holds while streaming and settles reported usage (8) leaving 992 — budget not over-committed.
- **Residual ambiguity:** conservative settlement can over-charge a student's allowance if a failed attempt was actually unbilled. Because failed-attempt usage is not persisted/reconciled, the recommendation is to keep automatic fallback **disabled** for the first live pilot. Free→paid fallback stays prohibited.

## 8. Security and privacy findings

Verified in code/tests:

- AES-256-GCM credential envelopes with random IV and AAD binding owner hash, connection id and credential id; `TALIB_CREDENTIAL_KEY` (base64 32 bytes) required for production writes; malformed key and missing production key fail closed; masked hints only in responses; no secrets/prompt/response bodies logged.
- Owner isolation enforced server-side via signed guest cookie hash; foreign/missing resources return 404; read-only catalogue uses `peekGuest` without minting; writes mint lazily; same-origin check on writes, JSON-only bodies, 16 KiB body cap, strict schemas, per-guest write rate limit, `Cache-Control: no-store`, `nosniff`.
- Browser sends only opaque `pm-…` or static model ids; server resolves owner-bound models and rejects unknown/foreign/upstream strings.
- Endpoint SSRF validation rejects non-HTTP(S), credentials/query/fragment, private/link-local/CGNAT/metadata/internal hosts; loopback/HTTP only in non-production with `TALIB_ALLOW_LOCAL_ENDPOINTS=yes`; injected DNS checks; `revalidateEndpointForDispatch` requires a resolver; `redirect: "error"`, `cache: "no-store"`; timeout plus client abort signal on fetch.

Findings/limitations (detailed in readiness spec §5.2):

1. `revalidateEndpointForDispatch` is **not wired to a live request path**; no DNS pinning/connection-destination enforcement yet. Custom endpoints remain disabled in production. Unit tests are not a penetration test.
2. No durable credentials/accounting; hosted deployment refused. Multi-instance/serverless unsafe.
3. Guest cookie is pseudonymous, not an account; no login/recovery.
4. Live prompts leave the server to the chosen provider; disclosure/consent, provider region and retention must be shown; no raw content logging.
5. No currency ledger or provider price conversion; server-funded spend must remain `$0`.
6. Rate limiter is process-local and resets on restart.
7. Key rotation/backup/deletion runbook not implemented.
8. No formal WCAG audit, privacy review or penetration test performed.

## 9. Provider catalog changes

- Registry entries unchanged: 20 entries, version `2026-12-16.1`, 7 `available`, 9 `experimental`, 4 `planned`, 0 `unavailable`. No model id, price, quota or compatibility was invented.
- Added separate connection-lifecycle vocabulary; full 20-entry mapping recorded in `docs/specs/LIVE_PROVIDER_READINESS.md` §2 and `docs/research/PROVIDER_CATALOG.md` §7 distinguishing catalog-listed, mock-compatible, configured, mock-verified, live-verified (unreachable), connection-error, disconnected, planned and unavailable.
- Re-checked official provider documentation on 17 December 2026 (documentation reads only): Groq rate limits/models/your-data, OpenRouter limits, Cloudflare Workers AI pricing, Mistral usage limits, Gemini pricing/terms. Notes added to `PROVIDER_CATALOG.md`.
- Groq mock fixtures (`llama-3.3-70b-versatile`, `llama-3.1-8b-instant`) are stale test fixtures, not live evidence; Groq's official page lists `openai/gpt-oss-120b`/`openai/gpt-oss-20b` as production models with published prices and classifies `llama-3.3-70b-versatile` as enterprise/contact-sales.
- No OAuth, native Azure/Bedrock adapter, custom live endpoint or provider spend added.

## 10. First live-provider recommendation

Recorded in `docs/research/FIRST_LIVE_PROVIDER_SELECTION.md` (awaiting founder decision D-11):

- **Recommended first provider:** Groq, student BYOK on the Free plan, primary model candidate `openai/gpt-oss-120b`, alternate `openai/gpt-oss-20b` (to be re-confirmed against official docs and classified `free` on activation day). Automatic fallback **disabled**, custom/local endpoints **disabled** in production, no server-funded spend. Groq documents free-tier limits (10 RPM / 100 RPD / 8K TPM / 200K TPD at the time of review), US GCP processing, no data retention by default with up to 30-day reliability logs and ZDR availability; OpenAI-compatible streaming API; broad student accessibility including Morocco via public internet. Caveats: rate limits change, model availability/catalogue changes, does not claim data residency or zero-cost guarantee.
- **Next candidate:** OpenRouter (aggregated free models) after separate review/approval.
- **Cloudflare Workers AI:** considered only for a future server-funded lane, not first BYOK pilot.
- **Mistral:** free API usage not available (HTTP 402 per official docs at review).
- **Gemini:** free tier terms state content may be used to improve products and 18+ requirement — not recommended for this student pilot without further review.
- No provider was contacted to validate this recommendation; free-tier details must be re-checked on activation day.

## 11. UI improvements

`/provider` refined within the existing dark/lavender design system (no new tokens; unrelated pages untouched):

- Connected-providers region listing saved connections with provider name, label, lifecycle pill (`Configured`, `Mock-verified`, reserved `Live-verified`, `Connection error`, `No credential`), model count and `Manage` action opening the matching dialog; bilingual empty state.
- Model selection filter by provider/model name; selected default remains visible when filtered; no-match message; `aria-busy` while saving.
- Essential warnings (`Live inference: disabled`, deterministic mock verification, mock notice) stay always visible; storage, encryption key source and catalogue version moved into an accessible native `<details>` disclosure with localized summary.
- Existing search/category filters, credential management (masked hints, active selection, replace/delete, two-step delete connection), configuration dialogs, manual model entry, discovery/mock test, cost indicators (`free`/`paid`/`unknown`; unknown excluded), statuses and EN/FR copy preserved; new strings added to both dictionaries with parity tests.
- No provider logos added (avoiding unlicensed marks); provider identity remains text + official docs links.

## 12. Test results

Commands run from repository root, Node v22.23.3 / npm (lockfile unchanged):

| Command | Result |
|---|---|
| `npm ci` | Exit 0; 394 packages added, 0 vulnerabilities |
| `npm run lint` | Exit 0; no errors |
| `npm run typecheck` | Exit 0; `next typegen` + `tsc --noEmit` passed |
| `npm run test` | Exit 0; **21 files, 290 tests passed** (baseline 279; +11 Phase 5C.1 tests) — 0 failed, 0 skipped |
| `npm run build` | Exit 0; Next.js 16.4.6 production build and TypeScript passed; 13 routes generated |
| `npm run test:e2e` (first run) | Exit 0; 27 passed (production build on port 3100) |
| `npm run test:e2e` (repeat run) | Exit 0; 27 passed (nondeterminism check) |
| `npm run test:e2e` (final evidence run) | Exit 0; **27 passed (51.5s)** |
| `npm audit --audit-level=low` | Exit 0; found 0 vulnerabilities |
| `git diff --check` | Exit 0; no whitespace errors (Git emitted informational CRLF warnings) |
| `npm run eval:live` | **Not run** (intentionally; requires explicit authorization and spend cap; live inference remains disabled) |

Unit test files (290 total): `provider-adapter` 30, `provider-fallback` 17, `provider-endpoint` 16, `provider-service` 20, `turn-orchestration` 25, `stores` 19, `provider-api` 4, `provider-crypto` 10, `provider-registry` 9, `evals` 38, `learning-policy` 14, plus existing suite files. New/updated coverage includes cumulative fallback reservation/settlement, concurrent reservation denial, duplicate holds, restart-loss contract, unknown billing, metered failure/cancellation, cancellation before dispatch vs during stream, missing usage, cross-owner isolation, credential encryption/deletion, endpoint/DNS revalidation, adapter redirect/cache, lifecycle states, EN/FR parity and responsive provider UI.

## 13. Screenshots

Generated by `tests/e2e/provider.spec.ts` from the production build, full viewport (not full page), all present in `docs/reports/assets/`:

| File | Coverage |
|---|---|
| `phase-05c1-provider-en-desktop.png` | English, 1440 px |
| `phase-05c1-provider-en-tablet.png` | English, 768 px |
| `phase-05c1-provider-en-mobile.png` | English, 390 px |
| `phase-05c1-provider-fr-desktop.png` | French, 1440 px |
| `phase-05c1-provider-fr-tablet.png` | French, 768 px |
| `phase-05c1-provider-fr-mobile.png` | French, 390 px |

Inspected: screenshots show the connected mock provider, diagnostics disclosure, catalogue and filters within the dark/lavender design; no horizontal overflow at 390/768/1440 in either language; French copy wraps without clipping. Five existing `phase-05b-provider-*.png` screenshots were regenerated because the page layout gained the connected-providers section and disclosure.

## 14. Files created/modified

**Created:**

- `docs/specs/LIVE_PROVIDER_READINESS.md`
- `docs/decisions/ADR-016-DURABLE_STORAGE.md`
- `docs/decisions/FOUNDER_DECISIONS_REQUIRED.md`
- `docs/research/FIRST_LIVE_PROVIDER_SELECTION.md`
- `docs/reports/PHASE_05C1_LIVE_PROVIDER_READINESS_REPORT.md` (this report)
- `docs/reports/assets/phase-05c1-provider-{en,fr}-{desktop,tablet,mobile}.png` (6 files)

**Modified - code:**

- `lib/application/fallback-gateway.ts` - cumulative `maxTokens`, `failedAttemptCount`
- `lib/application/send-message.ts` - conservative fallback settlement
- `lib/providers/types.ts` - `ConnectionLifecycle`
- `lib/providers/store.ts` - `lifecycleOf`, `toConnectionView`
- `lib/providers/endpoint.ts` - `revalidateEndpointForDispatch`
- `lib/infrastructure/ai/provider/openai-compatible.ts` - `redirect: "error"`, `cache: "no-store"`
- `app/provider/ProviderManager.tsx`, `app/provider/ModelConfigSection.tsx`, `app/provider/ProviderDialog.tsx`, `app/globals.css` - UI
- `lib/i18n/messages/en.ts`, `lib/i18n/messages/fr.ts` - bilingual strings

**Modified - tests:**

- `tests/unit/turn-orchestration.test.ts`, `tests/unit/stores.test.ts`, `tests/unit/provider-fallback.test.ts`, `tests/unit/provider-service.test.ts`, `tests/unit/provider-endpoint.test.ts`, `tests/unit/provider-adapter.test.ts`, `tests/e2e/provider.spec.ts`

**Modified - docs:**

- `README.md`, `docs/specs/PROVIDER_MANAGEMENT.md`, `docs/research/PROVIDER_CATALOG.md`, `docs/decisions/ADR-015-PROVIDER_MANAGEMENT.md`, `docs/TECHNICAL_DESIGN.md`, `docs/PRD.md`, `docs/PROJECT_CONTEXT.md`, `docs/DESIGN_SYSTEM.md`
- `docs/reports/assets/phase-05b-provider-*.png` (5 regenerated screenshots)

No dependency, lockfile, environment example or configuration file was changed. No secret was added; the deterministic test-only key in `playwright.config.ts` is unchanged and must not be reused.

## 15. Git status

- Branch `main`, HEAD `8d4dbf0`; nothing committed, pushed, reset or rewritten.
- 32 tracked files modified, 5 new documents (including this report) and 6 new screenshots untracked; working tree intentionally contains Phase 5C.1 changes only.
- `git diff --check` passed; no generated build artifacts (`.next/`, Playwright reports are gitignored) or secrets staged/tracked.
- **Proposed logical commit sequence (not executed; requires authorization):**
  1. `fix(provider): reserve cumulative fallback estimates and settle conservatively` - `lib/application/fallback-gateway.ts`, `lib/application/send-message.ts`, `tests/unit/turn-orchestration.test.ts`, `tests/unit/stores.test.ts`, `tests/unit/provider-fallback.test.ts`
  2. `feat(provider): add connection lifecycle and endpoint dispatch revalidation` - `lib/providers/types.ts`, `lib/providers/store.ts`, `lib/providers/endpoint.ts`, `lib/infrastructure/ai/provider/openai-compatible.ts`, associated unit tests
  3. `feat(provider): improve provider manager readiness UI` - provider UI components, i18n, CSS, `tests/e2e/provider.spec.ts`, screenshots
  4. `docs: add Phase 5C.1 live-provider readiness package and founder decisions` - created/updated docs, README, PRD, technical design, design system, ADR-015

## 16. Remaining risks

- No durable storage: restart loses connections/credentials/config/allowances and unknown holds; hosted mode refused; cross-process concurrency/idempotency unproven.
- No provider attempt persistence or reconciliation; failed fallback attempts' real usage unknown; conservative settlement may over-charge allowances.
- Spending ledger is token-based, not currency-based; no price table or USD cap; server-funded spending must stay `$0`.
- Live network path not hardened/wired: connection-time DNS revalidation and destination pinning not enforced on a real request; unit tests are not a penetration test; custom endpoints disabled pending review.
- Key management lifecycle (rotation, backup/restore, deletion verification, HSM/KMS) not implemented.
- Rate limiting process-local; guest cookie is pseudonymous not an account; no age/consent mechanism (D-08).
- Live provider facts (Groq model ids, prices, free limits, data handling, availability in Morocco) change and were only documentation-checked on 17 Dec 2026; must be re-verified on activation day.
- Mock verification can never be presented as live interoperability; mock fixtures (especially Groq) are stale relative to current official docs.
- No formal WCAG 2.1 AA audit, privacy review, licence/logo approval (D-13), or live teaching-quality evaluation.
- Browser tests cover Chromium only.

## 17. Required founder decisions

Full detail and recommended defaults in `docs/decisions/FOUNDER_DECISIONS_REQUIRED.md`. All items remain **not approved**.

| Decision | Recommended default | Blocks |
|---|---|---|
| D-10 | Learning Mode default; helpful hint-first boundary with worked solution after attempt or explicit request; per-session visible mode switching; no auto-inference | Live tutor behavior and EN/FR evals |
| D-11 | Groq BYOK Free plan; `openai/gpt-oss-120b` primary, `openai/gpt-oss-20b` alternate; free class; no server-funded spend; fallback off; custom/local endpoints off in production; explicit data-sharing disclosure/consent; kill switch | Any live provider call, credential persistence, pilot allowlist |
| D-12 | Full EN/FR user-facing coverage; runtime fallback to English with CI parity checks; code/ids untranslated; no Arabic/Darija commitment | Launch localization sign-off |
| D-14 / ADR-016 | No accounts; guest/conversation TTL 24h or less; SQLite single persistent Node instance first; PostgreSQL if serverless/multi-instance; key rotation/backup/retention plan; metadata-only 30-day reservations/attempts | Durable storage, key management, pilot hosting, data handling |
| ADR-015 (amended) | Approve provider architecture with connection lifecycle, cumulative fallback reservation/conservative settlement, redirect/cache hardening and dispatch revalidation prerequisite | Phase 5C.2 provider scope |
| D-08 / D-09 / D-13 / D-15 | Still open; gate pilot consent/age (D-08), budget/timeline/success metrics (D-09), licence/logos (D-13), other reserved matters | Pilot launch and public release |

Also required: explicit written authorization to begin Phase 5C.2 (and any dependency/storage implementation).

## 18. Phase 5C.2 implementation plan

Complete plan, 10-step live journey and activation gates are in `docs/specs/LIVE_PROVIDER_READINESS.md` §8. Summary of ordered work packages (none started):

1. **Durability foundation (ADR-016):** SQLite adapter + versioned migrations for guests, conversations, provider connections/credentials/configs, ledger buckets/reservations and provider attempts; startup sweep; key-rotation/backup runbook; concurrency/idempotency/restart/owner-isolation tests; enable hosted mode only behind explicit durable adapters + valid key.
2. **Spending contract v2:** token + currency budget model (`$0` server-funded BYOK free lane), per-guest daily request cap, durable shared rate limits, provider-attempt records, explicit errors (`ACCOUNTING_UNAVAILABLE`, `BUDGET_EXHAUSTED`, `FREE_LANE_UNAVAILABLE`), reconciliation/operator sweep for `unknown`. Keep free→paid prohibition and fallback disabled.
3. **Live Groq wiring:** extend `ProviderRuntimeConfig`/allowlist/registry configuration and an owner-bound live `AuthorizedModel` path for saved BYOK Groq connections; update stale mock fixtures as test fixtures only; env/bootstrap documentation without secrets.
4. **Network hardening:** wire connection-time endpoint validation/DNS resolution and destination pinning for the allowlisted cloud path; no redirects/credential forwarding; audit timeouts/abort/error redaction; keep custom live endpoints disabled.
5. **Live verification, labels and kill switch:** authorized live connection check with synthetic prompt, bounded discovery/cost classification, `live-verified` transition only on success; operator kill switch and rollback.
6. **UI/pilot disclosure:** live consent/data-handling notice, real provider/model and live/mock labels, EN/FR error/retry/cap states, responsive screenshots and checks.
7. **Security/quality gates:** threat model update, owner/rate/body tests, dependency/licence review (D-13), accessibility review, authorized live smoke with synthetic prompts and recorded `$0` cost, EN/FR learning/execution evals, rollback verification.
8. **Pilot charter:** D-08 eligibility/consent/retention, D-09 success metrics/budget/timeline, support/incident procedure, post-pilot report.

**Final status: READY FOR REVIEW.** Work stops at the founder review gate. No live activation, durable storage implementation, dependency, deployment, commit or push has been performed. The next step is founder review and explicit decision on D-10, D-11, D-12, D-14, ADR-015 and ADR-016; only after written authorization should Phase 5C.2 begin with the durability foundation.
