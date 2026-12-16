# Phase 5B - Provider management report

| Document information | Value |
|---|---|
| Phase | 5B - multi-provider Provider Manager with deterministic mock verification |
| Status | `READY FOR REVIEW WITH LIMITATIONS` - live inference remains **disabled**; real provider calls, spending, durable credential storage and deployment are **not authorized** in this phase. |
| Date | 16 December 2026 |
| Baseline | commit `da1fab5` on `main`; Phase 2-5B changes are uncommitted in the working tree. No commit, push or deployment was made. |
| Requirement areas | FR-11 (proposed amendments), D-11 and D-14 (clarifications proposed, not decided); existing FR-02/FR-03/FR-04/FR-09 behavior preserved |
| Companion documents | [Provider management specification](../specs/PROVIDER_MANAGEMENT.md), [Provider catalogue research](../research/PROVIDER_CATALOG.md), [ADR-015](../decisions/ADR-015-PROVIDER_MANAGEMENT.md), [Technical design](../TECHNICAL_DESIGN.md), [Design system](../DESIGN_SYSTEM.md) |

> **Authorization and honesty summary.** Phase 5B authorizes provider management and mock testing only. Saving a provider connection or API key never enables live inference: `/provider` diagnostics always report `liveInference: "disabled"` and `verification: "mock"`. Every connection test, model discovery result and provider-model chat reply in this build is a deterministic in-repository fixture. No external provider was contacted, no real credential was validated, no billable request was made and no spend occurred.

---

## 1. Status and authorization

Phase 5B is implemented and validated against its authorized boundary. The deliverable is a complete provider manager at `/provider` plus server APIs, encrypted server-side credential storage (in-memory), model discovery/manual entry, default and bounded fallback configuration, `/chat` integration and documentation. Live inference remains disabled by construction through the unchanged Phase 5A gates.

Blocked pending founder authorization (not Phase 5B gaps against scope):

- **Real inference:** no provider/model, credential ownership, spend cap, data-handling acknowledgement or durable accounting has been approved; `TALIB_LEDGER=durable` is still unsatisfiable.
- **Durable credential storage:** connections, credentials and model configuration live in process memory and reset on restart. Production credential writes require `TALIB_CREDENTIAL_KEY`; durable database storage, retention and key management await D-14.
- **OAuth/subscription flows:** ChatGPT/OpenAI OAuth and GitHub Copilot remain planned and non-configurable; no official mechanism, developer registration or terms review exists.

## 2. Objective and requirement mapping

| Objective | Delivered | Evidence |
|---|---|---|
| Honest multi-provider catalogue | 20-entry registry with status, category, protocol, limitations, verification date and official sources | `lib/providers/registry.ts`, `tests/unit/provider-registry.test.ts`, `docs/research/PROVIDER_CATALOG.md` |
| BYOK connections with multiple credentials | Create/list/update/delete owner-scoped connections; multiple labelled credentials with active selection, replacement and deletion; masked hints only | `lib/providers/service.ts`, `app/api/provider/**`, `tests/unit/provider-service.test.ts`, `tests/e2e/provider.spec.ts` |
| Server-side encrypted credentials | AES-256-GCM with fresh IV and AAD binding owner/connection/credential; key from `TALIB_CREDENTIAL_KEY`, production fail-closed | `lib/providers/crypto.ts`, `tests/unit/provider-crypto.test.ts` |
| Model discovery and manual entry | Deterministic mock discovery for supported providers; manual upstream ids with multiple slashes, punctuation, cost class and optional limits; opaque server ids | `lib/providers/service.ts`, `tests/unit/provider-service.test.ts`, `tests/e2e/provider.spec.ts` |
| Default and ordered fallbacks | Owner-scoped default model, opt-in ordered fallback up to `MAX_FALLBACKS = 3`, cost-monotonic rules, no cycles/duplicates, temperature/max-output configuration | `lib/providers/fallback.ts`, `lib/application/fallback-gateway.ts`, `tests/unit/provider-fallback.test.ts` |
| Custom endpoint safety | Strict scheme/host/port validation, private/metadata rejection, DNS-rebinding address checks, no URL credentials/query/fragment, no redirects/cache, local-only non-production opt-in | `lib/providers/endpoint.ts`, `tests/unit/provider-endpoint.test.ts` |
| `/provider` UI | Search, category filters, compact cards, accessible configuration modal, credential/model/config sections, EN/FR, 390/768/1440 px | `app/provider/**`, `app/globals.css`, `tests/e2e/provider.spec.ts` |
| `/chat` integration | Provider model optgroup, saved default selection, mock/answered-by meta, history-sharing disclosure, opaque id submission | `app/chat/ConversationPanel.tsx`, `app/api/chat/route.ts`, `lib/application/send-message.ts` |
| API hardening | Same-origin, JSON media type, body cap, lazy guest minting, strict schemas, ownership 404s, no-store, rate limit, session isolation, redaction | `lib/server/provider-http.ts`, `lib/server/provider-validation.ts`, `tests/unit/provider-api.test.ts` |
| Honest OAuth/planned states | ChatGPT OAuth, GitHub Copilot, Azure OpenAI, AWS Bedrock marked planned/non-configurable; no simulated auth success | registry, UI dialog, `docs/specs/PROVIDER_MANAGEMENT.md` |
| Documentation and proposed PRD changes | Spec, research, ADR-015, report, technical design, design system, project context, README, AGENTS, unapproved PRD proposals | `docs/**`, `README.md`, `AGENTS.md` |

