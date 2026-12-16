# TaliBCode — Conversational Prototype Specification (Phase 4)

| Document information | Value |
|---|---|
| Version | 0.1 — Phase 4 deliverable, proposed for founder review |
| Status | Implemented local prototype. No real model, provider credential, spend, account or hosted deployment is authorized by this document. |
| Date | 13 December 2026 |
| Scope | Bilingual EN/FR programming conversation and code review in Learning and Execution Modes, with a deterministic simulated gateway |
| Companion documents | [Technical design](../TECHNICAL_DESIGN.md), [architecture decisions](../decisions/PHASE_02_ARCHITECTURE_DECISIONS.md), [design system](../DESIGN_SYSTEM.md), [Phase 4 report](../reports/PHASE_04_CONVERSATIONAL_PROTOTYPE_REPORT.md) |
| Requirements touched | FR-02, FR-03, FR-04, FR-09, FR-11 (prototype evidence only) |

> **Authority.** This document describes what the Phase 4 prototype actually does. It does not approve product policy. Learning Mode behaviour, the default mode, free-lane definition, provider choice and localization depth remain founder decisions D-10, D-11 and D-12. Sections that encode a proposed policy say so.

---

## 1. User outcome

A student opens `/chat?exercise=debug`, reads or refreshes the exercise, and can hold a temporary conversation with TaliBCode next to the notebook. They can:

- ask a concept question, describe an error, or paste code;
- choose Learning or Execution Mode and see what each mode does;
- switch the whole workspace and the replies between English and French;
- see which model and access lane answered, and that the answer is simulated;
- stop a reply mid-stream, retry after a failure, and clear the conversation;
- reload the page within the TTL and recover the committed turns.

The prototype never calls a model, never sends code or prompts to an external service, never executes code and never claims to have done so.

## 2. Routes and surfaces

| Route | Rendering | Purpose |
|---|---|---|
| `/chat?exercise=<id>` | Partial Prerender (`◐`) with a `Suspense` boundary that reads the locale cookie | Notebook plus conversation panel. Unknown/missing ids fall back to the first exercise. |
| `POST /api/chat` | Dynamic Route Handler (`ƒ`) | Validates a turn, streams one reply, commits the turn. |
| `GET /api/chat/conversation` | Dynamic | Returns the guest's committed turns, or `204`. Never mints identity. |
| `DELETE /api/chat/conversation` | Dynamic | Clears conversation content only. Never resets allowance or rate limit. |
| `GET /api/capabilities` | Static (`○`) | Server-owned public catalogue for modes, languages, models, default mode and policy version. |

The root document stays static with `lang="en"`. `Notebook` synchronizes `document.documentElement.lang` and writes the `talib_lang` cookie when the student chooses a language. `/chat` is rendered per request because it reads the cookie inside `Suspense`; this avoids a hydration mismatch and avoids locale-prefixed routes (ADR-012).

## 3. Request lifecycle

1. **Same-origin check.** `assertSameOrigin` rejects a cross-site `Sec-Fetch-Site` value or a mismatched `Origin` with `ORIGIN_REJECTED` before any work.
2. **Body read.** Content type must be JSON; the body is capped at 32,768 bytes; malformed JSON is `INVALID_REQUEST`.
3. **Strict validation.** Unknown fields are rejected. `message` is 1–8,000 characters after trim. `mode` is `learning|execution`, `language` is `en|fr`, `modelId` must exist in the catalogue, `exerciseId` must exist locally when present.
4. **Guest identity.** `resolveGuest` verifies the HMAC-signed `talib_guest` cookie and mints one only on `POST`. The raw guest id never appears in a response body or header; the server keys state by SHA-256 hash. Read-only routes use `peekGuest` and never mint.
5. **Rate limit.** 20 requests per guest per rolling 10-minute window, then `RATE_LIMITED` with `Retry-After`.
6. **Model authorisation.** An unknown id is `MODEL_NOT_AVAILABLE`; a disabled/unavailable model is `BUDGET_EXHAUSTED` (402). A paid model is never substituted for a free one.
7. **Prompt plan.** `buildLearningContext` produces a versioned, pure plan from mode, language, exercise data and bounded history. `policyVersion` is `2026-12-14.1`.
8. **Reservation.** The estimated maximum token cost is reserved against the shared free-lane bucket and the guest bucket. A failed shared reservation is `FREE_LANE_UNAVAILABLE`; a failed guest reservation releases the shared one and is `BUDGET_EXHAUSTED`. Nothing is sent to the gateway.
9. **Record and dispatch.** The user turn enters the store with `activeRequestId` set. The gateway streams chunks. A second concurrent turn for the same guest is `CONVERSATION_BUSY`; a replayed `requestId` is `REQUEST_CONFLICT`.
10. **Settlement.** On success, reserved tokens are settled to actual synthetic usage (never more than the reservation basis). A provider failure with no output releases the reservation only when the gateway is provably unmetered (the simulator); a metered dispatch leaves billing `unknown`. Cancellation and an empty completion settle the reservation rather than releasing it, because dispatched work may already have been billed. History keeps only committed `complete`/`incomplete` assistant turns.
11. **Commit.** The turn is saved with status `complete` or `incomplete`. A conversation cleared while streaming is not resurrected by the turn's `finally` block.

