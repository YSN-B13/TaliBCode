# Phase 4 — Conversational Prototype Report

| Document information | Value |
|---|---|
| Phase | 4 — local conversational prototype |
| Status | **READY FOR REVIEW WITH LIMITATIONS** |
| Date | 13 December 2026 |
| Baseline | `6b8659629e3446a4d50007822aa346008085060d` (`main`) plus uncommitted Phase 2–4 work |
| Requirements | FR-02, FR-03, FR-04, FR-09, FR-11 (prototype evidence); no requirement is declared delivered for production |
| Deliverables | [Prototype specification](../specs/CONVERSATIONAL_PROTOTYPE.md), [design system](../DESIGN_SYSTEM.md), this report, updated design/context/README/AGENTS documents |
| Environment | Windows, Node 22.23.3, npm 10.9.9, Next.js 16.4.6, React 19.3.0, Vitest 5.1.2, Playwright 1.66.0 |

> **Gate.** Nothing was committed, pushed or deployed. Phase 4 stops at founder review. No real provider, credential, spend, account, durable store or hosted deployment was added.

---

## 1. Objective

Deliver a working **local** TaliBCode conversational prototype that demonstrates the approved product shape without real AI inference:

- a pure, versioned learning engine with distinct Learning and Execution Mode policy;
- a deterministic simulated streaming gateway instead of a provider;
- an EN/FR workspace with visible mode, language, model and lane controls;
- explicit, honest failure, cancellation, denial and empty-output behaviour;
- one streaming protocol, not two;
- unit, integration and browser verification that needs no credentials or network.

## 2. What was delivered

### 2.1 Architecture and server

- **Pure policy module** `lib/learning/`: types, mode policy, identity/language/context/format prompt sections, bounded history, token estimate, guardrails and a policy version (`2026-12-13.1`). No React, Next.js, network or clock imports.
- **Application layer** `lib/application/`: strict request validation, turn lifecycle, reserve/settle/release accounting, conversation queries, ports and prototype-only commands.
- **Infrastructure** `lib/infrastructure/`: deterministic simulator, in-memory guest/conversation/ledger/rate-limit stores, content-free telemetry, the only UI-stream serializer, and a runtime that refuses `TALIB_DEPLOYMENT=hosted`.
- **Routes**: `POST /api/chat` streams one turn; `GET`/`DELETE /api/chat/conversation` read and clear committed turns; `GET /api/capabilities` returns the public catalogue.
- **Guest identity**: HMAC-signed `talib_guest` cookie, HttpOnly, SameSite=Lax, Secure over HTTPS. Only `POST /api/chat` mints; read/delete use `peekGuest`, so a page-load cannot race the first send and rotate identity.
- **Limits**: 20 requests/guest/10 min, 60k guest tokens, 400k shared free tokens, 8,000-character message, 32,768-byte body, 12-message/6k-token history window, 2 h idle and 8 h absolute conversation TTL.
- **Failure taxonomy**: stable codes mapped to statuses, localized by the client. Free-lane denial is an explicit 503; disabled paid access is 402; there is no model fallback.

### 2.2 Streaming contract

- One wire format: the AI SDK UI Message Stream subset (`start`, `data-meta`, `text-start`, `text-delta`, `text-end`, `data-guardrail`, `finish`/`error`, then `[DONE]`).
- One serializer (`lib/infrastructure/ai/ui-stream.ts`) and one parser (`lib/client/ui-stream.ts`). The parser handles split multi-byte characters, unknown chunk types, a missing `[DONE]` and abort.
- The `ai` and `@ai-sdk/react` packages are **not installed**; the dependency is unapproved (ADR-005 remains Proposed). The contract is isolated so the SDK can replace the two modules later without a protocol change.

### 2.3 Workspace and learning experience

