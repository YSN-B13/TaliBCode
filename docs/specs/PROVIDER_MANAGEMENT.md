# TaliBCode - Provider Management Specification (Phase 5B, updated in Phase 5C.1)

| Document information | Value |
|---|---|
| Version | 0.2 - Phase 5B spec updated with Phase 5C.1 readiness changes, proposed for founder review |
| Status | Implemented local prototype with deterministic **mock** verification. Live inference, durable credential storage, live custom endpoints and real provider calls remain disabled and unauthorized. |
| Date | 16 December 2026 (Phase 5B); updated 17 December 2026 (Phase 5C.1) |
| Scope | Multi-provider catalogue, BYOK connections, encrypted server-side credentials, model discovery and manual entry, default/fallback configuration, cumulative fallback accounting, connection lifecycle, `/provider` UI and `/chat` integration |
| Companion documents | [Provider catalogue research](../research/PROVIDER_CATALOG.md), [ADR-015](../decisions/ADR-015-PROVIDER_MANAGEMENT.md), [Live provider readiness spec](./LIVE_PROVIDER_READINESS.md), [ADR-016 durable storage](../decisions/ADR-016_DURABLE_STORAGE.md), [Founder decisions](../decisions/FOUNDER_DECISIONS_REQUIRED.md), [First live provider selection](../research/FIRST_LIVE_PROVIDER_SELECTION.md), [Phase 5B report](../reports/PHASE_05B_PROVIDER_MANAGEMENT_REPORT.md), [Phase 5C.1 report](../reports/PHASE_05C1_LIVE_PROVIDER_READINESS_REPORT.md), [Technical design](../TECHNICAL_DESIGN.md), [Design system](../DESIGN_SYSTEM.md) |
| Requirement areas | FR-11, proposed amendments to FR-11/D-11/D-14; existing FR-02/FR-03/FR-04/FR-09 behavior preserved |

> **Authority and honesty.** This document describes what the Phase 5B/5C.1 prototype actually implements. Saving a connection, testing it, discovering models and selecting a default model never enables live inference. Every connection test, model discovery result and provider-model chat reply in this build is deterministic and in-repository. No provider credentials were exercised, no network request was sent to a provider and no spend was incurred. D-11 and D-14 remain open founder decisions. Section 14 records the Phase 5C.1 changes; Sections 1-13 retain the Phase 5B contracts updated where behavior changed.

---

## 1. User outcome

A student can open `/provider` from the header navigation or from `/chat`, then:

- search and filter the public provider catalogue;
- see each provider's implementation status (`Available`, `Experimental`, `Planned` or `Unavailable`), category, limitations and official documentation link;
- create an owner-scoped connection with a label, provider-specific fields and an API key where required;
- keep multiple labelled credentials per connection, choose the active credential, replace the active credential or delete one, without ever seeing a full secret again;
- run a **mock** connection test and **mock** model discovery, or add an exact upstream model id manually (including ids containing multiple slashes);
- choose a default chat model from mock-verified connections, opt into an ordered fallback chain of at most three models, and set temperature and max output tokens;
- use an opaque provider model id in `/chat` and see an honest mock/simulated reply label plus a history-sharing disclosure when switching models.

The prototype does not authenticate accounts, persist secrets across restarts, contact real providers or accept arbitrary upstream model strings from the browser.

## 2. Routes and surfaces

| Route | Method | Purpose | Identity |
|---|---|---|---|
| `/provider` | GET | Server shell with client provider manager; reads locale cookie inside `Suspense` | Locale only; no guest minting |
| `/api/provider/catalogue` | GET | Public provider list + caller's private connections/config/chat models + diagnostics | `peekGuest` (optional) |
| `/api/provider/connections` | GET | Caller's connections and rope configuration | `peekGuest` (optional) |
| `/api/provider/connections` | POST | Create a connection and first credential | `resolveGuest` (mints on first write) |
| `/api/provider/connections/[id]` | PATCH | Update connection label or provider fields | `resolveGuest`, owner check |
| `/api/provider/connections/[id]` | DELETE | Delete connection, credentials and config references | `resolveGuest`, owner check |
| `/api/provider/connections/[id]/actions` | POST | `test`, `discover`, `add-model`, `remove-model`, `add-credential`, `select-credential`, `delete-credential` | `resolveGuest`, owner check |
| `/api/provider/config` | PATCH | Update default model, fallback chain, temperature, max output tokens | `resolveGuest`, owner check |

