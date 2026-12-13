# Phase 2 — Architecture Decisions

| Document information | Value |
|---|---|
| Status | Proposed for founder review. No architecture ADR here is approved. ADR-011's test tooling was installed in Phase 3. Phase 4 implemented a credential-free prototype of ADR-001–ADR-014; that is evidence, not approval. |
| Date | 13 December 2026 (Phase 4 revision) |
| Baseline | `6b8659629e3446a4d50007822aa346008085060d` (`main`). Phase 2–4 changes are uncommitted working-tree changes. |
| Companion design | [TECHNICAL_DESIGN.md](../TECHNICAL_DESIGN.md) (version 0.3, Phase 4 corrections) |
| Phase | 2 — proposed design; Phase 3 corrected ADR-005, ADR-006, ADR-007, ADR-011, ADR-014. Phase 4 exercised them against a simulator. No real provider is authorized. |

## How to read this document

- **Approved** means the founder has confirmed the decision and it may guide implementation. Nothing in Phase 2 is approved.
- **Proposed** means a recommendation with context, alternatives and consequences, awaiting founder review.
- **Deferred** means intentionally not decided; a founder decision or later phase is required.

The confirmed product decisions D-01–D-07 (audience, learning-focused harness, two modes, conversation/code-review scope, EN/FR, multiple models including free and paid, open-source ambition) are treated as fixed inputs. D-08–D-15 remain open and are not decided by any ADR below.

---

## ADR-001 — Retain Next.js App Router as a modular monolith

**Status:** Proposed

**Context.** The repository is a Next.js 16.4.6 / React 19.3.0 / TypeScript application with a landing page and an exercise notebook. Phase 1 recommended a hybrid strategy: keep the app, reuse proven open-source components selectively, and build learning behaviour independently. The MVP is one conversational capability, not a distributed product.

**Decision.** Keep the existing Next.js App Router application and add the conversation capability inside it. Organize server code into presentation, application, learning policy and infrastructure modules within one deployable unit. Do not split into services.

**Alternatives considered.**

| Alternative | Why rejected |
|---|---|
| Separate API service (Express/Fastify) beside Next.js | Adds deployment, networking, auth and observability complexity for one endpoint. |
| Full coding-agent harness fork | Assumes repository/tool access that is out of MVP scope; large attack surface and licensing/review burden. |
| Rewrite in another framework | No product benefit; discards working UI and conventions. |

**Consequences.**

- Positive: one runtime, one deploy, existing UI and Tailwind conventions retained, student contributors need one mental model.
- Negative: serverless deployment constraints and Next.js upgrade cadence become product constraints; module boundaries must be enforced by review/lint because nothing physically prevents imports.
- Follow-up: document and enforce dependency direction; pin Node if the AI SDK is adopted.

---

## ADR-002 — Server-authoritative conversation with one chat endpoint

**Status:** Proposed

**Context.** The browser is untrusted. If the client supplies system prompts, full history, model strings or budget values, it can change product policy, force expensive models or forge context. The MVP needs one request path that is easy to validate, rate-limit and account for.

**Decision.** Expose `POST /api/chat` as the only inference endpoint. The server owns the system prompt, mode/language policy, conversation history, model allowlist, lane selection and budget. The client sends a validated message plus mode/language/model id and an idempotency key. History is loaded from the server-side session, not accepted from the client.

**Alternatives considered.**

| Alternative | Why rejected |
|---|---|
| Client sends full message array | Enables prompt injection, history forgery and unbounded token cost. |
| Multiple endpoints per mode | Duplicates validation, limits and accounting; mode is policy, not transport. |
| Direct browser-to-provider calls | Exposes credentials; impossible to enforce spend or free/paid separation. |

**Consequences.**

- Positive: one contract to test; policy cannot be bypassed by the client; accounting has a single choke point.
- Negative: server must store session history; reload/restart behaviour must be designed (see ADR-006, ADR-014).
- Follow-up: strict schema, idempotency, origin checks and stream-event tests.

---

## ADR-003 — Pure, versioned Learning Engine policy module

**Status:** Proposed

