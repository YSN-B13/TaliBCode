# ADR-015 - Provider management

| Document information | Value |
|---|---|
| Status | **Proposed** - Phase 5B deliverable, updated in Phase 5C.1 for founder review. Not approved. |
| Date | 16 December 2026; updated 17 December 2026 |
| Phase | 5B/5C.1 - provider manager, deterministic mocks only; live inference remains disabled |
| Companion documents | [Provider management specification](../specs/PROVIDER_MANAGEMENT.md), [Live provider readiness spec](../specs/LIVE_PROVIDER_READINESS.md), [Provider catalogue research](../research/PROVIDER_CATALOG.md), [Founder decisions](./FOUNDER_DECISIONS_REQUIRED.md), [ADR-016 durable storage](./ADR-016-DURABLE_STORAGE.md), [Phase 5B report](../reports/PHASE_05B_PROVIDER_MANAGEMENT_REPORT.md), [Phase 5C.1 report](../reports/PHASE_05C1_LIVE_PROVIDER_READINESS_REPORT.md), [Technical design](../TECHNICAL_DESIGN.md), [Phase 2 ADRs](./PHASE_02_ARCHITECTURE_DECISIONS.md) |
| Related ADRs | ADR-002 (server-authoritative conversation), ADR-004 (provider-neutral gateway), ADR-008 (free/paid lane separation), ADR-009 (validation), ADR-013 (content-free telemetry), ADR-014 (durable stores only outside development) |

**How to read.** This ADR records the architecture chosen for the Phase 5B provider manager. The implementation is compatibility evidence for review, not approval. It does not decide D-11 (providers, credentials, funding), D-14 (hosting, accounts, data handling) or any other reserved founder decision.

---

## Context

Phase 5A added one OpenAI-compatible provider adapter behind fail-closed approval gates. A student could not yet see which providers TaliBCode supports, connect a BYOK credential, discover or enter specific models, choose a default/fallback model, or understand which provider a chat turn would use. The catalogue exposed only two free simulated lanes and a disabled paid lane.

Phase 5B is authorized to build provider management and test it with deterministic mocks. It is **not** authorized to call a real provider, spend money, persist credentials durably, deploy or change founder decisions.

The design must satisfy several constraints simultaneously:

1. **Honest catalogue.** Every requested provider must be classified honestly (available / experimental / planned / unavailable) with dated official sources; unsupported integrations must not be faked.
2. **Reusable transport.** The repository has one `ChatModelGateway` port and one in-repo UI stream protocol. Adding several provider SDKs or a second streaming protocol for each provider would multiply the attack and maintenance surface.
3. **Secrets stay server-side.** Credentials must be encrypted at rest, never returned in full to the browser, never placed in URLs, logs, localStorage or telemetry.
4. **Browser cannot choose arbitrary upstream models.** `/api/chat` must keep rejecting arbitrary model strings; the server binds public model ids to authorized owner connections.
5. **Safe fallback.** Fallback must never cross from a free lane to a paid model, never mask auth/safety/validation/spend failures, never stitch partial output, and must report the model that actually answered.
6. **No SSRF.** Custom and local endpoints are user-supplied URLs; validation must prevent the server from being used as a network proxy.
7. **Bilingual, accessible UI.** `/provider` must work in EN/FR, at 390/768/1440 px, with keyboard operability.

## Decision

### 1. Domain service behind existing ports

Create `lib/providers/` as a provider-management domain and `ProviderManager` service. It owns the static registry, endpoint validation, credential encryption, owner-scoped stores, deterministic mock adapters, fallback validation and authorized model resolution. It is constructed in `lib/infrastructure/runtime.ts` and exposed only through the provider API routes and the existing chat turn lifecycle.

### 2. Registry with explicit status and evidence

`lib/providers/registry.ts` contains 20 provider definitions with status (`available`, `experimental`, `planned`, `unavailable`), category (`cloud`, `oauth`, `local`, `custom`), protocol (`openai-compatible`, `native`, `none`), auth methods, field constraints, discovery/streaming/usage flags, pricing evidence, verification date, limitations and official documentation links. `PROVIDER_CATALOGUE_VERSION = "2026-12-16.1"`.

Only providers with a documented OpenAI-compatible surface are marked available/experimental and configurable. Native cloud APIs (Azure OpenAI, AWS Bedrock) and OAuth/subscription flows (ChatGPT OAuth, GitHub Copilot) stay `planned`, non-configurable and protocol `none`; no auth success state is simulated.

### 3. One adapter family, mock-only verification in 5B

Reuse the existing direct `fetch` SSE `ChatModelGateway` shape and add deterministic mock adapters. No new dependency (`ai`, `@ai-sdk/*` or provider SDKs) is added. Connection tests, discovery and provider-model chat replies in Phase 5B are deterministic in-repository fixtures labelled mock; `liveInference` diagnostics stay `"disabled"` and `verification` stays `"mock"`. Saving a key never activates live inference; Phase 5A activation gates remain unchanged.

