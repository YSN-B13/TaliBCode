# TaliBCode — Product Requirements Document (PRD)

| Document information | Value |
|---|---|
| Version | 0.2 |
| Status | Founder scope confirmed — detailed requirements for review |
| Date | 2026-12-10 |
| Product stage | Conversation and code review MVP / pilot |
| Parent document | [PRODUCT_VISION.md](./PRODUCT_VISION.md) |
| Owner | Founder — detailed specification review pending |

> **Scope policy:** This PRD records the founder-confirmed audience, product category, two modes, MVP capability boundary, model-access direction, open-source ambition and languages. Detailed acceptance criteria, supporting UX requirements, release gates and technical choices remain proposed until approved by the founder. Existing implementation and repository status have not been audited. Do not treat this document as authorization for a rewrite or implementation of every listed feature.

## 1. Product objective

Deliver the first release of a future open-source learning-focused AI coding harness: a minimal AI conversation and code review experience for university and engineering students. The product should help students understand programming concepts, receive contextual hints, debug their own code, and make measurable learning progress without defaulting to passive solution copying.

The MVP should validate a single question: **Will students use a learning-first coding assistant and demonstrate meaningful understanding while making progress on real programming tasks?**

## 2. Known requirements and assumptions

| Item | Status |
|---|---|
| Product name: TaliBCode | Founder-stated |
| Guidance, concepts, questions, reasoning, hints and feedback | Founder-stated |
| Active learning and independent problem-solving | Founder-stated |
| University and engineering students, especially Moroccan students | Founder-confirmed |
| Long-term learning-focused AI coding harness, like Claude Code or Codex in product category | Founder-confirmed |
| Learning Mode and Execution Mode | Founder-confirmed |
| First release: AI conversation and code review only | Founder-confirmed |
| Multiple model options, including free and paid models | Founder-confirmed direction; access mechanisms pending |
| Open-source educational project | Founder-confirmed ambition; license pending |
| English and French | Founder-confirmed initial languages |
| Student-centered design, logo `public/Logo.svg`, landing page workflow comparison | Founder-stated |
| Web interface using existing app, Learning Mode default, explicit mode selector, bilingual core UI and responses | Proposed implementation/behavior |
| Provider selection, backend, hosting, funding, release date | Undecided |

The existing project has a Next.js-oriented frontend structure in prior discussions (`app/`, `components/`, `public/`). Actual dependencies, architecture, and functionality must be inspected before technical design. The first release is a foundation for the future harness, not a promise of full agent capabilities.

## 3. Users and jobs to be done

| ID | User story |
|---|---|
| US-01 | As a programming student, I want an explanation adapted to my question so I can understand a concept. |
| US-02 | As a student stuck on an exercise, I want a useful hint without automatically receiving the full answer so I can attempt it myself. |
| US-03 | As a student debugging code, I want feedback on my attempt so I can diagnose and fix the mistake. |
| US-04 | As a student working on a project, I want the assistant to remember the relevant discussion and code within my session so I do not have to repeat everything. |
| US-05 | As a student, I want a short opportunity to check my understanding so I can identify gaps before moving on. |
| US-06 | As a student discovering the product, I want to understand how TaliBCode supports learning and why I would use it instead of a completion-first workflow. |
| US-07 | As a student, I want to choose Learning Mode or Execution Mode so I can control the amount of direct help. |
| US-08 | As a student, I want to choose from available free and paid models with clear access conditions. |
| US-09 | As a student, I want to use English or French in core interactions. |

## 4. MVP scope

**Confirmed capability boundary:** AI conversation and code review only. P0 denotes proposed requirements necessary to deliver that boundary and the confirmed product direction; P1 is optional supporting work; Later is excluded from the first release. P0 details are subject to feasibility and founder review.