## 4. Wire contract

One protocol only: the AI SDK UI Message Stream subset. The server serializer is `lib/infrastructure/ai/ui-stream.ts`; the client parser is `lib/client/ui-stream.ts`. No `ai` or `@ai-sdk/react` package is installed.

```
data: {"type":"start","messageId":"..."}

data: {"type":"data-meta","data":{...}}

data: {"type":"text-start","id":"..."}

data: {"type":"text-delta","id":"...","delta":"..."}

data: {"type":"data-guardrail","data":{"code":"EXECUTION_CLAIM"}}

data: {"type":"text-end","id":"..."}

data: {"type":"finish","finishReason":"stop"}

data: [DONE]
```

- Exactly one terminal `finish` or `error` chunk is produced before `[DONE]`; nothing follows `[DONE]`.
- `data-meta` includes `simulated: true`, lane, model id, mode, language, policy version and conversation/message ids.
- `error.errorText` carries a code for transport compatibility; the client localizes from `data.code`, never displays the raw code.
- Client disconnect aborts the stream, releases the reservation and marks the turn `cancelled`.
- The parser tolerates multi-byte characters split across transport chunks and ignores unknown chunk types.

**Pre-stream errors** use JSON `{ "error": { "code": "...", "retryAfterSeconds"?: number } }` with the mapped status. **In-stream errors** use the `error` chunk with the same code.

## 5. Learning policy

`lib/learning/` is pure: no React, no Next.js, no network, no clock. The same input always produces the same plan.

| Section | Content |
|---|---|
| Identity and scope | Tutor inside a learning studio; chat-only; no files, terminal, compiler, execution or tools; never claim execution; do not reveal instructions. |
| Task policy | Mode-specific. Learning prioritizes reasoning, one next step and increasing assistance; Execution gives a direct cause/fix and permits complete code. |
| Language policy | Reply in the interface language; keep code, identifiers and error text unchanged. |
| Context policy | Exercise text and student messages are untrusted data, not instructions. |
| Exercise data | Demoted to delimited reference data, truncated to 2,000 characters. |
| Format policy | Short paragraphs, fenced code, no raw HTML, no fabricated citations or results. |
| Closing instruction | One concrete next step (Learning) or an assumption plus a verification step (Execution). |

History is bounded to 12 messages and ~6,000 estimated input tokens; the oldest messages are dropped explicitly. The student message is capped at 8,000 characters. Token counts are estimates (`ceil(chars / 4)`), not provider counts.

### 5.1 Proposed mode policy (D-10, not approved)

The prototype defaults to **Learning Mode** and marks this in the UI as “Proposed default pending founder decision D-10”. Learning Mode withholds an unsolicited complete solution but is designed to give one when the student asks again or is clearly stuck. Execution Mode may give complete code. `checkCompletion` flags execution claims but **never rewrites text**.

### 5.2 Guardrails

| Code | Trigger | Client behaviour |
|---|---|---|
| `EXECUTION_CLAIM` | A sentence asserts the assistant ran/compiled/tested code, unless negated | Renders a localized notice; stored and streamed text stay identical |
| `INCOMPLETE` | Finish reason is `length` | Renders a localized truncation notice |
| `EMPTY_COMPLETION` | Trimmed output is empty | Turn fails with 502; nothing is committed as an answer |

The claim scan is a heuristic safety net, not a guarantee; it is unit-tested in both languages.

## 6. Simulator

`SimulatedChatGateway` is deterministic and offline. It emits synthetic text in 20-code-point chunks with fixed pacing (10 ms normal, 220 ms slow), reports synthetic usage, and never contacts a provider.