- Conversation panel on `/chat`: simulated badge, Learning/Execution controls, language and model selects, transcript, composer, status live regions, error alert with Retry/Dismiss, Clear, disclaimers and a prototype-command help block.
- Learning Mode default is labelled “Proposed default pending founder decision D-10”.
- Paid model option is visible and disabled, with an explicit explanation (D-11).
- Safe Markdown subset (fenced/inline code only, React text rendering, no raw HTML).
- Guardrails do not rewrite output: `EXECUTION_CLAIM`, `INCOMPLETE` and `EMPTY_COMPLETION` are surfaced as localized notices or errors while stored and streamed text stay identical.
- EN/FR catalogue with key parity; exercise titles, descriptions, hints, UI copy, errors and simulated replies are localized. `document.documentElement.lang` follows the workspace language and `talib_lang` persists it.
- Responsive layout verified at 390 px and desktop; long code scrolls inside its block.

### 2.4 Test suite

- **11 unit/integration files, 117 tests**: learning policy and prompt bounding, guardrails (EN/FR), i18n parity, request validation, guest cookie signing, stores and ledger, stream round-trip/parser, simulator, turn orchestration (including cancellation, replay, clear-during-stream and expiry), conversation queries, exercise catalogue.
- **21 Playwright tests**: the 12 pre-existing Phase 3 tests plus 9 conversation tests (English stream + reload restore, French UI/reply, Execution Mode, Stop, provider error, free-lane denial without fallback, clear, keyboard send + disabled paid option, mobile overflow).
- Screenshots (from a production build) in `docs/reports/assets/`:
  - `phase-04-chat-en-desktop.png`
  - `phase-04-chat-fr-desktop.png`
  - `phase-04-chat-en-mobile.png` (390 × 844)
  - `phase-04-chat-error-desktop.png` (free-lane denial)

## 3. Changes by area

| Area | Files |
|---|---|
| Learning policy | `lib/learning/{types,mode-policy,prompt-builder,guardrails,version,index}.ts` |
| Contracts and errors | `lib/contracts/chat.ts`, `lib/domain/errors.ts` |
| Configuration | `lib/config/{models,limits}.ts` |
| Application | `lib/application/{ports,validate-chat-request,send-message,conversation-queries,exercises,prototype-commands}.ts` |
| Infrastructure | `lib/infrastructure/{runtime,telemetry}.ts`, `lib/infrastructure/ai/{simulated-gateway,simulation,ui-stream}.ts`, `lib/infrastructure/memory/stores.ts` |
| Server | `lib/server/{guest-cookie,request-context}.ts` |
| Client | `lib/client/{use-conversation,ui-stream}.ts` |
| i18n | `lib/i18n/index.ts`, `lib/i18n/messages/{en,fr}.ts` |
| API | `app/api/chat/route.ts`, `app/api/chat/conversation/route.ts`, `app/api/capabilities/route.ts` |
| UI | `app/chat/{page,Notebook,ConversationPanel,MessageBody}.tsx`, `app/globals.css`, `components/exercises.ts` |
| Tests | `tests/unit/*.test.ts`, `tests/e2e/chat.spec.ts`, `vitest.config.mts`, `eslint.config.mjs` |
| Documentation | `docs/specs/CONVERSATIONAL_PROTOTYPE.md`, `docs/DESIGN_SYSTEM.md`, this report, `docs/TECHNICAL_DESIGN.md`, `docs/PROJECT_CONTEXT.md`, `docs/decisions/PHASE_02_ARCHITECTURE_DECISIONS.md`, `README.md`, `AGENTS.md` |

`package.json` contains **no new runtime dependency**. `package-lock.json` changed only to record the existing `engines` field already present in `package.json`; the extraneous AI SDK packages were pruned from `node_modules` (`npm ls ai @ai-sdk/react` → empty).

## 4. Decisions and deviations