All API responses are JSON with `Cache-Control: no-store` and `X-Content-Type-Options: nosniff`, except provider errors which keep the stable error envelope. Read-only catalogue routes never mint a guest identity, so opening `/provider` or `/chat` cannot race the first write and rotate the cookie.

## 3. Provider catalogue and status classification

The static registry (`lib/providers/registry.ts`, `PROVIDER_CATALOGUE_VERSION = "2026-12-16.1"`) contains 20 entries:

| Status | Count | Meaning in this repository |
|---|---|---|
| `available` | 7 | An OpenAI-compatible adapter path exists and is mock-tested locally. It does **not** claim a live provider account was exercised. |
| `experimental` | 9 | OpenAI-compatible compatibility layer, local endpoint or custom endpoint with documented limitations; mock-tested only. |
| `planned` | 4 | Native cloud APIs or OAuth/subscription flows without an implemented adapter. Not configurable. |
| `unavailable` | 0 | Reserved status; currently no catalogue entry is classified unavailable. |

Every entry carries a category (`cloud`, `oauth`, `local`, `custom`), protocol (`openai-compatible`, `native`, `none`), auth methods, field constraints, whether discovery/streaming/usage are supported, pricing class, a verification date (`2026-12-16`), limitations and official source URLs where applicable. `planned` and non-configurable providers expose a disabled action labelled "Not configurable yet" and cannot be created or patched.

**Connection lifecycle (added in Phase 5C.1).** Catalogue status is separate from a saved connection's lifecycle: `configured` (credential present, not mock-tested or verification reset), `mock-verified` (deterministic mock connection test passed), `live-verified` (reserved for a future authorized live check; unreachable in this build), `connection-error` (last test failed: `invalid`, `rate-limited` or `unavailable`) and `disconnected` (no credential envelope). Views exposed by `toConnectionView` include `lifecycle` alongside the legacy `status`. See [LIVE_PROVIDER_READINESS.md](./LIVE_PROVIDER_READINESS.md) §2 for the full classification of all 20 entries.

OAuth/subscription providers (`chatgpt-oauth`, `github-copilot`) are explicitly `planned` with `protocol: "none"`. No OAuth flow is simulated, no cookie or internal endpoint is reused, and no success state is fabricated. A future implementation requires official developer registration, terms review, PKCE/state/callback validation and an approved token flow.

## 4. Domain model and storage

`lib/providers/` contains the provider domain:

| Module | Responsibility |
|---|---|
| `registry.ts` | Static public provider definitions and status classification |
| `types.ts` | Domain types; no secret crosses the API boundary |
| `endpoint.ts` | Strict custom endpoint validation, SSRF/private-network checks and injected DNS resolution |
| `crypto.ts` | AES-256-GCM credential cipher, AAD binding, masking and key resolution |
| `store.ts` | Owner-scoped in-memory stores for connections, credentials and model config |
| `mock-adapters.ts` | Deterministic connection test, discovery and chat gateway; never opens a socket |
| `fallback.ts` | Fallback chain validation and eligibility policy |
| `service.ts` | `ProviderManager`: ownership checks, CRUD, discovery, configuration, authorized model resolution |

Stored state is per owner hash (SHA-256 of the signed guest cookie id):