**Context.** Learning Mode versus Execution Mode is the product's differentiator. If mode logic is scattered across prompts, UI strings and provider calls, it cannot be tested or changed safely, and model swaps will change behaviour accidentally.

**Decision.** Implement the Learning Engine as a pure TypeScript module under `lib/learning` that maps validated inputs (mode, language, exercise context, bounded history, student message) to a `PromptPlan`. It performs no I/O, imports no framework or provider SDK, and stamps every plan with a `policyVersion`. Guardrails (empty output, truncation, execution-claim scan) are separate pure functions.

**Alternatives considered.**

| Alternative | Why rejected |
|---|---|
| Prompt strings inline in the route handler | Untestable, duplicated, easy to drift. |
| Provider-specific prompt templates | Couples pedagogy to a vendor and breaks on model change. |
| Second “critic” model for policy | Adds cost, latency and another probabilistic layer before the basics work. |

**Consequences.**

- Positive: deterministic snapshot tests; modes can be evaluated independently; policy changes are reviewable diffs.
- Negative: some duplication between prompt text and UI copy; prompt engineering requires discipline.
- Follow-up: resolve D-10 before fixing the solution boundary; keep prompts in versioned files.

---

## ADR-004 — Provider-neutral `ChatModelGateway` port

**Status:** Proposed

**Context.** Provider choice is unresolved (D-11). Free and paid lanes may use different vendors, and tests must run without network access. Provider SDK types must not leak into policy or UI.

**Decision.** Define a narrow `ChatModelGateway` interface for streaming, cost estimation and usage pricing. Implement it with adapters (for example AI SDK v7, OpenAI-compatible REST, or a fake for tests). Normalize chunks and errors at the adapter boundary. The gateway receives an already-authorized request and lane; it does not choose modes or budgets.

**Alternatives considered.**

| Alternative | Why rejected |
|---|---|
| Call the SDK directly from the route | Locks the app to one vendor and makes tests require mocks at a lower level. |
| Adopt a full provider-routing framework | Overlaps with our lane/budget policy and may silently route across prices. |
| Multiple ad-hoc provider branches in the route | Duplicates error mapping and streaming logic. |

**Consequences.**

- Positive: provider swap is isolated; deterministic fake; clear error normalization.
- Negative: one more interface and mapping layer; must ensure usage is not lost.
- Follow-up: decide whether the AI SDK is approved; if rejected, keep the same port with a hand-written SSE adapter.

---

## ADR-005 — Stream the AI SDK UI Message Stream from a Route Handler

**Status:** Proposed (Phase 3 revision of the withdrawn NDJSON decision)

**Context.** Responses should appear incrementally. The Phase 2 decision selected a custom NDJSON protocol, but the Phase 3 credential-free spike showed that a custom wire format would require a bespoke client transport and a second implementation of cancellation, terminal-state and UTF-8 handling alongside the intended `useChat` consumer. Two protocols would mean two parsers, two test suites and a divergence risk for no product benefit.

**Decision.** Stream the **AI SDK UI Message Stream** (`text/event-stream`, `data:` JSON chunks, terminal `[DONE]`) from a Next.js Route Handler via `toUIMessageStreamResponse`, consumed by `useChat` with the default transport. Emit only the documented chunk subset (`start`, `data-meta`, `text-start`, `text-delta`, `text-end`, `finish`, `error`). Exactly one terminal chunk precedes `[DONE]`. `Cache-Control: no-store`. The NDJSON design is withdrawn and must not be implemented in parallel.

**Alternatives considered.**

| Alternative | Why rejected |
|---|---|
| Custom NDJSON | Requires a second client transport/parser; duplicates termination and cancellation logic; no ecosystem client consumes it. |
| Raw SSE without the SDK chunk contract | Reimplements what `useChat`/`DefaultChatTransport` already provide; easy to get terminal and error framing wrong. |
| Single JSON response | No incremental feedback; poor perceived latency. |
| WebSockets | Unnecessary bidirectional channel and infrastructure. |

**Consequences.**