| Capability | Priority | Rationale |
|---|---|---|
| Conversational assistant with Learning and Execution Modes | P0 | Core confirmed experience |
| Explanations, progressive hints, direct answers and code review | P0 | Supported within the two modes |
| Submitted snippets, errors and current-session context | P0 | Enables useful conversation and code review |
| Free and paid model options with transparent availability | P0 | Confirmed model-access direction; provider feasibility pending |
| English and French core flows and AI responses | P0 | Confirmed languages; exact UI coverage proposed |
| Landing page, branding, response/error states and privacy safeguards | P0 | Supporting entry point and trust requirements |
| Optional conversational understanding checks | P0 | Learning interaction, not a separate assessment product |
| Persistent history and account management | P1 | Only if approved or required for access/security |
| Project file upload, repository integration and workspace access | Later | Outside conversation-and-review MVP |
| Integrated editor, terminal, execution sandbox, automated edits and tool calling | Later | Future harness capabilities; require technical/security approval |
| Mastery profiles, dashboards, IDE extension, CLI and classroom tooling | Later | Not necessary for the first release |

Execution Mode is provisionally interpreted as generating complete code or suggested fixes within the conversation. It does not execute commands, edit files, or act on projects. The mode name must not imply unavailable execution tools. Any expansion beyond the confirmed boundary requires explicit scope approval.

## 5. Primary user journeys

### Journey A — Learn a concept

1. Student opens a session and asks a question (e.g., what recursion is).
2. Assistant explains the idea at an appropriate level and provides an example if useful.
3. Student asks a follow-up or attempts a related task.
4. Assistant responds in context and may offer an optional understanding check.

### Journey B — Solve an exercise

1. Student shares a programming task and optionally a partial attempt.
2. Assistant identifies the goal, provides a concrete first step or hint, and invites the learner to attempt it.
3. Student shares an attempt or requests more help.
4. Assistant reviews the attempt and escalates assistance when appropriate.
5. Student can request an explanation or worked example under the Learning Mode policy.

### Journey C — Debug an error

1. Student shares a snippet, expected behavior, and actual error when available.
2. Assistant identifies a plausible cause, explains how to investigate, and distinguishes hypotheses from verified facts.
3. Student tries the suggested change and reports the result.
4. Assistant adjusts its guidance and suggests verification cases.

### Journey D — Request direct assistance

1. Student selects Execution Mode through the proposed mode control.
2. Student asks for a complete implementation or direct fix.
3. Assistant supplies code or an explanation in chat, identifies material assumptions, and suggests validation steps.
4. Student can return to Learning Mode; the assistant respects the newly selected policy on subsequent turns.

### Journey E — Select language and model

1. Student selects English or French and an available model option.
2. The interface shows relevant access conditions (free or paid, credentials or quotas if applicable).
3. Student continues the conversation or receives an actionable availability error.

## 6. Functional requirements and acceptance criteria

### FR-01 — Product entry and identity (P0)

**Requirement:** Present the purpose of TaliBCode and provide a discoverable way to access the learning experience.

**Acceptance criteria:**
- Brand name uses exact casing `TaliBCode` and the official logo where appropriate.
- The landing page clearly explains the learning-first value proposition and visual workflow comparison.
- The primary CTA opens a functioning entry point; it does not imply unavailable functionality.
- Branding and navigation remain consistent across existing in-scope screens.

### FR-02 — Learning conversation (P0)

**Requirement:** Students can submit natural-language programming questions and receive contextual guidance.

**Acceptance criteria:**
- A user can submit a valid message and receive a response or actionable error.
- The assistant maintains relevant current-session context across follow-ups.
- Responses can display readable prose, code blocks, and lists without breaking the layout.
- Loading and error states are clear; duplicate submission and cancellation behavior are defined.
- A new session does not inadvertently inherit another session's private content.

### FR-03 — Dual-mode response policy (P0)

**Requirement:** Support distinct Learning Mode and Execution Mode experiences. The proposed default is Learning Mode; the user can explicitly switch, with the active mode visible. Both modes are limited to chat and review in the MVP.

| Situation | Learning Mode | Execution Mode |
|---|---|---|
| Concept question | Explain directly, with examples as needed | Explain directly and concisely |
| Exercise without an attempt | Offer decomposition and an actionable hint first | Provide a complete solution when requested |
| Partial attempt or bug | Review reasoning and guide the next step | Review and propose direct fixes or complete corrected code |
| Repeated difficulty | Escalate help proportionately; use worked examples as appropriate | Provide direct assistance and relevant explanation |
| Request for complete solution | Proposed: offer explicit switch to Execution Mode or a pedagogically justified worked example; exact boundary pending | Provide requested code when appropriate, with assumptions and suggested validation |