### 4. Server-side encrypted credential store

Credentials are encrypted with AES-256-GCM using a random 12-byte IV per secret and AAD binding `talib.credential.v1:<ownerHash>:<connectionId>:<credentialId>`. The 32-byte key is read from `TALIB_CREDENTIAL_KEY` (base64). In production (`NODE_ENV=production`) credential writes fail closed with `ENCRYPTION_UNAVAILABLE` when no configured key exists; local development may use an ephemeral process key. Multiple labelled credentials per connection are supported with active selection, replacement and deletion. Only a masked hint (`••••<last4>`) is returned; full secrets never leave write parsing.

Stores are process-memory interfaces (`ConnectionStore`, `CredentialVault`, `ModelConfigStore`). No database adapter is introduced until D-14 approves durable storage, retention and key management. This is consistent with ADR-014.

### 5. Opaque model ids and server-side resolution

The server assigns each configured model an opaque id `pm-<16 hex>`. The browser submits only this id (or the existing static mock catalogue id) to `/api/provider/config` and `/api/chat`. `ProviderManager` resolves the id within the caller's owner hash to an `AuthorizedModel { providerId, upstreamModelId, gateway, costClass, limits, configuration }`. Unknown ids, ids from other owners and ids from unverified connections are rejected. Exact upstream ids can contain multiple slashes and punctuation for manual entry, but are never accepted from chat requests.

### 6. Application-layer fallback wrapper

`FallbackChatGateway` wraps `ChatModelGateway` and is invoked by `send-message.ts` through an optional `modelResolver`. Policy (`lib/providers/fallback.ts`): opt-in, ordered, `MAX_FALLBACKS = 3`, no duplicates or primary-in-fallback, cost-monotonic (free may fall back only to free; paid to paid/free), no unknown cost, no fallback after any emitted text, no fallback on abort, no fallback on auth/rate-limit/validation/safety/spend/empty-completion failures. Provider failures retain public code `PROVIDER_UNAVAILABLE` with an internal `providerFailureKind`. Each attempt is recorded `{modelId, outcome, errorCode?, durationMs}`. **Updated in Phase 5C.1:** the reservation is the cumulative worst-case sum across all eligible candidates (not the single maximum); when any attempt failed, the turn settles the full cumulative reservation because failed attempts may have billed input with unknown usage. Successful turns without a failed attempt settle reported usage or a conservative estimate. When a fallback answers, an updated `data-meta` event reports the actual answering model and honest mock/simulated flags. Automatic fallback is recommended to remain disabled for the first live pilot.

### 7. Strict endpoint validation and SSRF defense

`lib/providers/endpoint.ts` rejects non-HTTP(S) schemes, URL credentials, query/fragment and private/metadata hosts, requires public HTTPS on port 443 by default, and allows loopback or plain HTTP only in non-production with `TALIB_ALLOW_LOCAL_ENDPOINTS=yes` and an explicit non-privileged port. Injected DNS resolution checks every resolved address; `ENDPOINT_FETCH_OPTIONS` disables redirects and caching, and the OpenAI-compatible adapter now explicitly sets `redirect: "error"` and `cache: "no-store"`. **Updated in Phase 5C.1:** `revalidateEndpointForDispatch` re-validates before dispatch and fails closed without a DNS resolver; it is unit-tested for DNS rebinding/private addresses but is **not wired to a live network path**. No live request is made, and live custom endpoints remain disabled pending network-security review and connection-time destination enforcement.

### 8. Provider API and UI

Add owner-scoped no-store JSON routes:

- `GET /api/provider/catalogue` (public catalogue + caller's connections/config when present; read-only `peekGuest`, never mints identity)
- `GET|POST /api/provider/connections`
- `PATCH|DELETE /api/provider/connections/[id]`
- `POST /api/provider/connections/[id]/actions`
- `PATCH /api/provider/config`

Writes enforce same-origin, JSON media type, 16 KiB body cap, lazy guest minting, strict schema with unknown keys rejected, ownership checks returning 404, per-guest rate limit (60 writes / 10 min), and stable error codes without secrets. Responses use `Cache-Control: no-store` and `X-Content-Type-Options: nosniff`.

`/provider` is a server shell with a Suspense boundary reading the locale cookie and a client provider manager (search, category filters, cards, native `<dialog>` configuration modal, credential/model/config sections). **Updated in Phase 5C.1:** it adds a connected-providers section with connection lifecycle labels (`configured`, `mock-verified`, reserved `live-verified`, `connection-error`, `disconnected`), a searchable model filter (keeping the selected default visible), and an accessible expandable diagnostics disclosure while keeping essential live-inference/mock warnings visible. `/chat` loads `/api/provider/catalogue`, offers mock-verified provider models in an optgroup, selects the saved default, displays provider/mock/answered-by metadata and a history-sharing disclosure on model change.

## Alternatives considered

| Alternative | Why not chosen |
|---|---|
| One SDK or custom client per provider | Adds dependencies, version coupling and multiple streaming paths; Phase 5A/5B standardize on one `ChatModelGateway` and OpenAI-compatible SSE. Native-only APIs remain planned. |
| Browser sends provider id + upstream model string to `/api/chat` | Lets a malicious or buggy client request arbitrary upstream models, bypassing owner binding, allowlists, cost classification and fallback rules. Opaque server-issued ids keep `/api/chat` server-authoritative (ADR-002). |
| Store credentials in the browser / localStorage / cookie | Exposes secrets to XSS and client extensions; violates server-side key boundary (NFR security). |
| Store credentials in plaintext in memory or database | Unacceptable breach impact; encryption with AAD and separate key is required even in the prototype. |
| Enable durable SQLite/database in Phase 5B | D-14 (hosting, data handling, retention) is undecided; ADR-014 reserves durable stores for an approved hosted pilot. Interfaces are ready for a later adapter. |
| Implement OAuth for ChatGPT/Copilot now | No approved official third-party inference mechanism/registration/terms; simulating authorization or reusing cookies/internal endpoints is prohibited. |
| Automatically fall back from free to paid on outage | Violates "free means free" and D-11; fallback is cost-monotonic and cannot escalate. |
| Fall back after partial output | Would stitch two model answers and misrepresent the responder; fallback is only before first token and never on abort. |
| Treat local/plain HTTP endpoints as normal in production | Enables SSRF against loopback/metadata services in hosted environments; local endpoints are development-only opt-in behind `TALIB_ALLOW_LOCAL_ENDPOINTS=yes` and rejected in production. |

## Consequences

**Positive**

- Students can inspect an honest provider catalogue, connect BYOK providers with encrypted multi-credential management, discover or manually enter models, configure defaults and bounded fallbacks, and use mock provider models from `/chat`.
- All provider state is owner-scoped; browser never receives secrets or submits upstream model ids; `/api/chat` keeps rejecting arbitrary models.
- One streaming protocol and one `ChatModelGateway` port are preserved; no dependencies were added.
- Mock adapters test the complete provider lifecycle offline, deterministically and without credentials or spend.
- Interfaces for durable stores, endpoint DNS checks and future adapters exist without prematurely committing D-11/D-14.

**Negative / costs**

- In-memory stores reset on restart; every connection and credential must be re-entered in development until durable storage is approved. Production credential writes require `TALIB_CREDENTIAL_KEY` and a hosting/data-handling decision.
- Mock verification does not prove live provider compatibility, current pricing, free-tier limits or data-handling terms. Each registry entry must be re-checked against official documentation before live activation.
- OAuth/subscription and native cloud providers are visible but not usable; this may disappoint students expecting ChatGPT/Copilot sign-in until official mechanisms are approved.
- Fallback adds per-turn attempt bookkeeping and a richer meta event that the client must handle (implemented and tested).
- Ephemeral development key means credentials in local dev are not readable after restart and cannot be migrated; intentional fail-closed behavior.

## Phase 5C.1 addendum (still proposed, not approved)

Phase 5C.1 did not change the architecture or activate live inference. It added readiness evidence and these amendments for approval with ADR-015:

1. **Connection lifecycle** on views (`ConnectionLifecycle`) separate from catalogue status; `live-verified` is reserved and unreachable in this build.
2. **Cumulative worst-case fallback reservation** (`sum` of candidate estimates) and conservative settlement of the full reservation when `failedAttemptCount > 0`; recommendation to disable automatic fallback for the first live pilot.
3. **Redirect/cache hardening** (`redirect: "error"`, `cache: "no-store"`) and the `revalidateEndpointForDispatch` helper requiring DNS resolution; live custom endpoints remain disabled until the live network path is wired and reviewed.
4. **UI disclosure** of storage/encryption/catalogue version inside `<details>` while keeping essential warnings visible; connected-provider section and model filter.
5. **Durable storage prerequisite** is now detailed in [ADR-016](./ADR-016-DURABLE_STORAGE.md) (proposed): SQLite first for single-instance deployment, PostgreSQL if serverless/multi-instance, Redis not authoritative.

## Follow-up and founder decisions

1. **D-11:** approve provider allowlist, credential ownership model (BYOK vs server-funded), free/paid lanes, quotas/spend caps, data-handling acknowledgement and whether local endpoints remain development-only.
2. **D-14:** approve durable credential/config storage mechanism, encryption-key provisioning/rotation/backup, retention/deletion and access control before any hosted pilot.
3. **Real verification:** before enabling live inference, re-check official docs/model ids/prices for each provider, run authorized live compatibility checks with synthetic prompts, and complete the Phase 5A activation gates.
4. **OAuth:** only pursue official developer registration and PKCE/state/callback flows with terms review; otherwise keep ChatGPT/Copilot planned.
5. **Accessibility/localization:** perform a formal WCAG audit and review French copy length on the `/provider` surfaces.