- Positive: one protocol, one parser, tested client consumption; `MockLanguageModelV4` and `simulateReadableStream` give deterministic credential-free tests; UTF-8 split-chunk handling verified in the spike.
- Negative: couples the transport to an AI SDK major version; proxies must not buffer; cancellation relies on the abort signal; no automatic resume.
- Follow-up: pin the `ai` and `@ai-sdk/react` versions when adopted; verify platform buffering; keep the `ChatModelGateway` port so the SDK does not leak into policy or UI. Evidence: `docs/research/AI_INFRASTRUCTURE_SPIKE.md`.

---

## ADR-006 — Short-lived guest conversations with separate allowance; no accounts in the MVP

**Status:** Proposed

**Context.** FR-02 requires current-session context and session isolation. FR-08 makes persistence conditional and D-14 is open. Accounts would introduce auth, recovery, PII and retention obligations not authorized for the MVP.

**Decision.** Separate four identities rather than treating “session” as one thing:

| Concept | Identifier | Lifetime | Purpose |
|---|---|---|---|
| Guest identity | `guestId` in a signed `talib_guest` cookie | 30 days idle | Ownership, rate limits, usage allowance |
| Conversation identity | server-side `conversationId` | 2 h idle / 8 h absolute | Message history and sticky mode/language |
| Request identity | client `requestId` | one turn | Idempotency and reservation/reconciliation |
| Usage allowance | hash of `guestId` | rolling windows | Fair use and cost control, independent of conversation |

Use an opaque, signed, HttpOnly cookie for the guest id. Store turns server-side under the conversation id with the stated TTLs. Provide explicit “clear conversation”. Do not create accounts, cross-device history or durable transcripts. Critically, **clearing a conversation does not clear the guest cookie or reset the usage allowance**; only a separately rate-limited privacy action may rotate the guest identity. Conversation ids are not bearer credentials: every load re-checks guest ownership.

**Alternatives considered.**

| Alternative | Why rejected |
|---|---|
| No session at all (client sends history each turn) | Enables forgery and unbounded cost; violates server authority. |
| Local storage only | No server-side isolation or accounting; content persists indefinitely on device without control. |
| One identifier for guest + conversation | Clearing history would reset allowance and weaken cost/abuse control. |
| Accounts now | Out of approved scope, requires D-14 and auth design. |

**Consequences.**

- Positive: minimal PII, clear deletion, allowance survives a history clear, deterministic isolation tests.
- Negative: no cross-device continuity; restart may end conversations unless a durable store is used; students may lose work.
- Follow-up: UI must state ephemerality; any hosted pilot needs durable guest/conversation storage (ADR-014); a “forget me” rotation is a separate, approved privacy feature.

---

## ADR-007 — Atomic reservation ledger for spend control

**Status:** Proposed

**Context.** Post-hoc token counting cannot enforce a budget under concurrency, across multiple instances, or across restarts. N concurrent requests can all pass a check before any spend is recorded. The product must not incur unapproved cost.

**Decision.** Enforce spend with a ledger that atomically reserves a conservative maximum before dispatch and settles actual usage after. Reservation is a single conditional update (`reserved + spent + unknown + estimate <= limit`) in a transaction, keyed by `requestId`. Use an explicit state machine: `held → dispatched → settled | unknown → settled | released`.

- `held` funds are unavailable to other requests.
- `dispatched` means the provider may bill; funds are **not** blindly released.
- `unknown` (crash, timeout, no usage) remains counted until reconciled; the request is not auto-retried.
- `settled` uses actual provider usage when reported, otherwise the conservative maximum estimate.
- `released` is allowed only when the request provably never reached the provider.
- An idempotent sweeper expires undispatched holds, moves stale dispatched reservations to `unknown`, and reconciles against provider records.
- If the ledger is unavailable, the server fails closed (`503 ACCOUNTING_UNAVAILABLE`) and does not call the provider.

**Alternatives considered.**

| Alternative | Why rejected |
|---|---|
| Count tokens after each response | Races and overspend under concurrency. |
| Per-process counters | Diverge across instances; lost on restart. |
| Provider-side budget only | Not uniform across providers; no per-session fairness; delayed; not a per-guest control. |
| Fixed request quota without estimates | Ignores prompt/output size differences; either over-restricts or overspends. |
| Release on cancel/timeout unconditionally | A dispatched request may already be billed; releasing would overspend. |