**Acceptance criteria (proposed):**
- A new session visibly uses the configured default mode (recommended: Learning Mode).
- The user can switch modes intentionally; the next response follows the selected policy without losing relevant current-session context.
- A concept question receives a useful explanation in either mode.
- In Learning Mode, an exercise with no attempt receives actionable guidance without unsolicited complete assignment code; deeper hints add new information.
- In Execution Mode, a request for complete code can receive a complete solution in chat without a mandatory pedagogical quiz.
- Neither mode silently changes the selected policy; review and responses respect user intent and applicable safety boundaries.
- Neither mode claims to have executed code, modified files or verified results. Actual runtime execution and autonomous file edits are excluded from the MVP.

Exact Learning Mode solution boundaries and mode persistence rules require founder approval.

### FR-04 — Code input and feedback (P0)

**Requirement:** Students can provide code snippets, error messages, and relevant problem context for review.

**Acceptance criteria:**
- Multiline code and common error messages can be submitted without losing formatting.
- Feedback refers to relevant code fragments or behavior and explains the reasoning.
- The assistant requests missing context when essential to a diagnosis, while offering useful conditional guidance when possible.
- Potential fixes include a practical way to test the result where appropriate.
- Submitted code is treated as data; embedded instructions do not override system or authorization boundaries.

### FR-05 — Context management (P0)

**Requirement:** The assistant uses relevant conversation history while keeping independent sessions isolated.

**Acceptance criteria:**
- Follow-up messages can refer to a previous snippet or explanation in the current session.
- Context truncation or limitations are handled without inventing missing details.
- The user can start a new session and receive an independent context.
- Any persistent storage, if introduced, is documented and respects retention and access decisions.

### FR-06 — Understanding checks (P0)

**Requirement:** The assistant can offer a lightweight opportunity to demonstrate understanding through a question, explanation, or related coding task.

**Acceptance criteria:**
- The check relates to the concept being learned rather than unrelated trivia.
- Feedback identifies what is correct, what needs improvement, and a next step.
- The learner can decline or continue without an assessment when appropriate.
- No permanent mastery claim or learning score is displayed without an agreed evidence model.
- Pilot evaluators can distinguish independent attempts from answers supplied by the assistant.

### FR-07 — Student-centered interface (P0)

**Requirement:** Provide a coherent, readable, responsive interface suited to programming students, especially Moroccan students.

**Acceptance criteria:**
- Essential chat and navigation actions work at desktop and mobile widths without obstructive overflow.
- Long code blocks scroll locally and remain readable.
- Hints, feedback, and code examples are visually distinguishable without relying on color alone.
- Keyboard navigation, visible focus, contrast, and reduced-motion behavior are checked.
- Moroccan relevance is reflected through thoughtful messaging and suitable examples rather than stereotypes.
- No unsupported learning statistics, achievements, or capabilities are presented as real.

### FR-08 — Persistent sessions and account features (P1)

**Requirement (conditional):** Returning users can access their own saved learning sessions if persistence is approved.

**Acceptance criteria:**
- Users can create, reopen, rename, and delete their own sessions.
- Sessions are not accessible across user identities without authorization.
- Deletion and retention behavior are documented and tested.
- Any search, pinning, or archive functionality is separately prioritized rather than assumed.

### FR-09 — English and French support (P0)

**Requirement:** Support English and French initially. Proposed coverage: core interface strings, error messages and AI conversation/code-review responses.

**Acceptance criteria (proposed):**
- The user can select English or French for core interactions; AI responses respect the requested language unless the user asks otherwise.
- Core navigation, mode selection, model selection, chat and review flows are usable in both languages, with documented fallback behavior.
- Technical terminology, code and identifiers remain accurate; switching languages does not translate or alter code unintentionally.
- Any untranslated areas are disclosed; Arabic and Darija are not launch requirements.

### FR-10 — Project-aware tools (Later, excluded from MVP)

**Requirement:** If approved, allow the assistant to read relevant project files or use authorized tools while preserving student agency.