## 3. Scope, non-goals and preservation

In scope and delivered: provider catalogue classification, BYOK connection and credential management, encrypted credential storage, model discovery and manual models, opaque model ids, default model and fallback configuration, custom/local endpoint validation, provider API routes, `/provider` UI, `/chat` integration, deterministic mock adapters, tests and documentation.

Explicitly not implemented: real provider calls or credentials, live model validation, billing or spend, durable database/account storage, OAuth flows, native Azure/Bedrock adapters, hosted deployment, commit/push, autonomous code editing, repository/file/terminal access, code execution, tools, analytics or mastery scoring, and Phase 6 work.

Existing behavior preserved: the landing page, exercise notebook, hints/notes, EN/FR switching, simulated tutor, `/simulate …` prototype commands, free-lane denial without paid fallback, cancellation/clear behavior, the Phase 5A provider adapter gates and the Phase 4/5A browser tests. Uncommitted working-tree changes were inspected before editing; no unrelated changes were reverted.

## 4. Baseline verification

Phase 5A's final verified baseline recorded: `npm run lint` exit 0, `npm run typecheck` exit 0, `npm run test` 15 files / 206 tests passed, `npm run build` exit 0, `npm run test:e2e` 23 tests passed, `npm audit --audit-level=low` 0 vulnerabilities. Phase 5B extended that suite rather than weakening it. The actual end-of-phase validation is recorded in §17.

## 5. Provider research and classification

The registry classifies the requested providers on 2026-12-16 (`PROVIDER_CATALOGUE_VERSION = "2026-12-16.1"`): 7 `available`, 9 `experimental`, 4 `planned`, 0 `unavailable`.

- `available`: `mock` (mock-only), `openai`, `groq`, `mistral`, `openrouter`, `together`, `deepseek`.
- `experimental`: `anthropic`, `google-gemini`, `cloudflare-workers-ai`, `xai`, `cohere`, `github-models`, `ollama`, `lm-studio`, `custom-openai-compatible`.
- `planned`: `azure-openai`, `aws-bedrock`, `chatgpt-oauth`, `github-copilot`.

Classification reflects implementation state inside TaliBCode (reusable OpenAI-compatible adapter path plus mock fixtures), not live account verification. Providers with documented OpenAI-compatible compatibility layers but caveats (compatibility API, account-scoped URLs, missing discovery, partial pricing, local-only) are `experimental`. Native APIs requiring deployment-scoped URLs/`api-version` or SigV4 signing and OAuth/subscription flows have no implemented adapter and are `planned`, `protocol: "none"` or native, and non-configurable. Every entry has a verification date, non-empty limitations and official documentation URLs (except the in-repository mock). No provider was contacted and no credential validated; detailed rows are in [PROVIDER_CATALOG.md](../research/PROVIDER_CATALOG.md).

## 6. Architecture and component inventory

`lib/providers/` is a provider domain behind a single `ProviderManager` service:

| Module | Responsibility |
|---|---|
| `registry.ts` | Static provider definitions, status/category/protocol/auth/fields/limitations/sources, catalogue version |
| `types.ts` | Domain and view types; secret-free API-facing shapes |
| `endpoint.ts` | Strict endpoint normalization/validation, private/metadata host rules, DNS resolution checks, fetch options, environment policy |
| `crypto.ts` | AES-256-GCM cipher, AAD binding, masking, key resolution and fail-closed production checks |
| `store.ts` | Owner-scoped in-memory connection, credential and model-config stores |
| `mock-adapters.ts` | Deterministic connection test, model discovery and chat gateway; never opens a socket |
| `fallback.ts` | Fallback chain validation and outage eligibility |
| `service.ts` | `ProviderManager`: ownership, CRUD, actions, discovery, manual models, config/fallback validation, `AuthorizedModel` resolution and public/private catalogue views |

Supporting pieces: `lib/contracts/provider.ts` (wire contracts), `lib/server/provider-http.ts` and `lib/server/provider-validation.ts` (origin/body/no-store/rate limit/error envelopes/strict parsers), `lib/application/fallback-gateway.ts` (application-layer `ChatModelGateway` wrapper), app routes under `app/api/provider/**`, and runtime composition in `lib/infrastructure/runtime.ts`. No new runtime dependency was added; `package.json`/`package-lock.json` are unchanged. One streaming protocol and one `ChatModelGateway` port remain.

## 7. Credential encryption and storage

- Secrets are accepted only in write payloads (`POST /api/provider/connections` `credential.secret` or `add-credential` action), validated for length 8-512 after trimming; malformed/too-short returns `CREDENTIAL_INVALID`.
- Encryption uses AES-256-GCM with a fresh random 12-byte IV per secret and AAD `talib.credential.v1:<ownerHash>:<connectionId>:<credentialId>`, binding ciphertext to owner and row identity; tampering or swapping rows/owners fails decryption.
- The key is base64 of exactly 32 bytes from `TALIB_CREDENTIAL_KEY`. A malformed configured key fails closed. In production (`NODE_ENV=production`), credential writes without a configured key return `ENCRYPTION_UNAVAILABLE`; local development falls back to an ephemeral process key. The Playwright production test server injects a deterministic test-only key; it is not a production secret.
- Only ciphertext, IV, tag, key version and a masked hint (`••••` + last 4 characters) are stored or returned. Full secrets never appear in API responses, errors, DOM text, URLs, logs or localStorage; browser tests assert the full secret is absent from `body` after create/add/delete.
- Up to 10 credentials per connection: add with label, select active, replace active (deletes previous active), delete. Changing fields/credential/selecting a credential resets verification to `unverified`; renaming only the connection label does not.
- Connections, credentials and configuration are process-memory only and reset on restart. No database adapter is introduced pending D-14.

## 8. Custom endpoint validation and SSRF protection

`validateEndpoint(raw, policy)` and `endpointPolicyFromEnv` implement:

- only `http:`/`https:`; URL username/password, query strings and fragments are rejected;
- default public policy requires `https:` on default port 443 with a public hostname or public IP literal;
- private, loopback, link-local, CGNAT and cloud metadata hosts/ranges are rejected; blocked hostnames include `.local`, `.internal`, `.lan`, `.home.arpa`, `.localhost`;
- loopback access requires `allowLocal`, an explicit non-privileged port, and for plain HTTP `allowHttp`; environment policy enables these only when `NODE_ENV !== "production"` **and** `TALIB_ALLOW_LOCAL_ENDPOINTS=yes`;
- optional injected DNS resolution checks every resolved address for private/loopback results (DNS-rebinding defense);
- `ENDPOINT_FETCH_OPTIONS = { redirect: "error", cache: "no-store" }`; a future live adapter must revalidate immediately before each request and never forward credentials across redirects.

In the production browser test build, a loopback plain-HTTP custom endpoint is rejected with `ENDPOINT_INVALID` and no connection is created. Unit tests cover 15 endpoint cases.

## 9. Provider API, validation and errors

| Route | Methods | Identity | Purpose |
|---|---|---|---|
| `/api/provider/catalogue` | GET | `peekGuest` (read-only, no minting) | Public provider catalogue + caller's private connections/config/chat models + diagnostics |
| `/api/provider/connections` | GET, POST | GET `peekGuest`, POST `resolveGuest` | List connections; create connection and first credential |
| `/api/provider/connections/[id]` | PATCH, DELETE | `resolveGuest` + owner check | Update label/fields; delete connection with credential cleanup and config pruning |
| `/api/provider/connections/[id]/actions` | POST | `resolveGuest` + owner check | `test`, `discover`, `add-model`, `remove-model`, `add-credential`, `select-credential`, `delete-credential` |
| `/api/provider/config` | PATCH | `resolveGuest` + owner check | Default model, fallback enabled/list, temperature, max output tokens |