**Consequences.**

- Positive: hard cap, idempotency, auditable amounts, defined crash/timeout behaviour, works across restarts with a durable store.
- Negative: requires transactional storage and a recovery/reconciliation path; conservative estimates may under-utilize budget.
- Follow-up: define the estimate formula, provider-specific units (USD micro, neurons, credits) and database choice. In-memory accounting is local-development/simulation only and must fail startup if selected for a hosted environment.

---

## ADR-008 — Hard free/paid lane separation, no automatic fallback

**Status:** Proposed

**Context.** The confirmed product direction includes free and paid model options. A silent fallback from free to paid would violate user trust, create unapproved cost, and contradict explicit product statements. D-11 is unresolved, but the no-fallback rule is a safety invariant independent of provider choice.

**Decision.** Bind every request to a lane at reservation time. Free-lane requests may only use free-tier capacity; if unavailable, return `FREE_LANE_UNAVAILABLE`. Paid-lane requests require explicit model selection, an enabled paid lane and available budget; otherwise return `BUDGET_EXHAUSTED`. Disable or constrain provider-side routing that could change price/lane. Report the actual lane in the stream's `data-meta` chunk and persist it with the turn.

**Alternatives considered.**

| Alternative | Why rejected |
|---|---|
| Automatic fallback to a paid model | Unexpected charges; breaks the free promise; hard to audit. |
| “Best available” routing | Provider may choose a pricier model silently. |
| Ask the user mid-stream to upgrade | Coercive and technically fragile; not approved. |

**Consequences.**

- Positive: trustworthy cost behaviour; simple tests; clear UI messaging.
- Negative: free-lane failures are visible and may reduce availability; requires monitoring provider routing.
- Follow-up: D-11 must define what “free” means, who funds paid access, and whether paid access exists at launch.

---

## ADR-009 — Schema validation at trust boundaries

**Status:** Proposed

**Context.** Browser input, provider chunks and configuration are untrusted. Hand-written checks drift and produce inconsistent errors.

**Decision.** Validate request bodies, stream chunks and server configuration with a schema library (candidate: Zod 4.6.7). Reject unknown fields. Return stable error codes, not raw validation issues. Keep schemas next to the contracts they guard and test them directly.

**Alternatives considered.**

| Alternative | Why rejected |
|---|---|
| TypeScript types only | Erased at runtime; no validation. |
| Manual guards | Repetitive, easy to miss, inconsistent messages. |
| Validation only in the UI | Bypassable; not a security boundary. |

**Consequences.**

- Positive: one source of truth for shapes; better error taxonomy; safer provider normalization.
- Negative: dependency and bundle/runtime cost; schema/type duplication unless inferred.
- Follow-up: approve the dependency or use a minimal internal validator; never return raw issue paths that leak internals.

---

## ADR-010 — Safe Markdown rendering without raw HTML

**Status:** Proposed

**Context.** Model output is untrusted and may contain Markdown, links or HTML-like text. Rendering it with `dangerouslySetInnerHTML` would create an XSS path to session cookies and the page.

**Decision.** Render assistant Markdown with `react-markdown` (candidate 10.1.0) and no raw-HTML plugin. Restrict links to `http`/`https`, disallow inline HTML and dangerous protocols, and style code blocks with existing design tokens. Plain text fallback if rendering fails.

**Alternatives considered.**

| Alternative | Why rejected |
|---|---|
| `dangerouslySetInnerHTML` with a sanitizer | Extra sanitizer dependency and a sharp edge; easy to misconfigure. |
| Plain `<pre>` only | Loses readable code blocks, lists and emphasis. |
| Rich text editor component | Unnecessary for read-only output. |

**Consequences.**

- Positive: safe default, good code formatting, small surface.
- Negative: some model Markdown (tables without GFM, raw HTML) will not render; add GFM deliberately if needed.
- Follow-up: link policy, CSP, and a test with malicious payloads.

---

## ADR-011 — Vitest, Playwright and separate live evaluations