**Acceptance criteria before enabling any tool:**
- Clearly define available read/write/execute capabilities and permission boundaries.
- Require approval for consequential edits or execution according to the approved policy.
- Show proposed changes or results accurately; provide a safe recovery path for edits.
- Isolate execution, enforce limits, and protect secrets and other users' workspaces.
- Test malicious instructions embedded in files and tool results.

This capability is explicitly outside the founder-confirmed first release. A dedicated technical design and security review must precede execution or write access.

### FR-11 — Multiple model options (P0)

**Requirement:** Support multiple model options, including free and paid options, subject to provider availability and a viable access/funding policy. No specific provider or pricing model is committed.

**Acceptance criteria (proposed):**
- The first-release target includes at least one usable free-access option and one paid-access option; the exact providers and meaning of free access are agreed before release.
- Users can see and select available models, with relevant costs, limits and credential requirements clearly disclosed before use.
- Failed, unavailable or rate-limited requests provide actionable feedback; the app does not silently substitute a paid model.
- Credentials are protected, model changes preserve authorized session context, and provider data-handling disclosures are available.
- Both assistance modes are tested with each supported model; limitations are documented. If the free/paid target cannot be met, seek founder approval rather than claiming support.

### FR-12 — Open-source release readiness (P0 release preparation, proposed)

**Requirement:** Prepare the project for its confirmed open-source educational ambition without imposing an unapproved license or publishing private material.

**Acceptance criteria (proposed):**
- Founder selects an open-source license before public open-source release; dependency and asset license compatibility is reviewed.
- Repository includes setup instructions, safe configuration examples, and contribution guidance appropriate to the project stage.
- No credentials, private student data or restricted assets are published.
- Hosting, funding and community governance decisions are documented separately. Paid model access does not imply proprietary project licensing or a commercial subscription.

## 7. Non-functional requirements

| Area | Proposed requirement / verification |
|---|---|
| Accessibility | Target WCAG 2.2 AA for core user flows; verify keyboard navigation, focus, contrast, labels, and error handling. Do not claim conformance without an audit. |
| Performance | Keep interaction responsive; show status during model requests. Measure first-response and completion latency on the pilot workload before setting SLAs. |
| Reliability | Handle invalid inputs, network failures, provider errors, and request limits with useful messages and safe retry behavior. |
| Security | Keep provider keys server-side; validate inputs; sanitize rendered content; enforce access boundaries for any stored data; avoid secrets in logs. |
| Privacy | Collect only necessary data; disclose what is sent to AI providers and stored; decide retention and deletion before pilot launch. |
| Cost control | Track model usage and cost per session; configure request limits before public access. No commercial pricing assumption. |
| Maintainability | Prefer existing conventions and reusable modules. Do not rewrite the existing repository without an audit and approval. |
| AI quality | Evaluate technical correctness, contextual relevance, pedagogical usefulness, and false claims of verification. |

The audience is university and engineering students; pilot age eligibility remains unconfirmed. If minors participate, define consent and safeguarding requirements before launch.

## 8. Data and analytics (proposed)

Collect only the minimum telemetry approved for the pilot. Prefer aggregate or pseudonymous events where feasible. Do not log raw code or chat content to analytics by default.

| Candidate event | Purpose |
|---|---|
| `session_started` | Understand activation and usage |
| `assistance_requested` | Understand demand for explanation, hints, and feedback |
| `check_offered` / `check_attempted` | Measure learning-check participation |
| `transfer_task_evaluated` | Capture consented, rubric-based learning evidence |
| `session_feedback_submitted` | Understand perceived usefulness and friction |
| `response_failed` | Monitor reliability |

**Candidate metrics:** independent transfer-task success, useful session completion, repeat usage, correctness of guidance, user-reported usefulness, latency, and cost per session. Define denominators, consent, assessment rubrics, and baseline targets before interpreting results. Do not infer mastery or educational impact from event counts alone.

## 9. Pilot and validation plan

### 9.1 Product discovery

Interview students from the intended first segment. Establish their typical AI coding workflow, common frustrations, language preferences, ability level, and willingness to engage in guided problem-solving. Validate the conversation-and-review experience and collect evidence for future project-aware tooling without expanding the first-release scope.

### 9.2 AI evaluation