- `StoredProviderConnection`: id (`pc-…`), owner hash, provider id, label, provider fields, credential summaries, optional active credential id, models, status, timestamps and optional last error code.
- `StoredCredential`: id (`cred-…`), owner hash, connection id, label, masked hint, encrypted `{ciphertext, iv, tag, keyVersion}`, createdAt.
- `ModelDescriptor`: server-issued opaque id (`pm-<16 hex>`), connection/provider ids, exact upstream id, display name, human reference (`<providerId>/<upstreamId>`), cost class (`free|paid|unknown`), source (`discovered|manual`), `verified` (always `false` in 5B), `mockVerified`, optional context/output limits.
- `ModelConfiguration`: owner hash, optional default model id, fallback model ids, fallback enabled flag, temperature, max output tokens, updatedAt.

The Phase 5B stores are process-memory only and reset on restart. They are intentionally interfaces (`ConnectionStore`, `CredentialVault`, `ModelConfigStore`) so a durable adapter can be added later, but no database adapter is introduced until D-14 approves the storage mechanism, retention and key management.

## 5. Credential management and encryption

- Secrets are accepted only in write requests (`POST /api/provider/connections` with `credential.secret`, or `add-credential` action). Secrets must be 8-512 characters after trimming; malformed or too-short secrets return `CREDENTIAL_INVALID`.
- Credentials are encrypted with AES-256-GCM using a fresh random 12-byte IV per encryption and additional authenticated data `talib.credential.v1:<ownerHash>:<connectionId>:<credentialId>`. The AAD binds ciphertext to its owner, connection and credential, so swapping stored rows or owners fails decryption.
- The key is read from `TALIB_CREDENTIAL_KEY` (base64, exactly 32 bytes). A configured but malformed key fails closed with `ENCRYPTION_UNAVAILABLE`. Without a key, local development uses an ephemeral process key; in production (`NODE_ENV=production`) `requireConfiguredKey` rejects credential writes with `ENCRYPTION_UNAVAILABLE`.
- Only the ciphertext, IV, tag, key version and a masked hint (`••••<last 4 chars>`) are stored or returned. Full secrets are never placed in responses, error envelopes, DOM text, URLs, logs or localStorage.
- A connection supports up to 10 credentials. A user can add multiple labelled credentials, select an active one, replace the active credential (`replaceActive: true` deletes the previous active credential) or delete one. Selecting a new credential, adding a credential or changing fields resets verification to `unverified`; renaming only a connection label does not.
- Deleting a connection deletes all credentials for that connection and prunes the default/fallback model references from the owner's configuration.

## 6. Custom endpoints and local-only access

`validateEndpoint(raw, policy)` rejects anything that could turn the server into an SSRF proxy:

- only `http:` or `https:`; URL credentials, query strings and fragments are rejected;
- default policy accepts only public HTTPS on port 443 with a fully qualified hostname (or public IP literal);
- private, loopback, link-local, CGNAT and metadata hosts are rejected; blocked suffixes include `.local`, `.internal`, `.lan`, `.home.arpa`, `.localhost`;
- loopback endpoints require an explicit non-privileged port, `allowLocal`, and for plain HTTP `allowHttp`; `endpointPolicyFromEnv` enables them only when `NODE_ENV !== "production"` **and** `TALIB_ALLOW_LOCAL_ENDPOINTS=yes`;
- an optional injected DNS resolver checks every resolved address for private/loopback results to defend against DNS rebinding;
- `ENDPOINT_FETCH_OPTIONS` sets `redirect: "error"` and `cache: "no-store"`; the OpenAI-compatible adapter now explicitly sends `redirect: "error"` and `cache: "no-store"`, so it cannot replay credentials to a redirect destination.
- `revalidateEndpointForDispatch(raw, policy)` (Phase 5C.1) re-runs validation immediately before dispatch and **requires** a DNS resolver in the policy; without one it fails closed with `ENDPOINT_INVALID`. It is unit-tested for DNS rebinding/public-address reset but is **not wired to any live network path**; live custom endpoints remain disabled pending network-security review and connection-time destination enforcement.