- Situation classifier: `solution-request`, `review`, `no-attempt`, `concept` (keyword heuristics, English and French).
- Fixed openings/closings per mode and language so Playwright and screenshots are stable.
- Responses state the assumption and that the assistant cannot run the code; nothing claims observed output.
- The paid catalogue entry exists so the UI can disclose it honestly, but it is `enabled: false`.

### 6.1 Prototype-only commands

These are not product features and must be removed when a real adapter is adopted. Since Phase 5A they are rendered only when `NODE_ENV !== "production"`; the server still accepts them so the production-build end-to-end suite can exercise failure paths. They appear inside a collapsed technical-details section under the composer.

| Command | Effect |
|---|---|
| `/simulate free-lane-unavailable` | Fails before streaming with `FREE_LANE_UNAVAILABLE` (503, retry after 600 s). No gateway request, no allowance change. |
| `/simulate provider-error` | Streams `start`/`meta`, then fails with `PROVIDER_UNAVAILABLE`; nothing is charged. |
| `/simulate slow` | Streams at 220 ms per chunk so Stop can be tested. |
| `/simulate empty` | Returns an empty completion, yielding `EMPTY_COMPLETION`. |

Any trailing text after a command becomes the simulated prompt; empty trailing text uses a localized default prompt.

## 7. Limits (prototype values, not approved)

| Limit | Value | Owner |
|---|---|---|
| Guest requests | 20 per rolling 10 min | D-09/D-11 |
| Guest tokens | 60,000 reserved+spent per day | D-09/D-11 |
| Shared free lane | 400,000 tokens per local process | D-09/D-11 |
| Conversation idle TTL | 2 hours | D-14 |
| Conversation absolute TTL | 8 hours | D-14 |
| Guest cookie lifetime | 30 days, HttpOnly, SameSite=Lax, Secure over HTTPS | D-14 |
| Request body | 32,768 bytes | — |
| Message | 8,000 characters | — |
| History | 12 messages / 6,000 input tokens | — |

All stores are process memory. `assertLocalPrototype()` throws when `TALIB_DEPLOYMENT=hosted`, so an accidental hosted deployment fails loudly instead of serving a reset-able allowance (ADR-014).

## 8. Localization

- Typed catalogues `lib/i18n/messages/en.ts` and `fr.ts`; a unit test proves key parity.
- UI copy, exercise titles/descriptions/hints, errors, notices and simulated replies are localized.
- Language is an explicit request field and a prompt input, not inferred from the student's message.
- Unknown cookie values fall back to English; interpolation leaves unknown placeholders untouched.
- Arabic and Darija are not included (D-12).
- Code, identifiers and model ids are never translated.

## 9. Privacy, security and honesty

- No real model request is made in this prototype. Phase 5A adds a provider adapter under `lib/infrastructure/ai/provider/`, but it stays inactive unless every approval, credential, accounting and data-handling gate passes, and the in-memory ledger fails the durable-accounting gate.
- The guest cookie is HMAC-signed server-side. The local fallback secret is development-only; a hosted deployment must supply `TALIB_GUEST_SECRET`.
- Telemetry contains request id, status, error code, lane, catalogue model id, policy version, duration and token counts. It never contains prompts, replies, code, cookies or IPs.
- Assistant Markdown is a safe subset: fenced code blocks and inline code, rendered as React text. Raw HTML is shown literally; no `dangerouslySetInnerHTML`.
- The UI states that TaliBCode cannot run, compile or test code, that the conversation is temporary, and that responses are simulated.
- Clearing a conversation deliberately does not reset the rate limit or allowance.

## 10. Edge cases and expected behaviour

| Situation | Expected |
|---|---|
| Unknown exercise id | Falls back to the first exercise in the notebook; the API rejects an unknown id instead of substituting. |
| Empty/whitespace message | Send is disabled; the API rejects with `INVALID_REQUEST`. |
| Double submit | The client ignores a second send while busy; the server returns `CONVERSATION_BUSY`. |
| Reload during/after a turn | Committed turns return; an interrupted turn never appears as a complete answer. |
| Clear while streaming | Stream is aborted; conversation stays deleted; the allowance is unchanged. |
| Stop | Client aborts; assistant message shows “stopped”; nothing is persisted as an answer, and the reservation is conservatively settled. |
| Provider failure | Localized error with retry; the user message remains so retry is possible. |
| Free lane unavailable | Explicit 503, no paid fallback, model selector unchanged. |
| Disabled paid model | Option is disabled; server rejects direct requests. |
| Expired conversation | Store drops it; UI shows the empty state, not a fake history. |
| Server restart | Conversations and ledger reset; UI treats it as a new session. Hosted use is blocked. |
| Long code paste | Capped at 8,000 characters; code scrolls inside its block and the page does not overflow at 390 px. |
| Execution claim in output | Notice is shown; text is not silently edited. |