**Status:** Proposed architecture; the unit (Vitest 5.1.2) and browser (Playwright 1.66.0) tooling is installed as of Phase 3. The live `evals/` harness remains unbuilt.

**Context.** The repository had no test suite. Learning behaviour and spend controls need deterministic verification; educational quality needs probabilistic evaluation. Mixing them produces misleading claims.

**Decision.** Use Vitest for unit/contract tests, Playwright with a mocked provider for E2E, and a separate `evals/` harness for live, opt-in model evaluation. Default CI never requires credentials or network. Evaluation reports are per language and per mode, with sample size and rubric. Browser tests run against a production build because the stale-hint defect was production-only.

**Alternatives considered.**

| Alternative | Why rejected |
|---|---|
| Jest | Workable, but Vitest fits the existing ESM/TS setup with less configuration; either is acceptable if the team prefers Jest. |
| Only E2E | Slow, flaky, poor isolation; cannot prove ledger concurrency. |
| Only live model tests | Non-deterministic, costly, unsuitable as a gate. |

**Consequences.**

- Positive: fast feedback, reproducible failures, honest quality reporting.
- Negative: two test runners and browser download overhead; eval maintenance.
- Follow-up: approve dependencies, add scripts, define CI gates and artifact retention.

---

## ADR-012 — Cookie-based locale without locale-prefixed routes

**Status:** Proposed

**Context.** EN/FR are launch languages. The app currently hardcodes `lang="en"` and has no localization system. Locale-prefixed routes would change URLs and add routing complexity before the product needs localized SEO.

**Decision.** Store locale in a `talib_lang` cookie, validate it to `en | fr`, set `<html lang>` accordingly, and use typed message catalogues with key parity checks. The API receives the locale and returns codes; the client localizes. No `/[lang]/` routes in the MVP.

**Alternatives considered.**

| Alternative | Why rejected |
|---|---|
| Locale-prefixed routes | More routing/SEO work than the MVP needs; shareable localized URLs are not a requirement. |
| Browser `Accept-Language` only | No explicit control; unpredictable switching; hard to test. |
| Per-component ad-hoc strings | Drift and missing translations. |

**Consequences.**

- Positive: minimal routing change, explicit user control, testable catalogues.
- Negative: localized pages are not separately indexable; cookie needed for server rendering.
- Follow-up: D-12 coverage/fallback; ensure no hydration mismatch when locale is read on server and client.

---

## ADR-013 — Content-free telemetry and no durable transcript logging

**Status:** Proposed

**Context.** Student code and conversations may contain personal or academic data. Logs are a common leak path. The MVP has no approved research or retention policy (D-08).

**Decision.** Emit only operational metadata: request id, hashed session prefix, route, status, error code, latency, token counts, lane, model catalogue id and policy version. Never log prompts, completions, code, cookies or raw IPs. Centralize redaction; test forbidden fields. Store transcripts only in the short-lived session store.

**Alternatives considered.**

| Alternative | Why rejected |
|---|---|
| Log full prompts for debugging | High privacy risk; not authorized. |
| Sample conversations for research | Requires consent and retention approval (D-08). |
| No telemetry at all | Cannot detect abuse, drift or outages. |

**Consequences.**

- Positive: lower breach impact, simpler privacy notice.
- Negative: harder debugging; need request ids and reproduction fixtures.
- Follow-up: retention for amounts, access controls, provider data-handling review.

---

## ADR-014 — Durable stores required for any hosted pilot; in-memory only for development

**Status:** Proposed

**Context.** The simplest development setup runs one Node process with in-memory guest, conversation and ledger adapters. That is acceptable for local development and deterministic simulations but unsafe for any hosted environment: a restart loses guest identity, conversation history and recent spend, so a student could reset their allowance by forcing a restart and the budget could be exceeded across the restart boundary.

**Decision.** Permit in-memory adapters **only for local development and deterministic simulations**, and make the application fail startup if an in-memory adapter is selected in a hosted/production configuration. A single-instance hosted pilot is **not** exempt: it requires durable guest/conversation storage and a durable transactional ledger before inference is enabled. Horizontal scaling additionally requires shared (network) storage and a single authoritative budget store.