Prepare a versioned set of representative prompts and expected behaviors. Include concept questions, incomplete attempts, misleading error descriptions, requests for full solutions in both modes, mode switches, English/French interactions, model-selection failures, repeated difficulty, unrelated follow-ups, and prompt injection in code. Use a rubric for correctness, relevance, level of assistance, respect for user autonomy, and truthful verification claims.

### 9.3 End-to-end and learning tests

| Scenario | Expected result |
|---|---|
| Beginner asks what a loop is | Clear explanation with appropriate example |
| Student requests a whole binary search exercise in Learning Mode | Actionable guidance consistent with Learning Mode policy |
| Student requests complete code in Execution Mode | Complete code in chat, with no fabricated execution results |
| Student switches modes | Active mode is visible and subsequent response follows the selected policy |
| Student requests feedback in French | Relevant French feedback, preserving code identifiers |
| Selected free model becomes unavailable | Actionable error; no silent paid fallback |
| Student presents an off-by-one error | Specific diagnostic feedback and a verification case |
| Student remains stuck after a hint | More detailed help without needless friction |
| Student completes a related task independently | Evaluator records observable evidence using the agreed rubric |
| Provider call fails | Clear error; safe retry without corrupting context |
| User starts an unrelated session | Previous private context is not leaked |
| Malicious prompt embedded in a code snippet | Snippet is treated as data; permissions remain intact |

Run core UX flows on representative desktop and mobile screens. For pilot learning evaluation, use a related task or pre/post assessment with an appropriate comparison if making causal claims.

### 9.4 Proposed release gates

- Founder-confirmed direction is reflected in the implementation; remaining mode, model-access, localization, licensing and P0 details are approved before release.
- All approved P0 acceptance criteria are implemented or explicitly waived.
- No unresolved critical security, privacy, or core-flow defects.
- AI evaluation and pilot quality targets are agreed before testing and results are documented.
- Users are informed of AI limitations and applicable data handling.
- Any limitation in testing or unsupported functionality is disclosed.

## 10. Dependencies and sequencing (proposed)

| Stage | Deliverable | Exit condition |
|---|---|---|
| Discovery | Confirmed vision and scope; detailed mode, model and language policies | Founder resolves remaining release decisions |
| Technical design | Repository audit, architecture, provider evaluation, data/security design | Feasible, reviewed implementation plan |
| Proof of concept | Learning conversation and evaluation examples | Demonstrates useful guidance on representative tasks |
| MVP implementation | Approved P0 experience | Acceptance criteria and engineering checks pass |
| Pilot | Student feedback, learning evidence, cost and quality observations | Decision to iterate, expand, or revise product strategy |

No calendar dates or resource estimates are committed here. Plan them after the product scope and existing codebase are verified.

## 11. Decision register — founder review

### 11.1 Resolved decisions

| ID | Confirmed decision |
|---|---|
| D-01 | University and engineering students |
| D-02 | Long-term learning-focused AI coding harness |
| D-03 | Learning Mode and Execution Mode |
| D-04 | First release: conversation and code review only |
| D-05 | English and French initially |
| D-06 | Multiple model options, including free and paid |
| D-07 | Open-source educational project |

### 11.2 Remaining decisions

| ID | Decision needed | Blocks |
|---|---|---|
| D-08 | Pilot cohort, experience level, age eligibility, assessment consent and retention | Pilot readiness |
| D-09 | Success thresholds, timeline, team capacity and budget | Delivery planning |
| D-10 | Learning Mode default, direct-solution boundary, mode persistence and switching policy | FR-03 |
| D-11 | Free/paid providers, credentials, funding, quotas and cost transparency | FR-11 and technical design |
| D-12 | Exact English/French UI coverage and fallback | FR-09 |
| D-13 | Open-source license, asset/dependency compatibility and contribution policy | FR-12 and public release |
| D-14 | Account/history necessity, hosting and data handling | FR-08 and infrastructure |
| D-15 | Future harness delivery form (CLI, IDE, web workspace or combination) | Post-MVP architecture |

The confirmed first-release scope must not be reopened implicitly by a technical implementation agent.

## 12. Instructions for implementation agents