Write pipeline: same-origin (`ORIGIN_REJECTED`, 403) → JSON media type (`UNSUPPORTED_MEDIA_TYPE`, 415) → body ≤ 16 KiB (`PAYLOAD_TOO_LARGE`, 413) → JSON object (`INVALID_REQUEST`, 400) → lazy guest minting/resolution → provider write rate limit (60 mutations per guest per 10-minute window, `RATE_LIMITED`, 429 with `Retry-After`) → strict action/body parser rejecting unknown keys and malformed values → ownership check inside `ProviderManager` (missing or another owner's resource returns 404, never leaks existence). Responses use `Cache-Control: no-store` and `X-Content-Type-Options: nosniff`. Error envelopes are `{ error: { code, retryAfterSeconds? } }` without secrets or upstream bodies.

Stable codes added/used: `PROVIDER_NOT_FOUND`, `CONNECTION_NOT_FOUND`, `CREDENTIAL_NOT_FOUND`, `MODEL_NOT_FOUND`, `MODEL_DUPLICATE`, `PROVIDER_CONFIG_LOCKED`, `PROVIDER_NOT_SUPPORTED`, `ENDPOINT_INVALID`, `CREDENTIAL_INVALID`, `FALLBACK_INVALID`, `LIMIT_EXCEEDED`, `STORAGE_UNAVAILABLE`, `ENCRYPTION_UNAVAILABLE`, `PROVIDER_TEST_FAILED`. Limits: 20 connections/owner, 10 credentials/connection, labels 80/60 chars, secret 8-512 chars, model reference 180 chars, display name 120 chars, temperature 0-2, max output tokens 64-8192, context window ≤ 10,000,000. Provider failure classification refines `PROVIDER_UNAVAILABLE` internally via `providerFailureKind` without changing the public error code.

## 10. Model discovery, manual models and opaque ids

- A new connection starts `unverified`; a successful mock connection test marks it `mock-verified`; fields/credential changes reset it to `unverified`. Only `mock-verified` connections contribute models to default/fallback/chat lists.
- `discover` returns deterministic mock models for providers marked `supportsModelDiscovery`; others return `PROVIDER_NOT_SUPPORTED` and the UI tells the user to add model ids manually.
- Manual entry accepts upstream references matching the strict pattern, preserving multiple slashes, colons, `@` and `#`, up to 180 chars; display name, explicit cost class and optional positive limits; duplicates return `MODEL_DUPLICATE`.
- Discovered models are `mockVerified: true`; manual models start `mockVerified: false`. Live `verified` remains `false` in Phase 5B.
- Every model receives a server-issued opaque `pm-<16 hex>` id bound to the owner's connection. The browser sends only this opaque id (or an existing static catalogue id) to `/api/provider/config` and `/api/chat`; `beginTurn` resolves it server-side through `AuthorizedModelResolver` or rejects it (`MODEL_NOT_AVAILABLE` / fallback invalid). Upstream model ids and provider URLs are never accepted from chat/config payloads.
- Models with `unknown` cost remain visible on a connection but are excluded from chat/fallback selection.

## 11. Default model and fallback policy

Fallback is owner-scoped configuration: opt-in (`fallbackEnabled` default `false`), ordered, bounded at `MAX_FALLBACKS = 3`, no duplicates, primary cannot also be a fallback, no unknown-cost primary/fallback, and cost-monotonic: a free primary may fall back only to free models; a paid primary may fall back to paid or free. Free-to-paid escalation is rejected with `FALLBACK_INVALID` both when saving config and resolving a turn.

`FallbackChatGateway` wraps the primary and eligible fallback gateways. It triggers fallback only for a pre-output `PROVIDER_UNAVAILABLE` not classified as `auth`, `rate-limit` or `validation`. Spend/safety/empty-completion failures are terminal. It never falls back after any text chunk has been emitted and never after abort. It records per-attempt `{modelId, outcome, errorCode?, durationMs}` and the reservation covers the maximum estimated request across candidates; the existing reservation lifecycle (hold/dispatch/settle/unknown/release) is preserved. The gateway exposes `answeredModelId`; when a fallback answers, `send-message.ts` emits an updated `meta` event with `answeredByModelId`, the answering model label and honest mock/simulated flags. Tests cover all these rules in 16 fallback/authorization cases.

## 12. Provider manager UI, localization and accessibility

`app/provider/page.tsx` is a server shell that reads the locale cookie inside a `Suspense` boundary and renders the client `ProviderManager`, `ProviderDialog` and `ModelConfigSection`.

- Diagnostics panel: storage (`in-memory only`), credential encryption source (env/ephemeral), `Live inference: disabled`, `Verification: deterministic mock only`, mock notice.
- Search + category filters (`All`, `Cloud`, `OAuth / subscription`, `Local`, `Custom`) and compact cards with status pill, category/mock-only/saved tags, limitations, docs links and Configure or "Not configurable yet" action.
- Accessible native `<dialog>` modal (`showModal`): labelled heading, Close, limitation badges, mock/encryption/SSO notices, official links, existing connections, rename/update fields, mock test, mock discovery, credentials disclosure with masked hints/active tag/actions, models list with cost/source/mock-verified tags and human reference, manual model disclosure, remove model and two-step connection delete.
- Model configuration: default model select, fallback opt-in, ordered fallback list with move up/down/remove, bounded add select with client+server cost rules, temperature/max outputs, save status/error and history-sharing disclosure.
- Bilingual EN/FR via typed i18n messages with parity tests; language selector updates `document.documentElement.lang` and locale cookie. Provider modal copy and diagnostics are localized, including French error/notice strings.
- Accessibility: semantic headings/regions, native labelled controls, `role="alert"` errors, `role="status"` saves, text labels alongside colour, visible global focus ring, keyboard-operable dialog/actions, no page-level horizontal overflow at 1440, 768 and 390 px (EN) and 1440 px (FR). No formal WCAG audit was performed.
- Playwright captures required screenshots in `docs/reports/assets/phase-05b-*`.

## 13. Chat integration and history disclosure

`/chat` fetches `/api/provider/catalogue` alongside the conversation route. Available mock-verified provider models are rendered in an optgroup labelled "Your provider models (mock-tested)" (localized), with the saved default model selected when present. Switching the model applies to future turns only; the UI displays the disclosure that earlier messages in the conversation can be included in requests sent to the new provider. ConversationPanel sends the opaque id (`pm-…`) or existing static model id.

Assistant metadata shows the honest badge/note (`Mock provider` / "Mock provider response — no network request was made and no real model was called."), lane, provider/model label and the answering model when fallback occurs. The Learning Engine stays provider-independent: prompts are still built by `lib/learning/` and only the provider gateway receives the prompt plan and configured limits. `/api/chat` forwards updated `meta` events as `data-meta`; no arbitrary provider or upstream model strings are accepted.

## 14. OAuth, subscription and planned providers

- `chatgpt-oauth` and `github-copilot` are `planned`, category `oauth`, protocol `none`, non-configurable. No OAuth button is rendered as a working action, no callback/token exchange is simulated and no ChatGPT/Copilot cookie or internal endpoint is reused.
- The UI explains that OAuth sign-in is not implemented and shows no simulated success state.
- Any future OAuth implementation must use an official developer mechanism with PKCE, state and callback validation, secure server-side token storage and terms review, subject to founder approval.
- `azure-openai` and `aws-bedrock` are `planned` native providers with registry metadata only; no adapter is fabricated.
- Unavailable status is reserved and currently unused.

## 15. Security, privacy, cost and honesty

- **Secrets:** server-side only, AES-256-GCM with AAD, masked hints only, production write fail-closed without key, no localStorage/URLs/logs/API responses/responses in errors. E2E asserts secrets absent from rendered body.
- **Authorization:** owner hash from signed guest cookie scopes all connections, credentials, models and config; cross-owner ids return 404. Read-only routes never mint guest identity, avoiding cookie rotation races.
- **Injection/SSRF:** strict schemas reject unknown keys; custom endpoints pass SSRF/DNS validation; redirects disabled; local endpoints rejected in production; no live request is made in 5B.
- **Cost:** no real provider call, no spend, no billing change. Fallback cannot escalate free→paid or unknown cost. Default/fallback can only use mock-verified free/paid models; configuration is mocked so no live model can be reached through saved connections. Phase 5A activation gates unchanged.
- **Honesty:** all tests/discovery/replies are mock-labelled; diagnostics never claim live verification. No fabricated provider compatibility, pricing or OAuth success.
- **Privacy:** no prompt/completion/code logging added; provider API returns secret-free views; telemetry unchanged content-free fields. Data-handling disclosures remain pending D-11.

## 16. Defects found and fixed

1. **Production prerender failure on `/provider`:** the server page called `cookies()` outside `<Suspense>`, causing `next build`/Playwright webServer to report an uncached-data prerender error and block the route. Fixed by wrapping the locale-reading workspace in `<Suspense>` with a fallback; `npm run build` then prerendered `/provider` as partial prerender and all provider e2e tests ran against the production build.
2. **Flaky stop-stream browser test exposed:** the existing Phase 4 test clicked Stop as soon as the client-side Stop button appeared, which could abort the fetch before the request reached the server under parallel load (observed once in a full 4-worker e2e run: transcript missing `/simulate slow` after reload). Strengthened the test to wait for server-streamed assistant prose before clicking Stop, so it reliably exercises stopped-server-turn behavior; targeted rerun and final full rerun passed. No app assertion was weakened.
3. **Provider validation hardening:** request parsers reject unknown top-level/credential keys (`assertAllowedKeys`) and malformed field values; covered by API tests.
4. **Test selector corrections during new e2e authoring:** optgroup label and mock-note em dash selectors were aligned with actual rendered copy; no product behavior changed.
5. **Fallback label honesty:** when a mock fallback answers, the updated meta explicitly re-sets `mock` and `simulated` flags for the answering model rather than inheriting primary-only flags.

## 17. Validation evidence and files changed

All commands were run from the repository root with the project's pinned Node/npm and lockfile. Final results:

| Command | Result | Evidence |
|---|---|---|
| `npm run lint` | exit 0 | ESLint, no findings |
| `npm run typecheck` | exit 0 | `next typegen` succeeded; `tsc --noEmit --incremental false` clean |
| `npm run test` | exit 0 | **21 files, 279 tests passed**, 0 failed, 0 skipped |
| `npm run build` | exit 0 | Production build completed; `/provider` partial prerender, provider API routes dynamic |
| `npm run test:e2e` | exit 0 | **26 tests passed**, 0 failed, 0 skipped, Chromium production build on port 3100 (3 new provider tests + 23 existing; see final rerun note) |
| `npm audit --audit-level=low` | exit 0 | `found 0 vulnerabilities` |
| `npm run eval:live` | **not run** | Requires explicit authorization, live credentials, spend cap and durable ledger; still blocked |

Unit distribution: provider-adapter 29, provider-service 19, provider-fallback 16, provider-endpoint 15, provider-crypto 10, provider-api 4, provider-registry 9 (plus existing suites: guardrails 18, learning-policy 14, turn-orchestration 21, evals 38, stores 16, simulation 13, validate-chat-request 12, i18n 10, ui-stream 7, guest-cookie 6, exercises 8, message-body 5, conversation-queries 4, errors 5).

Provider browser coverage: connect/test/discover/manual-model with multi-slash reference and free cost, config default + free fallback, `/chat` mock answer and meta, fallback answering model disclosure; multiple credentials masked/active selection/replacement/deletion, local/plain-HTTP endpoint rejection in production; catalogue diagnostics/search/category filter, planned OAuth entries non-configurable, 1440/768/390 overflow checks, EN/FR screenshots. Screenshots saved:

- `docs/reports/assets/phase-05b-provider-en-desktop.png`
- `docs/reports/assets/phase-05b-provider-en-tablet.png`
- `docs/reports/assets/phase-05b-provider-en-mobile.png`
- `docs/reports/assets/phase-05b-provider-fr-desktop.png`
- `docs/reports/assets/phase-05b-provider-dialog-en-desktop.png`
- `docs/reports/assets/phase-05b-chat-provider-en-desktop.png`

**Files changed (working tree, uncommitted):**

- New provider domain/contracts/server/client: `lib/providers/*` (9 files), `lib/application/fallback-gateway.ts`, `lib/contracts/provider.ts`, `lib/server/provider-http.ts`, `lib/server/provider-validation.ts`, `lib/client/provider-api.ts`.
- New API routes: `app/api/provider/catalogue/route.ts`, `app/api/provider/connections/route.ts`, `app/api/provider/connections/[id]/route.ts`, `app/api/provider/connections/[id]/actions/route.ts`, `app/api/provider/config/route.ts`.
- New UI: `app/provider/page.tsx`, `app/provider/ProviderManager.tsx`, `app/provider/ProviderDialog.tsx`, `app/provider/ModelConfigSection.tsx`.
- Modified application: `app/api/chat/route.ts`, `app/chat/ConversationPanel.tsx`, `app/globals.css`, `components/Header.tsx`, `lib/application/ports.ts`, `lib/application/send-message.ts`, `lib/config/limits.ts`, `lib/contracts/chat.ts`, `lib/domain/errors.ts`, `lib/i18n/messages/en.ts`, `lib/i18n/messages/fr.ts`, `lib/infrastructure/ai/provider/openai-compatible.ts`, `lib/infrastructure/runtime.ts`, `playwright.config.ts`.
- Tests: new `tests/e2e/provider.spec.ts`, `tests/unit/provider-{registry,endpoint,crypto,service,fallback,api}.test.ts`, `tests/unit/helpers/provider.ts`; modified `tests/e2e/chat.spec.ts`.
- Documentation: new `docs/specs/PROVIDER_MANAGEMENT.md`, `docs/research/PROVIDER_CATALOG.md`, `docs/decisions/ADR-015-PROVIDER_MANAGEMENT.md`, `docs/reports/PHASE_05B_PROVIDER_MANAGEMENT_REPORT.md`; modified `docs/TECHNICAL_DESIGN.md`, `docs/DESIGN_SYSTEM.md`, `docs/PROJECT_CONTEXT.md`, `docs/PRD.md` (unapproved §14 proposals only), `README.md`, `AGENTS.md`; new screenshots under `docs/reports/assets/`.

No changes to `package.json`, `package-lock.json`, CI configuration or `.env` files. No secrets were committed; the Playwright test key is a deterministic fixture generated inside `playwright.config.ts`.

First full e2e run during this phase: 25 passed, 1 failed (`tests/e2e/chat.spec.ts:67` stop race described in §16); the fixed test was rerun alone (1 passed) and then the full suite was rerun for the final result above (26 passed, 0 failed). After the last test-file edit, `npm run lint`, `npm run typecheck` and `npm run test` were rerun: exit 0, 21 files / 279 tests passed. Vitest printed a worker-isolation performance tip, not a failure; no test was skipped or weakened.

## 18. Risks, limitations, founder decisions and next step

**Blocking decisions (founder-reserved, not decided by this phase):**

1. **D-11 provider/funding and credentials:** approve provider/model allowlist, credential ownership (per-student BYOK vs server-funded), free/paid capacity, monthly/global/per-guest caps, data-handling/retention terms and whether local endpoints remain development-only. Live inference stays disabled until then.
2. **D-14 durable storage/key management:** approve durable credential/config storage mechanism, `TALIB_CREDENTIAL_KEY` provisioning/rotation/backup, access control, retention/deletion before any hosted pilot. Until then provider state resets on restart and production credential writes require a configured key.
3. **OAuth:** no official registration/terms mechanism approved for ChatGPT/OpenAI or GitHub Copilot; remain planned/non-configurable.
4. **Real verification:** before enabling live calls, re-check every provider's official docs/model ids/prices/free-tier limits, run authorized synthetic live compatibility checks and satisfy all Phase 5A gates including durable ledger and spend cap.

**Known limitations and risks:**

- Mock verification is not live provider evidence; no real provider compatibility, model quality, pricing, free-tier limit or data-handling claim has been verified.
- In-memory stores are single-process and reset on restart; concurrent/multi-instance hosting is not supported.
- No formal WCAG audit, screen-reader session, contrast measurement or penetration test was performed; French content length on `/provider` was visually/overflow checked only at 1440 px desktop.
- Native Azure OpenAI/AWS Bedrock adapters and OAuth flows are deliberately absent.
- Model discovery for several experimental providers is intentionally manual; arbitrary user-supplied manual ids/cost classes rely on the student and remain mock-only until live validation.
- The registry's model fixtures/prices/docs must be re-verified before activation because provider APIs and free tiers change.
- Live evaluation (`npm run eval:live`) was not run; it remains blocked on credentials, spend and the durable ledger.
- No Phase 6 work was started.

**Recommendation:** review this report, spec, provider catalogue and ADR-015, decide D-11 and D-14 (or authorize a bounded pilot with explicit provider, credential ownership, spend cap, data handling and durable ledger/storage), and keep real inference disabled until those approvals exist.

**Next step:** founder review at the Phase 5B gate. Do not enable live inference, persistent credential storage, OAuth flows or Phase 6 work without explicit approval.