In the production build used by the browser tests, local and plain-HTTP custom endpoints are rejected with `ENDPOINT_INVALID`. Fixed cloud providers keep their resolution date and model references; a live call still requires the Phase 5A activation gates.

## 7. Model discovery, manual entry and opaque ids

- A connection starts `unverified` and offers no chat models until a mock connection test succeeds (`mock-verified`).
- `discover` returns deterministic mock model lists for providers marked `supportsModelDiscovery`; providers without discovery support return `PROVIDER_NOT_SUPPORTED` and guide the user to add model ids manually.
- Manual models accept exact upstream references matching `^[A-Za-z0-9][A-Za-z0-9._:/@#-]*$` with no `..`, max 180 characters, display name up to 120 characters, explicit cost class and optional positive context/output limits. Multiple slashes, colons, `@` and `#` are preserved; duplicates upstream/reference ids are rejected with `MODEL_DUPLICATE`.
- Discovered models come from the mock adapter and are marked `mockVerified: true`; manual models start `mockVerified: false`. In both cases live `verified` remains `false`.
- The server issues an opaque `pm-<16 hex>` id for every model. The browser sends only that id to `/api/provider/config` and `/api/chat`. `beginTurn` resolves it through `AuthorizedModelResolver`; unknown upstream strings and ids from unverified connections are rejected with `MODEL_NOT_AVAILABLE` / fallback-invalid as appropriate.
- Chat and fallback selection only expose models from `mock-verified` connections with cost class `free` or `paid`; `unknown` cost models remain visible on the connection but are not selectable for chat or fallback.

## 8. Default model, fallback policy and chat integration

Default model and fallback chain are owner-scoped configuration. Fallback policy (`lib/providers/fallback.ts`, `lib/application/fallback-gateway.ts`):