1. **AI SDK not adopted.** Because ADR-005 is still Proposed, the UI Message Stream is implemented in-repo. This preserves the approved wire contract without adding an unapproved dependency. Adopting the SDK later should replace the serializer/parser, not add a second protocol.
2. **In-memory state is guarded.** ADR-014 is enforced by `assertLocalPrototype()`; `TALIB_DEPLOYMENT=hosted` throws before serving.
3. **Static document, client locale.** The root shell stays `lang="en"`; `/chat` reads the locale cookie server-side inside `Suspense` and the client synchronizes `<html lang>`. This avoids locale-prefixed routes and hydration mismatches.
4. **Read-only routes do not mint identity.** This corrected a cookie race found while testing reload/restore.
5. **Free-lane simulation does not consume shared quota.** `/simulate free-lane-unavailable` throws the same pre-stream denial instead of exhausting the global bucket, keeping parallel browser tests isolated.
6. **Clearing during a stream wins.** The turn does not resurrect a conversation the student already deleted.
7. **Cancellation/empty output settle conservatively.** Dispatched work may have been billed; only a provider failure with no output releases the reservation. The specification and tests state this explicitly.
8. **Lint ignores generated Playwright artefacts.** `playwright-report/` and `test-results/` are gitignored but were being linted; they are now excluded so the working tree can be validated after an E2E run.

No unresolved decision was silently approved. D-10, D-11, D-12, D-14 and all Phase 2 ADRs remain **Proposed**; the UI exposes that status where relevant.

## 5. Validation evidence

All commands were run from the repository root after the final code and documentation changes.

| Command | Result | Evidence |
|---|---|---|
| `npm run lint` | exit 0 | No output after the script line |
| `npm run typecheck` | exit 0 | `✓ Types generated successfully`; no TypeScript errors |
| `npm run test` | exit 0 | **11 files, 117 tests passed**, 2.12 s |
| `npm run build` | exit 0 | Routes: `/ ○`, `/api/capabilities ○`, `/api/chat ƒ`, `/api/chat/conversation ƒ`, `/chat ◐`, `/login ○`, `/signin ○` |
| `npm run test:e2e` | exit 0 | **21 passed (38.2 s)**, 4 workers, Chromium |
| `npm audit --audit-level=low` | exit 0 | `found 0 vulnerabilities` |
| `npm ls ai @ai-sdk/react` | clean | `-- (empty)` |

The 12 Phase 3 browser tests still pass, including the stale-hint production regression. The 9 new conversation tests pass against the same production build. No test requires credentials or network access beyond localhost.

## 6. Limitations and risks

- **No real model quality evidence.** The simulator verifies plumbing, protocol, states and policy wiring, not whether a real model teaches well in either language. Live evaluation remains separate and unauthorized (D-08/D-09).
- **In-memory only.** Restart loses conversations, guests and spend. Hosted use is explicitly blocked, but a durable adapter is required before any pilot (D-14, ADR-014).
- **Client-side locale.** The shared static shell remains `lang="en"`; the workspace updates it after hydration. Localized URLs and RTL are not supported (D-12).
- **Accessibility not audited.** Keyboard, focus, live regions and reduced motion are implemented and browser-tested in part, but there is no WCAG audit, contrast measurement or screen-reader session.
- **Prototype-only surface.** `/simulate …` commands and the simulation help block must be removed when a provider is adopted.
- **Paid lane is a disclosure, not a feature.** It is disabled by design; no billing or paid-lane path exists.
- **No history durability or cross-device continuity.** The guest cookie restores a session only while the process lives and TTLs hold.
- **Learning Mode solution boundary is unapproved.** The prompt is a proposal; behaviour with a real model, including direct solution requests and repeated difficulty, is unverified.

## 7. Status and next step

**Status: READY FOR REVIEW WITH LIMITATIONS.**

Recommended next step: founder review of this report, the [prototype specification](../specs/CONVERSATIONAL_PROTOTYPE.md) and the [design system](../DESIGN_SYSTEM.md), followed by decisions on D-10, D-11, D-12 and D-14. Do not begin provider integration, durable storage, accounts or deployment before those decisions; do not commit, push or publish without explicit authorization.