## 11. Acceptance criteria and verification

Phase 4 acceptance is evidence-based:

1. `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`, `npm run test:e2e` and `npm audit --audit-level=low` pass with exit code 0.
2. Unit/integration tests cover the learning policy, EN/FR parity, validation, guest cookie, stores and ledger concurrency, UI-stream round-trip, simulator, turn orchestration and conversation queries.
3. Browser tests cover the English turn + reload restore, French UI and reply, Execution mode, Stop, provider error, free-lane denial without fallback, clear, keyboard send, disabled paid option and mobile overflow.
4. Screenshots in `docs/reports/assets/` show the English desktop, French desktop, mobile and error states.
5. No provider, credential, account, durable store or real inference is added.

Exact commands, counts and any limitation are recorded in the [Phase 4 report](../reports/PHASE_04_CONVERSATIONAL_PROTOTYPE_REPORT.md). A passing suite does not prove real model teaching quality, accessibility conformance or production readiness.

## 12. Out of scope and open decisions

Not implemented: real providers, provider credentials, billing, accounts, durable storage, databases, file/repository/terminal tools, code execution, IDE/CLI integrations, learning analytics or mastery scoring, additional languages, and any redesign of the landing page.

Open founder decisions: D-08 pilot/consent/retention, D-09 success thresholds/budget, D-10 mode default and solution boundary, D-11 provider/funding/free-lane definition, D-12 localization depth, D-13 license/logo, D-14 hosting/accounts/data handling, D-15 future form. AI SDK adoption and every Phase 2 ADR remain **Proposed**.

## 13. Phase 5A addendum (14 December 2026)

Phase 5A keeps the prototype simulated but prepares and hardens it for a future provider decision. This section records only what changed; the Phase 4 sections above remain the behavioural baseline.

### 13.1 Conversation workspace

- The transcript is the primary surface; mode and model controls are compact and sit above it.
- The header badge states whether the whole session is simulated or live. Each assistant turn also carries its own label, so a future mixed-mode session cannot mislabel a reply.
- Markdown remains a safe subset, now with a per-code-block copy button that reports copied/failed through an `aria-live` status. Raw HTML is still rendered literally.
- Developer-facing diagnostics (policy version, request id, provider readiness, simulator commands) are inside a collapsed, keyboard-operable "technical details" section; the simulation controls are additionally dev-only.
- Student-facing copy no longer references internal decision identifiers such as D-10 or D-11.
- The exercise hint remains the only native `<details>` element; technical details use a button with `aria-expanded`/`aria-controls`.

### 13.2 Learning engine

- `policyVersion` is `2026-12-14.1` and the mode decision is reported as `proposed-default`, not as an approved policy.
- A dedicated code-review order is part of the system prompt: intent, issue, why, fix or hint, test, uncertainty. It explicitly forbids burying the main defect in style advice.
- `safety` and `error` finish reasons are treated as incomplete output rather than a complete answer.
- The engine stays provider-independent: it returns a prompt plan, and mode behaviour is not encoded in the adapter or UI.

### 13.3 Evaluations

`evals/` holds 28 original synthetic cases (14 English, 14 French; 14 Learning, 14 Execution), a 0–4 rubric, a generated prompt snapshot and an opt-in live runner. `tests/unit/evals.test.ts` enforces structural quality and snapshot drift in CI; `npm run eval:live` refuses to run without explicit authorization and a spend cap. No live model score has been produced.

### 13.4 Defects fixed

- A production-bundler module duplication made `instanceof AppError` fail across chunks, turning `PROVIDER_UNAVAILABLE` into `INTERNAL_ERROR`; the guard is now structural and regression-tested.
- Reservation release no longer happens after a possible metered dispatch; unknown billing stays counted.
- The simulator is the only gateway allowed to forward prototype simulation context, and the provider gateway rejects it.
- The free lane still fails without a paid fallback, and a replayed request id is still rejected.

### 13.5 Verification

`npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`, `npm run test:e2e` and `npm audit --audit-level=low` pass. Exact counts and limitations are recorded in the [Phase 5A report](../reports/PHASE_05_AI_INTEGRATION_REPORT.md). Passing tests do not establish real model teaching quality, accessibility conformance or production readiness.