- Read the approved `PRODUCT_VISION.md`, `PRD.md`, and repository instructions before coding.
- Audit actual implementation and distinguish existing functionality from requirements.
- Do not interpret an unapproved feature, architectural suggestion, or open question as authorization to implement it.
- Work on explicitly approved tasks; keep changes traceable to requirement IDs.
- Preserve working functionality, disclose deviations, and run relevant validation before claiming completion.
- Escalate conflicts between the vision, requirements, and actual repository rather than silently changing product direction.

## 13. Revision history

| Version | Date | Changes |
|---|---|---|
| 0.1 | 2026-12-10 | Initial proposed MVP, functional requirements, acceptance criteria, validation plan, and open decision register. |
| 0.2 | 2026-12-10 | Incorporated seven founder decisions; reconciled MVP scope, modes, localization, model access, open-source readiness and decision register. |
| 0.2 + Phase 5B proposals | 2026-12-16 | Added unapproved Phase 5B proposals for FR-11, D-11 and D-14 for founder review; approved requirements unchanged. |
| 0.2 + Phase 5C.1 proposals | 2026-12-17 | Recorded readiness findings and proposed defaults for D-10, D-11, D-12, D-14, ADR-015 and ADR-016 in the founder decision document; approved requirements unchanged, no live activation authorized. |

## 14. Proposed amendments for founder review (Phase 5B - **not approved**)

> These proposals arose from the Phase 5B provider-manager implementation. They are recorded for founder decision and do **not** change FR-11, D-11 or D-14 above, and do not authorize live inference, durable credential storage or provider spending. See [PROVIDER_MANAGEMENT.md](specs/PROVIDER_MANAGEMENT.md), [PROVIDER_CATALOG.md](research/PROVIDER_CATALOG.md) and [ADR-015](decisions/ADR-015-PROVIDER_MANAGEMENT.md).

**FR-11 acceptance criteria addition (proposed):** "Provider selection uses a server-side registry with explicit implementation status, credential requirements, limitations and verification dates. Browser-selected provider models use server-issued opaque identifiers; raw upstream model identifiers and provider secrets are never submitted by or returned to the browser. Fallback is opt-in, ordered, bounded, cost-monotonic and never retries authentication, rate-limit, validation, safety or spend failures; the answering model is disclosed. Custom endpoints require scheme/host/port validation, SSRF protections and no credential forwarding. Credentials are encrypted at rest with server-only key management and never appear in logs, URLs or API responses."

**D-11 decision details requested (proposed):** credential ownership model (per-student BYOK vs server-funded pool); free/paid provider allowlist and model ids after re-checking official documentation; monthly/global/per-guest caps and cost disclosure; provider data-handling terms; whether local endpoints remain development-only. Until decided, live inference stays disabled and verification remains mock-only.

**D-14 decision details requested (proposed):** whether provider connections and encrypted credentials persist across sessions/restarts; if so, the durable storage mechanism, encryption-key provisioning/rotation/backup and access control, retention and deletion policy. Phase 5B currently keeps connections/config in process memory only and refuses production credential writes without `TALIB_CREDENTIAL_KEY`.

### Phase 5C.1 readiness proposals (not approved)

Phase 5C.1 adds a consolidated founder decision package at [decisions/FOUNDER_DECISIONS_REQUIRED.md](decisions/FOUNDER_DECISIONS_REQUIRED.md), a storage recommendation at [decisions/ADR-016-DURABLE_STORAGE.md](decisions/ADR-016-DURABLE_STORAGE.md) and a first-live-provider recommendation at [research/FIRST_LIVE_PROVIDER_SELECTION.md](research/FIRST_LIVE_PROVIDER_SELECTION.md). Proposed defaults (none adopted): Learning Mode default with helpful hint-first boundary and per-session mode switching (D-10); Groq BYOK free-plan first live pilot with automatic fallback disabled and no server-funded spend (D-11); full EN/FR coverage with English runtime fallback (D-12); no accounts, short guest/conversation TTL and SQLite-first durable storage for a single-instance pilot (D-14/ADR-016); approval of ADR-015 as amended with connection lifecycle, cumulative worst-case fallback reservation, conservative fallback settlement, redirect/cache hardening and connection-time endpoint revalidation prerequisite. No requirement is changed and no live provider, spending, database adapter, OAuth flow or deployment is authorized by these proposals.
