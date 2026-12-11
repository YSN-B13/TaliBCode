# Phase 2 — Technical Design Report

| Field | Value |
|---|---|
| Phase | 2 — architecture and system design |
| Date | 11 December 2026 |
| Baseline | `6b8659629e3446a4d50007822aa346008085060d` on `main` (clean; matches `origin/main`) |
| Deliverables | [TECHNICAL_DESIGN.md](../TECHNICAL_DESIGN.md), [PHASE_02_ARCHITECTURE_DECISIONS.md](../decisions/PHASE_02_ARCHITECTURE_DECISIONS.md), this report |
| Implementation | None. No source, dependency, provider or configuration was changed. |
| Status | **READY FOR REVIEW WITH LIMITATIONS** |

---

## 1. Objective and requirement coverage

**Objective.** Produce a reviewable technical architecture and system design for TaliBCode's confirmed MVP — bilingual AI conversation and code review in Learning and Execution Modes — without implementing it.

**Addressed requirements and constraints:**

| Requirement / constraint | Coverage |
|---|---|
| FR-01 entry and identity | Existing app retained; integration points identified (§4–5, §16) |
| FR-02 learning conversation | Lifecycle, streaming, context, cancellation, duplicate submit (§6, §9, §10) |
| FR-03 dual modes | Pure policy module, matrix, prompts, EN/FR examples (§8) |
| FR-04 code input/feedback | Code-as-data, formatting, conditional guidance, injection controls (§8.5, §15) |
| FR-05 context management | Server-owned bounded history, truncation, isolation (§8.4, §9, §12) |
| FR-06 understanding checks | Optional checks, no mastery score, evaluation rubric (§8.3, §17.4) |
| FR-07 student-centered UI | Accessibility/localization constraints, E2E checks (§14.6, §17) |
| FR-08 persistent sessions | Explicitly out of MVP; ephemeral guest design, D-14 open (ADR-006) |
| FR-09 EN/FR | Locale model, catalogues, error codes, per-language evaluation (§14) |
| FR-10 project-aware tools | Excluded; trust boundary documented (§15.5) |
| FR-11 multiple models | Catalogue, two lanes, no silent paid substitution (§11) |
| FR-12 open-source readiness | License evidence only, no selection; structure and gates (§7, §16, §17) |
| Free-never-paid rule | Lane binding, explicit error, no fallback path (ADR-008, §11.2) |
| Spend under concurrency/instances/restarts | Atomic reservation ledger, sweeper, shared-store requirement (ADR-007, §13) |
| Modular monolith / separation | Layer diagram and dependency rule (§4) |
| Student-contributor clarity | Small modules, pure policy, explicit contracts (§3, §16) |
| Deterministic-test-first | Fake gateway, concurrency tests, separate evals (§17) |
| All new decisions marked Proposed | 14 ADRs, all Proposed (§19, decisions doc) |

**Explicitly not done:** no AI integration, no learning engine implementation, no endpoints, no database/auth, no defect fixes, no dependency installation, no live model calls, no commits or pushes, no Phase 3 work.

---

## 2. Work completed

1. **Verified the baseline.** Confirmed `main` at `6b86596`, clean working tree, identical to `origin/main`, and that the authoritative product/research documents exist locally.
2. **Inspected the actual application.** Read `package.json`, `next.config.ts`, `app/layout.tsx`, `app/page.tsx`, `app/chat/Notebook.tsx`, `components/exercises.ts`. Confirmed Next.js 16.4.6, React 19.3.0, TypeScript 5.9.3, Tailwind 4.3.3, npm + `package-lock.json`, scripts `dev|build|start|lint`, and no AI, API, DB, auth, test or CI infrastructure.
3. **Reviewed prior-phase evidence.** Product Vision v0.2, PRD v0.2 (FR-01–FR-12, D-01–D-15), Phase 0 assessment (including the stale-hint defect), Phase 1 research (hybrid strategy, provider/component candidates).
4. **Verified candidate technologies against primary sources.** npm registry metadata for versions/licenses/peers, AI SDK v7 documentation (chatbot streaming, `streamText`, test helpers), Next.js Route Handler docs, Cloudflare Workers AI pricing/limits/OpenAI-compatibility, OpenRouter limits, `workers-ai-provider` README, `react-markdown` README.
5. **Designed the architecture.** Layers, request lifecycle, learning policy, conversation state, API contracts, provider port and lanes, guest sessions, atomic spend accounting, i18n, threat model, repository map, test/eval strategy, reference scenario, traceability, risks and Phase 3 sequence.
6. **Recorded decisions.** 14 Proposed ADRs with alternatives and consequences; deferred founder decisions kept open.

No files outside the three deliverables were created or modified.

---

## 3. Architecture summary

TaliBCode remains a **Next.js modular monolith** with four modules:

- **Presentation** — existing landing/notebook plus an accessible conversation panel and composer.
- **Application** — one `POST /api/chat` path that validates, rate-limits, reserves budget, builds a prompt, streams, and settles.
- **Learning policy** — pure, versioned `PromptPlan` construction for Learning/Execution Modes and EN/FR, with deterministic guardrails.
- **Infrastructure** — adapters for model providers, sessions, spend ledger, rate limiting and content-free telemetry.

Key properties:

- The browser never supplies system prompts, history, model strings, prices or budgets.
- The server reports the actual lane (`free`/`paid`) and model in the first stream event.
- Free-lane requests can only use free-tier capacity; exhaustion returns an explicit error with **no paid fallback**.
- Spend is reserved atomically before inference and settled after; a single conditional update prevents concurrent overspend.
- Guest sessions are signed, HttpOnly, short-lived and clearable; no accounts, durable transcripts or content logs.
- Responses stream as NDJSON (`meta`, `text-delta`, `done`, `error`), testable without a browser or provider.
- Mode policy, language policy and provider transport are separated so each can change and be tested independently.

Diagrams included in the design: system context, layers, request sequence, learning-engine flow, turn state machine, free/paid lane decision, data flow, and test pyramid.

---

## 4. Technology recommendations

All versions are investigation evidence from the registry/docs; **none is approved or installed**.

| Area | Recommendation | Candidate version | License | Confidence |
|---|---|---|---|---|
| Framework | Retain Next.js App Router | 16.4.6 (existing) | MIT | High |
| Runtime | Node ≥ 22 if AI SDK adopted; add a pin | observed 24.22.3 | — | High on need, version TBD |
| AI orchestration | `ai` (Vercel AI SDK) behind `ChatModelGateway` | 7.1.4 | Apache-2.0 | Medium — dependency approval needed |
| UI bindings | `@ai-sdk/react` optional, wrapped | 4.0.200 | Apache-2.0 | Medium |
| Provider adapter | `@ai-sdk/openai-compatible` for OpenAI-compatible endpoints, or a custom adapter | 3.0.104 | Apache-2.0 | Medium |
| OpenRouter adapter | Only if OpenRouter is approved | 3.1.0 | Apache-2.0 | Conditional on D-11 |
| Workers AI | Use REST/OpenAI-compatible path or a custom adapter; **not** `workers-ai-provider` (deprecated) | — | — | Medium — needs spike |
| Validation | `zod` (or equivalent) | 4.6.7 | MIT | High on need |
| Markdown | `react-markdown`, no raw HTML | 10.1.0 | MIT | High |
| Unit/contract tests | `vitest` | 5.1.2 | MIT | High |
| E2E | `@playwright/test` with mocked provider | 1.66.0 | Apache-2.0 | High |
| Chat UI kit | Do **not** adopt `@assistant-ui/react` for MVP | 0.15.40 | MIT | — |

**Not selected:** any production provider account, paid plan, hosting platform, database vendor, auth provider, license, or telemetry vendor.

**Rejected approaches:** full coding-agent harness fork, microservices, browser-to-provider calls, client-supplied history, post-hoc spend counting, provider auto-routing across price tiers, raw HTML rendering.

---

## 5. Risks and limitations

### 5.1 Limitations of this phase

- **Design only.** There is no runtime evidence for latency, cost, streaming compatibility, provider behaviour, accessibility or teaching quality.
- **Provider unresolved (D-11).** Free-tier availability, pricing, limits and retention are unverified for any specific account. All numeric limits in the design are illustrative.
- **Mode boundary unresolved (D-10).** The design defines the mechanism and examples but deliberately does not fix the complete-solution policy or default.
- **Spend storage unresolved (D-14).** In-memory adapters are pilot-only; a shared transactional store is required for multi-instance. The founder must choose the deployment target.
- **No accessibility audit.** WCAG 2.2 AA is a target and test plan, not a conformance claim.
- **French quality unmeasured.** Only the evaluation plan exists.
- **Existing defects remain.** The stale hint disclosure after exercise navigation is documented in Phase 0 and was not fixed.
- **No dependency/license approval.** Versions may change; the AI SDK requires Node ≥ 22 and has no project pin.
- **Mermaid diagrams were not rendered** in this environment; syntax was reviewed manually.

### 5.2 Principal design risks

| Risk | Severity | Mitigation in design |
|---|---|---|
| Free capacity insufficient or withdrawn | High | Treat as revocable; global budget; explicit unavailable state |
| Provider silently routes to paid model | Critical | Constrain routing; report actual lane; monitor cost |
| Concurrent requests overspend | High | Atomic conditional reservation; concurrency test; fail closed |
| Restart loses ledger/session | Medium | Durable store required for pilot; expiry sweep; documented limit |
| Prompt injection in code | Medium | Code delimited as data; no tools; guardrails; evaluation |
| Serverless platform breaks streaming/state | High | Long-lived Node host; explicit deployment constraint |
| Dependency churn | Medium | Port isolation; pinning; adapter tests |
| Scope creep into tools/accounts | High | MVP boundary and phase gates retained |

### 5.3 Blockers