**Alternatives considered.**

| Alternative | Why rejected |
|---|---|
| In-memory for a single-instance pilot | Restart resets allowance and loses spend; not acceptable for cost control. |
| In-memory for production | Lost sessions and budget on deploy/restart; no concurrency safety. |
| Serverless from day one | Per-invocation memory invalidates the ledger; requires external state anyway. |
| SQLite on shared network storage | Locking and latency risks across instances; not a safe default for multi-instance. |

**Consequences.**

- Positive: cost and session integrity hold across restarts; the launch prerequisite is explicit rather than a later “optimization”.
- Negative: a hosted pilot has more setup than an in-memory demo; adapter choice is coupled to the deployment decision (D-14).
- Follow-up: choose Postgres/Redis or another transactional store before any hosted pilot; keep startup configuration checks that reject memory adapters outside development and tests.

---

## Phase 4 implementation notes (not approvals)

Phase 4 built the local, simulated prototype described in [CONVERSATIONAL_PROTOTYPE.md](../specs/CONVERSATIONAL_PROTOTYPE.md). Every ADR above remains **Proposed**; the implementation is compatibility evidence and may change when the founder decides.

| ADR | Phase 4 evidence | Still open |
|---|---|---|
| ADR-001 | Next.js App Router routes and a modular `lib/` layout | None for the prototype |
| ADR-002 | One `POST /api/chat`; server-owned history; `GET`/`DELETE /api/chat/conversation` | Provider-backed history semantics |
| ADR-003 | Pure `lib/learning/` with policy version and EN/FR tests | D-10 solution boundary and mode default |
| ADR-004 | `ChatModelGateway` port; deterministic simulator adapter | Real provider adapter |
| ADR-005 | One in-repo UI Message Stream serializer/parser | Whether to adopt `ai`/`@ai-sdk/react` |
| ADR-006 | Signed guest cookie, 2 h idle / 8 h absolute TTL, in-memory | D-14 accounts and durability |
| ADR-007 | Reserve → settle/release ledger with concurrency tests | Durable transactional ledger for hosting |
| ADR-008 | Visible disabled paid lane; explicit free-lane denial with no fallback | D-11 provider and funding |
| ADR-009 | Strict request validation with stable error codes | None for the prototype |
| ADR-010 | Safe Markdown subset rendered without raw HTML | Rich-content policy if needed |
| ADR-011 | Vitest unit/integration and Playwright production-build E2E | Separate `evals/` harness; D-08/D-09 |
| ADR-012 | `talib_lang` cookie, typed EN/FR catalogues, client `lang` sync | D-12 coverage and fallback |
| ADR-013 | Content-free telemetry fields only | Retention and access policy |
| ADR-014 | `assertLocalPrototype()` rejects hosted deployment with in-memory stores | D-14 hosting and durable adapters |

---

## Deferred decisions

| ID | Decision | Why deferred | Owner |
|---|---|---|---|
| D-08 | Pilot cohort, age eligibility, consent, retention | Product/policy, not architecture | Founder |
| D-09 | Success thresholds, timeline, budget | Planning | Founder |
| D-10 | Learning default, solution boundary, mode persistence | Product policy; blocks prompt finalization | Founder |
| D-11 | Providers, credentials, funding, quotas | Commercial/operational | Founder |
| D-12 | EN/FR coverage and fallback | Product/localization | Founder |
| D-13 | License and asset compatibility | Legal | Founder |
| D-14 | Accounts, hosting, data handling | Product/infrastructure | Founder |
| D-15 | Future CLI/IDE/web form | Post-MVP | Founder |

## Approval checklist

Before any ADR moves from Proposed to Approved, confirm:

- [ ] The decision is consistent with D-01–D-07 and does not pre-empt D-08–D-15.
- [ ] Cost, privacy and security consequences are understood.
- [ ] Required dependencies and licenses are acceptable (D-13).
- [ ] The deployment target supports the session and ledger design.
- [ ] Deterministic tests can verify the decision without credentials.
- [ ] The design document and this ADR are updated together if the decision changes.