- opt-in (`fallbackEnabled` defaults to `false`);
- ordered and bounded: at most `MAX_FALLBACKS = 3`;
- no duplicates, primary cannot also be a fallback, no unknown-cost primary or fallback;
- cost-monotonic: a free primary may fall back only to free models; a paid primary may fall back to paid or free; free-to-paid escalation is rejected with `FALLBACK_INVALID` both when saving config and when resolving a turn;
- fallback triggers only for a pre-output `PROVIDER_UNAVAILABLE` that is not classified as auth, rate-limit or validation failure (spend/safety/empty completion are terminal);
- no fallback after any text chunk has been emitted, no fallback when the request is aborted;
- each attempt records `{modelId, outcome, errorCode?, durationMs}`; the gateway keeps per-attempt accounting;
- **cumulative worst-case reservation (Phase 5C.1):** `FallbackChatGateway.maxTokens` sums every eligible candidate's `maxTokens` estimate instead of taking the maximum, because multiple failed attempts may each be billable. The turn reserves that sum before dispatch;
- **conservative fallback settlement (Phase 5C.1):** `FallbackChatGateway.failedAttemptCount` counts failed attempts. When it is greater than zero, `send-message.ts` settles the full cumulative reservation (failed attempts' real usage is unknown). Without a failed attempt, reported usage or the conservative token estimate is used and unused reservation is released;
- a metered failure/cancellation with no output marks the hold `unknown` (kept counted); an unmetered in-repo simulator failure releases it. All-candidates-failed leaves the full hold counted, never released;
- `FallbackChatGateway.answeredModelId` reports the model that actually answered. When it differs from the primary, `send-message.ts` emits an updated `data-meta` event with `answeredByModelId`, the answering model label and honest mock/simulated flags. `/api/chat` forwards it as `data-meta` and the client updates the message meta.

**Limitation:** `MemorySpendLedger` is single-process and resets on restart; failed-attempt usage is not observed or persisted. Automatic fallback is recommended to stay **disabled** for the first live pilot; free→paid fallback remains prohibited. See [LIVE_PROVIDER_READINESS.md](./LIVE_PROVIDER_READINESS.md) §3-§4.

`/chat` fetches `/api/provider/catalogue`, adds verified provider models in an optgroup labelled "Your provider models (mock-tested)", selects the saved default model if present, sends the opaque id, shows the mock badge/history disclosure and renders provider/mock/answered-by metadata. Changing the model applies to future turns only; the UI discloses that earlier messages in the current conversation may be included in requests sent to the new provider. The Learning Engine remains provider-independent: prompts are built by `lib/learning/` and the gateway only receives the policy plan.

## 9. API security, validation and errors

All write routes enforce, in order:

1. same-origin via `assertSameOrigin` (`ORIGIN_REJECTED` 403);
2. `Content-Type: application/json` (`UNSUPPORTED_MEDIA_TYPE` 415), body ≤ 16,384 bytes (`PAYLOAD_TOO_LARGE` 413), JSON object body (`INVALID_REQUEST` 400);
3. owner identity via `resolveGuest` + `requireProviderOwner` (mints guest lazily on first write) and provider write rate limit `60` mutations per guest per 10-minute window (`RATE_LIMITED` 429 + `Retry-After`);
4. strict action/body parsing with unknown keys rejected (`INVALID_REQUEST`), length bounds and type checks;
5. ownership re-check in `ProviderManager` for every connection/credential/model id (missing or another owner's resource returns 404 `CONNECTION_NOT_FOUND` / `CREDENTIAL_NOT_FOUND` / `MODEL_NOT_FOUND` / `PROVIDER_NOT_FOUND`, never leaking existence).

Stable error codes added/used: `PROVIDER_NOT_FOUND`, `CONNECTION_NOT_FOUND`, `CREDENTIAL_NOT_FOUND`, `MODEL_NOT_FOUND`, `MODEL_DUPLICATE`, `PROVIDER_CONFIG_LOCKED`, `PROVIDER_NOT_SUPPORTED`, `ENDPOINT_INVALID`, `CREDENTIAL_INVALID`, `FALLBACK_INVALID`, `LIMIT_EXCEEDED`, `ENCRYPTION_UNAVAILABLE`. Error envelopes carry `{ error: { code, retryAfterSeconds? } }` and never include secrets or provider bodies. Provider failure kinds refine `PROVIDER_UNAVAILABLE` internally without changing the public code.

Limits enforced by the manager: 20 connections per owner, 10 credentials per connection, label 80 chars, credential label 60 chars, secret 8-512 chars, model reference 180 chars, display name 120 chars, temperature 0-2, max output tokens 64-8192, context window ≤ 10,000,000 (when supplied). Diagnostics always report `storage: "memory"`, `credentialEncryption: "env"|"ephemeral"`, `liveInference: "disabled"` and `verification: "mock"`.

## 10. Provider manager UI

`app/provider/page.tsx` is a server shell reading the locale cookie inside `Suspense`; the client implementation is split across `ProviderManager.tsx`, `ProviderDialog.tsx` and `ModelConfigSection.tsx`.

- Diagnostics panel: essential warnings (live inference disabled, deterministic mock verification, mock notice) stay always visible; storage, credential encryption source and catalogue version are in an accessible expandable `<details>` disclosure ("Storage and encryption details" / "Détails du stockage et du chiffrement").
- **Connected providers section (Phase 5C.1):** lists the owner's saved connections with provider name, label, lifecycle label (`Configured`, `Mock-verified`, reserved `Live-verified`, `Connection error`, `No credential`), model count and a `Manage` button that opens the provider dialog; empty state explains how to begin.
- Search + category filters (`All`, `Cloud`, `OAuth / subscription`, `Local`, `Custom`), compact provider cards with status/category/mock-only/saved-connection tags, limitations summary, docs link and configurable/locked action.
- Native `<dialog>` configuration modal (`showModal`) with limitation badges, mock/encrypted/oauth notices, official links, existing connection list and connection form. Connection cards support rename/update fields, mock test, mock discovery, multiple credentials (masked hints, active tag, make active, replace active, delete), model list with cost/source/mock-verified tags and reference, manual model form (upstream id with slashes, display name, cost class, optional limits), remove model and two-step delete connection.
- Model configuration section: searchable model filter (matches provider or model name; the currently selected default stays visible; no-match hint; `aria-busy` during save), default model select, fallback opt-in, ordered fallback list with move up/down/remove, bounded add select (max 3, free/paid rules enforced client-side and server-side), temperature and max output inputs, save status/error, history-sharing disclosure.
- Bilingual EN/FR through typed i18n messages with parity tests; language switch updates `document.documentElement.lang` and the locale cookie. No hardcoded user-facing provider strings in components beyond required labels from the catalogue.
- Accessible labels, native controls, visible focus, `role="alert"` errors, `role="status"` saved notice, text states alongside colour. Responsive at 390, 768 and 1440 px without page-level horizontal overflow (verified by Playwright screenshots/tests).

## 11. Verification and test coverage

Deterministic tests (all offline, mocked providers, no credentials):

- `tests/unit/provider-registry.test.ts` (9): unique ids, honest statuses/dates/limitations, official sources, OAuth planned-only, mock-only network-free, custom/local endpoint fields, native planned, field constraints.
- `tests/unit/provider-endpoint.test.ts` (16): URL normalization, scheme/credentials/query/fragment rejection, public ports, private/metadata rejection, HTTP local policy, loopback explicit non-privileged port, DNS rebinding check, no redirect/cache, environment policy/classification, plus Phase 5C.1 connection-time `revalidateEndpointForDispatch` resolver requirement/rebinding tests.
- `tests/unit/provider-crypto.test.ts` (10): AES-256-GCM round-trip, fresh IV, AAD binding to owner/connection/credential, tamper rejection, key/key-version checks, masking, constant-time compare, env vs ephemeral key, malformed key fail-closed.
- `tests/unit/provider-service.test.ts` (20): unverified creation and no secret leakage, owner isolation, malformed/locked/unknown creation, production ephemeral-key refusal, mock test outcomes, multiple credentials with active selection/replacement/deletion, limits, field update verification reset, endpoints, deletion cleanup, discovery/opaque ids, slash ids/duplicates, no discovery support, unverified connections excluded, model removal/pruning, fallback validation, authorized resolution with ordered fallbacks, generation limits, public catalogue without private state, lifecycle labels.
- `tests/unit/provider-fallback.test.ts` (17): chain validation, outage-only eligibility, fallback before output + attempts + answering model, no fallback after partial output, abort stops fallback, cumulative max-token reservation across candidates, opaque id acceptance, mock answer labeling, auth failure no fallback, unknown/upstream model rejection, conservative fallback settlement.
- `tests/unit/turn-orchestration.test.ts` (25) and `tests/unit/stores.test.ts` (19): Phase 5C.1 adds cumulative fallback reservation/settlement, concurrent shared-budget denial, all-fallback failure keeping the hold, missing usage estimate, metered failure/cancellation as unknown, duplicate holds, concurrent holds, restart-loss contract and reservation state lifecycle.
- `tests/unit/provider-adapter.test.ts` (30): includes Phase 5C.1 assertion that provider requests use `redirect: "error"` and `cache: "no-store"`.
- Total: 21 files / 290 tests passed in Phase 5C.1 (see report for exact command evidence).
- `tests/unit/provider-api.test.ts` (4): catalogue read-only/no-store/no guest minting, cross-site/media-type/malformed/oversized rejection, full connection/credential/discovery/manual-model/config/fallback/ownership/redaction flow, per-guest rate limit with `Retry-After`.

Browser tests (`tests/e2e/provider.spec.ts`): connect/verify/discover/manual-model/config/fallback and `/chat` mock answers; multiple credentials masked/active/deleted and local endpoint rejection; catalogue search/category filter, diagnostics, 390/768/1440 no overflow, EN/FR screenshots. Phase 5C.1 adds connected-provider listing, lifecycle labels, searchable model filter, expandable diagnostics disclosure, and EN/FR screenshots at 1440/768/390 under `docs/reports/assets/phase-05c1-provider-{en,fr}-{desktop,tablet,mobile}.png`. Phase 5B screenshots remain under `docs/reports/assets/phase-05b-*`. Exact test counts and commands for Phase 5C.1 are recorded in [PHASE_05C1_LIVE_PROVIDER_READINESS_REPORT.md](../reports/PHASE_05C1_LIVE_PROVIDER_READINESS_REPORT.md).

## 12. Proposed PRD amendments (not adopted)

The following wording is proposed for founder decision and does **not** change the approved PRD by itself (see also [FOUNDER_DECISIONS_REQUIRED.md](../decisions/FOUNDER_DECISIONS_REQUIRED.md) for the full Phase 5C.1 decision package):

- **FR-11 acceptance criteria addition:** "Provider selection uses a server-side provider registry with explicit implementation status, credential requirements, limitations and verification dates. Browser-selected provider models use server-issued opaque identifiers; raw upstream model identifiers and provider secrets are never submitted by or returned to the browser. Fallback is opt-in, ordered, bounded, cost-monotonic and never retries authentication, rate-limit, validation, safety or spend failures; the answering model is disclosed. Custom endpoints require scheme/host/port validation, SSRF protections and no credential forwarding. Credentials are encrypted at rest with server-only key management and never appear in logs, URLs or API responses."
- **D-11 clarification needed:** approve credential ownership model (per-student BYOK vs server-funded pool), key-management and durable storage mechanism, free/paid provider allowlist, monthly/global/per-guest caps, provider data-handling terms, and whether local endpoints are allowed in development only. Until then live inference stays disabled and provider verification remains mock-only.
- **D-14 clarification needed:** approve whether provider connections/credentials persist across sessions or restart, and if so the database, encryption-key rotation/backup, retention, deletion and access-control policy. Phase 5B intentionally stores connections in memory only and refuses production credential writes without `TALIB_CREDENTIAL_KEY`.

## 13. Non-goals and remaining limitations

- No real provider request, credential validation, live model evaluation, spend or billing in Phase 5B.
- No durable database or account authentication; memory stores reset on process restart and `TALIB_DEPLOYMENT=hosted` remains refused.
- Native Azure OpenAI/Bedrock adapters and OAuth/subscription flows are planned only.
- Model discovery and chat replies for cloud providers are deterministic mock fixtures, not evidence of live interoperability.
- No formal WCAG audit, penetration test or production key-management review has been performed.
- The official logo and project license decisions remain open (D-13).
- `revalidateEndpointForDispatch` is not wired to a live network path; custom endpoints remain disabled in production pending network-security review.
- Spending ledger remains in-memory only; no durable storage/reconciliation has been implemented (ADR-016 proposed).

---

## 14. Phase 5C.1 readiness changes (summary)

Phase 5C.1 kept the app fully simulated/mock-verified and added:

1. **Cumulative fallback reservation and conservative settlement** (`lib/application/fallback-gateway.ts`, `lib/application/send-message.ts`) with tests for concurrency, all-fallback failure, missing usage, cancellation and failure after dispatch.
2. **Connection lifecycle** (`lib/providers/types.ts`, `lib/providers/store.ts`) `configured | mock-verified | live-verified | connection-error | disconnected`; `live-verified` unreachable in this build.
3. **Connection-time endpoint revalidation helper** (`lib/providers/endpoint.ts`) requiring a DNS resolver; adapter now sets `redirect: "error"` and `cache: "no-store"`.
4. **Provider UI improvements** (connected providers, lifecycle badges, model search, expandable diagnostics, EN/FR, responsive screenshots) within the existing design system.
5. **Readiness documents** for founder review: live readiness spec, ADR-016 durable storage, founder decisions, first live-provider selection and Phase 5C.1 report. No database adapter, dependency, deployment, real provider call or spending was authorized or added.