There are **no blockers to reviewing this design**. Implementation is blocked until the founder records D-10 (mode policy), D-11 (provider/funding/free definition) and D-14 (hosting/storage), and approves the relevant ADRs. Without D-11 in particular, no provider adapter or cost model can be finalized; without D-14, the session/ledger storage choice cannot be made.

### 5.4 Pre-existing conditions observed

- No API, provider, DB, auth, durable session, locale system, tests or CI in the repository.
- `app/layout.tsx` hardcodes `lang="en"`.
- No `engines`/`.nvmrc` runtime pin.
- Only `dev`, `build`, `start`, `lint` scripts exist.
- The stale-hint defect is reproducible per Phase 0 and remains open.

---

## 6. Founder decisions required

| ID | Decision | Blocks |
|---|---|---|
| D-08 | Pilot cohort, age eligibility, consent, retention | Privacy notice, evaluation, any data collection |
| D-09 | Success thresholds, timeline, team capacity, budget | Acceptance targets, spend caps |
| D-10 | Learning default, solution boundary, mode persistence/switching | Final prompt policy and mode UX |
| D-11 | Free/paid providers, credentials, funding, quotas | Provider adapter, free-lane definition, cost model |
| D-12 | EN/FR UI coverage and fallback | Localization scope and release criteria |
| D-13 | License, asset/dependency compatibility | Dependency adoption, public release |
| D-14 | Accounts/history, hosting, data handling | Session/ledger storage, deployment, privacy |
| D-15 | Future CLI/IDE/web form | Post-MVP architecture only |

Recommended review order: **D-10 and D-11 first**, then **D-14**, then **D-12**. Implementation that depends on these should not start before they are decided.

Additionally, the following architecture proposals need explicit approval before implementation: ADR-001 through ADR-014, the AI SDK candidate, the test tooling, and the in-memory pilot limitation.

---

## 7. Proposed Phase 3 tasks (not started)

| # | Task | Depends on | Verification |
|---|---|---|---|
| 1 | Record founder decisions and approve/reject ADRs | Founder review | Decision register updated |
| 2 | Pin Node, add `typecheck`/`test` scripts, set up Vitest | Approval | `npm run typecheck`, `npm run test` |
| 3 | Implement pure learning policy + prompts + guardrails | D-10 | Snapshot/unit tests EN/FR |
| 4 | Implement `PromptPlan` limits and history truncation | Task 3 | Boundary tests |
| 5 | Implement session store and atomic ledger ports + memory adapters | D-14 | Concurrency/idempotency tests |
| 6 | Implement `POST /api/chat` with fake gateway | Tasks 3–5 | Contract/integration tests |
| 7 | Implement one approved provider adapter and lane config | D-11 | Adapter contract test; lane test |
| 8 | Integrate conversation UI and controls | Task 6 | Component + Playwright tests |
| 9 | Add accessibility and responsive checks | Task 8 | Keyboard/E2E/audit |
| 10 | Add live evaluation set and run authorized pilot evaluation | D-08, D-09, D-11 | Per-language/mode report |
| 11 | Harden operations: budgets, kill switch, alerts, runbook | Task 7 | Drill/rollback evidence |

Each task should be a small, reviewable change with recorded evidence. No task may silently expand the MVP boundary.

---

## 8. Validation performed

| Check | Command / method | Result |
|---|---|---|
| Repository state | `git status --short`, `git log --oneline -3` | Clean tree at `6b86596`; no source changes |
| Baseline equality | compared `HEAD` with `origin/main` | Identical |
| Existing app facts | read `package.json`, `next.config.ts`, app files | Confirmed versions, scripts, npm lockfile, no AI/API/DB/tests |
| PRD traceability | read FR-01–FR-12 and D-01–D-15; mapped in §20 | All in-scope items mapped; open decisions flagged |
| Candidate versions/licenses | npm registry metadata via `npm view` (no installs) | Recorded; marked unapproved |
| Official behavior | AI SDK, Next.js, Cloudflare, OpenRouter, react-markdown docs | Used for streaming, testing, pricing/limits, safety claims |
| Document links | relative paths checked against created files | Valid |
| Code fences / Mermaid | manual review | Balanced; not rendered |
| Source/build/lint/tests | not run | Not applicable — no code changed; repository has no test suite |

**Not verified:** live provider behaviour, actual costs, streaming through a deployment platform, French output quality, accessibility conformance, or Mermaid rendering. These require implementation and/or credentials and are explicitly out of scope.

---

## 9. Status and next step

**Status: READY FOR REVIEW WITH LIMITATIONS.**

The design deliverables are complete and traceable to the PRD, and the free-lane/spend invariants are explicitly specified. Limitations are the absence of implementation evidence, unresolved provider/funding decisions (D-11), unresolved mode policy (D-10), and deployment-dependent storage (D-14).

**Next step:** founder review of the three documents, starting with the ADR approval checklist and D-10/D-11. No Phase 3 implementation should begin until the relevant decisions are recorded and the architecture proposals are approved.
