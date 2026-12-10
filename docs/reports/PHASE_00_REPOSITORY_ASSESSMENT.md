# Phase 0 — Repository assessment and AI-native engineering readiness

**10 December 2026 · READY FOR REVIEW WITH LIMITATIONS**

## 1. Executive summary

TaliBCode has a usable, statically rendered practice experience. Students can select three exercises, predict outcomes, reveal a hint and keep temporary notes. None of those actions contacts a model. The central release journey ends where a student would submit a question or code and receive contextual feedback. Of twelve PRD functional requirements, three have partial product or release support (FR-01, FR-07, FR-12), one has a static analogue (FR-06), and none meet all proposed criteria. Accounts are conditional and project-aware tools are deferred.

Lint, strict type checking and production compilation passed. Browser checks found stale hints from previous exercises. A full dependency audit flagged development tooling while the production-only audit reported zero. The engineering foundation can support scoped frontend work. Releasing or evaluating a learning assistant requires decisions, a service boundary and behavioral tests.

## 2. Methodology and source authority

Inspected tracked and non-ignored untracked files, route and import relationships, manifests, lockfile metadata, configs, SVG inventory, Markdown, Git status and local refs. Excluded dependency source, caches and build products from the application inventory. Installed package metadata and validation output supplied version and build evidence. Compared Git blob hashes of upstream files against working-tree bytes. Ran read-only dependency checks and exercised a local production server with synthetic inputs. No installs, fixes, commits, pushes or branch updates.

Local detached HEAD and local origin/main were both `32d81e01b0f071c8bcc27720a822f5c068fb1054`. Nine tracked files already had edits, and Notebook.tsx, exercises.ts and atlas.svg were untracked. Upstream main at assessment time was `8155aeaf962ac9eb12460a6f1c8193972b21ba2e`. **Every upstream application, asset, dependency and configuration blob matched the local working tree.** The differences were AGENTS.md and the locally absent PRD and vision. Validation therefore covers the upstream application bytes with this environment's installed dependencies. It does not establish that a fresh install succeeds. Local AGENTS.md contains only the Next-specific docs rule. Upstream AGENTS.md supplies the five engineering principles. README.md is the starter guide in both snapshots.

D-01–D-07 are confirmed. FR acceptance details, priorities, release gates and success metrics retain their proposed status. Technical design, research, roadmap and design-system documents mentioned as possible references in AGENTS.md were absent upstream. Canonical sources at the reviewed revision:

- [PRD v0.2](https://github.com/YSN-B13/TaliBCode/blob/8155aeaf962ac9eb12460a6f1c8193972b21ba2e/docs/PRD.md)
- [Product vision v0.2](https://github.com/YSN-B13/TaliBCode/blob/8155aeaf962ac9eb12460a6f1c8193972b21ba2e/docs/PRODUCT_VISION.md)
- [AI-native engineering instructions](https://github.com/YSN-B13/TaliBCode/blob/8155aeaf962ac9eb12460a6f1c8193972b21ba2e/AGENTS.md)

## 3. Current repository structure

| Path | Contents |
|---|---|
| app/ | Root layout, landing route and global stylesheet |
| app/chat/ | Route wrapper and interactive notebook |
| app/(auth)/ | Route group serving /login and /signin without a URL prefix |
| components/ | Header, Footer, VibeCodingComparison and shared exercise data |
| public/ | atlas.svg and antigravity, claude, codex, grok and opencode SVGs |
| Root tooling | npm manifest and lockfile, Next/TS/ESLint configs and .gitignore |
| Documentation | README and AGENTS locally. Upstream also contains docs/PRD.md and docs/PRODUCT_VISION.md. No test directory, CI workflow or license file in either inventory. |

## 4. Verified technology stack

| Area | Evidence and versions |
|---|---|
| Runtime | npm package talib-harness 0.1.0, private flag set. Node 24.22.3 and npm 11.19.1 observed. Lockfile v3. Next package engine >=20.9.0. |
| Application | TypeScript/TSX, CSS, JavaScript-module lint config. Next.js 16.4.6, React and react-dom 19.3.0. |
| Styling | tailwindcss and @tailwindcss/turbopack 4.3.3. Global rules and native HTML controls. daisyui 5.8.2 installed, no checked-in plugin activation or identifiable component usage. |
| Developer tools | TypeScript 5.9.3, ESLint 9.39.5, eslint-config-next 16.4.6, @types/node 20.19.43, @types/react and @types/react-dom 19.3.0. Resolved versions matched installed direct packages. |
| Server/data/AI | Framework rendering only. No application route handler, ORM, database, identity service, AI SDK or provider transport found. |
| Testing | No project test runner, scripts, fixtures, eval harness or CI definition. Python Playwright and Chromium are available in the assessment environment. |

## 5. Current architecture

RootLayout wraps all pages in a common header, main and footer. Landing and auth pages are server components. The build prerendered all four user routes. The /chat server page provides a Suspense fallback to a client component that reads the query string. Both library and notebook use the same exercise array. Snippets and hints are literal strings. A nested Notes component owns text, optional File selection and an array of text/filename entries. There is no submission beyond local state or endpoint to authorize. Next config enables cacheComponents, partialPrefetching and experimental agentFeedback. The latter is a framework development setting and supplies no student AI capability.

## 6. Existing functionality inventory

| Feature or journey | Classification | Evidence |
|---|---|---|
| Landing, learning comparison, exercise CTA and guest entry | Implemented and verified | Four pages returned HTTP 200, CTA opened the exercise, guest link opened workspace. Landing and shared components rendered. |
| Header section anchors and footer account link | Implemented but not verified end to end | Header/Footer hrefs match section IDs and login route. |
| Query-selected exercise and invalid-ID fallback | Implemented and verified | /chat?exercise=design and test transitions, unknown ID selected first exercise. |
| Single exercise hint | Partially implemented | Current authored hint opens. Switching exercises can retain other exercises’ visible hint controls. |
| Temporary notes and filename-only image reference | Implemented and verified | Empty submit disabled, text and filename displayed, exercise change cleared notes. Removal button exists in source, independently untested. |
| Loading and failure UX | Partially implemented | Suspense fallback exists. Timing unverified. No model request lifecycle. |
| Authentication | Placeholder | /login and /signin explicitly say sign-in is unavailable. Guest path works. |
| AI conversation, code review, model/language/mode selection, persistent history | Not implemented | No flow, service or storage for these capabilities. |

## 7. Product requirements traceability

Priorities are the PRD's proposed priorities. **Existing automated repository tests: none for every row.** Browser observations are supplemental evidence, not repository tests. “Notebook” refers to app/chat/Notebook.tsx, “library” to components/exercises.ts, “shell” to app/layout.tsx and components/Header.tsx and Footer.tsx. For absent features the path identifies the closest integration surface.

| ID | Requirement | Priority | Implementation | Source | Missing behavior and risk |
|---|---|---|---|---|---|
| FR-01 | Entry and identity | P0 | Partial | app/page.tsx, shell, components/VibeCodingComparison.tsx, public/ | Correct casing, comparison and workspace CTA. Official Logo.svg absent despite vision naming it. Visitors reach practice only. |
| FR-02 | Learning conversation | P0 | Not implemented | Notebook, app/chat/page.tsx | No assistant turns, rendering contract, cancellation, duplicate policy or actionable provider errors. Core journey unavailable. |
| FR-03 | Learning and Execution policies | P0 | Not implemented | Notebook, library | No active mode, intentional switch or adaptive policy. D-10 required to evaluate assistance depth. |
| FR-04 | Snippet/error input and review | P0 | Not implemented | Notebook | Textarea accepts notes. No review, diagnostic reasoning, preservation contract or verification guidance for submissions. |
| FR-05 | Current-session context and isolation | P0 | Not implemented | Notebook | Local exercise notes cannot carry assistant context. No conversation reset, truncation or isolation evidence. |
| FR-06 | Optional understanding checks | P0 | Static analogue only | library, Notebook | Authored questions invite prediction. No assistant-offered contextual check, evaluation or next-step feedback. |
| FR-07 | Student-centered interface | P0 | Partial | app/globals.css, app/page.tsx, shell, Notebook | Responsive workspace and authentic examples. Stale hints undermine relevance. Accessible chat feedback and long user-code behavior unverified. |
| FR-08 | Saved sessions/accounts | P1 conditional | Placeholder account routes, persistence absent | app/(auth)/login/page.tsx, signin/page.tsx, Notebook | No identity or session CRUD, access controls, deletion or retention. Defer until D-14. |
| FR-09 | English and French | P0 | Not implemented as bilingual capability | shell, app/page.tsx, library, Notebook | English literals only. No locale selector, catalogs, AI language handling or fallback. |
| FR-10 | Project-aware tools | Later | Not implemented, consistent with scope | Notebook, package.json | Filename reference only. No file-reading tools or execution. Future work would require a separate permission model. |
| FR-11 | Multiple free and paid models | P0 | Not implemented | package.json, Notebook | No provider, model selection, costs, quota handling or failure disclosure. Availability and funding unresolved. |
| FR-12 | Open-source preparation | P0 release prep | Partial | README.md, AGENTS.md, .gitignore, package-lock.json, public/ | Basic start guidance and ignores exist. License, safe provider configuration, asset provenance and community policy unresolved. |

**User stories and journeys.** US-01 → FR-02/03, US-02 → FR-03, US-03 → FR-04, US-04 → FR-05, US-05 → FR-06, US-06 → FR-01/07, US-07 → FR-03, US-08 → FR-11, US-09 → FR-09. The landing discovery story has working UI. None of the five conversational journeys A–E can complete. B has fixed practice examples and a hint. D and E lack the corresponding controls.

**Proposed non-functional requirements (PRD §7).** These have no assigned IDs or individual priority in the PRD. No committed tests for any. Evidence and gaps:

| Area | Status, evidence, missing validation and risk |
|---|---|
| Accessibility | Partial. Shell, labels and global focus styles exist. Full keyboard, screen-reader, contrast and WCAG 2.2 AA audit outstanding. |
| Performance | Unverified. Static build and working local navigation. No pilot workload, response latency or SLA measurements. |
| Reliability | Partial UI guards in Notebook. Provider errors, retry, cancellation and limits unimplemented. |
| Security | Partial hygiene in .gitignore and React text rendering. No AI trust boundary or verified production controls. |
| Privacy | Transient notes in Notebook. Provider disclosure, consent, retention and deletion policy absent. |
| Cost control | Unimplemented. No provider requests, usage accounting, rate limits or cost-per-session evidence. |
| Maintainability | Partial. Strict types, centralized exercise content and shared shell. No behavioral regression gates. |
| AI quality | Unimplemented. No mode/prompt module or versioned bilingual evaluation cases. Teaching quality unverified. |

PRD §§8–10 propose telemetry, student discovery, pilot evaluation and release gates. No analytics instrumentation, consent artifacts, learning rubrics, pilot results, release thresholds or signed waivers were found. Absence of candidate events is consistent with pending consent and scope. No evidence supports claims of learning gains. Advanced dashboards, editors, CLI/IDE, sandboxes and tool use are explicitly deferred.

## 8. Code quality

Strict TypeScript and framework lint presets pass. Shared exercise data, layout and the signin re-export avoid substantial duplication. No oversized component or speculative service abstraction was evident. The notebook combines query selection, exercise rendering, hints and a nested note form. Dense single-line JSX makes state transitions and accessibility relationships harder to review. Exercise URLs are built independently in the landing and notebook components. The /chat name and (auth) grouping suggest capabilities beyond their actual behavior.

Candidates for cleanup are the five unreferenced tool SVGs and daisyui. No local evidence of application use was found. Public asset URLs could have external consumers. The skip-link class list in layout.tsx still names theme utilities such as bg-panel and ring-brand without corresponding Tailwind theme declarations in globals.css. Global focus-visible styling exists. README claims that next/font loads Geist, while layout.tsx imports no font and globals.css requests Inter with Arial fallback. Confirm usage and ownership before changing any of these.

Notes reject blank input and cap text at 5,000 characters. React escapes displayed strings. Ordinary HTML list text collapses whitespace, so notes cannot stand in for formatting-preserving code review. Missing or unknown exercise IDs fall back to the first item. There is no network error handling to evaluate in the notebook.

## 9. UI/UX

The wordmark, violet accents, shared navigation and consistent layout make the four routes recognizable. Campus club, study-circle and hackathon examples invite prediction and experimentation. Atlas imagery supplies a Moroccan reference without claiming learning outcomes. Code blocks, disclosure controls and scratchpad labels distinguish examples, hints and notes. The guest notice sets accurate expectations. The scratchpad describes its lifetime and the file control labels its filename-only behavior.

The 760px media query stacks cards and notebook columns. At 390 and 1440 CSS pixels, all four routes rendered without document-width overflow in Chromium. First Tab focused the skip link. Semantic main/nav, labelled fields, aria-current, an aria-live note list and reduced-motion CSS are present. Exercise navigation nevertheless leaves stale hint controls visible, including to the accessibility tree. No complete keyboard traversal, screen-reader evaluation, zoom/long-code stress test or WCAG conformance determination. Static English copy spans templates and exercise data. Suspense supplies “Opening your exercise”; the empty scratchpad has instructions. Provider loading, error and retry states have no implementation.

## 10. Security assessment

- **Credentials and Git hygiene.** No env files or obvious credentials found in the reviewed source. A filename-only pattern scan for common credential/private-key signatures returned no matched paths. .gitignore covers .env*, *.pem, dependencies and generated outputs. This was a working-tree screen, not a full history or entropy scan. No secret values were recorded.
- **Data and access.** No identity service, restricted server resource, database, analytics or application API was found. The browser retains notes and selected file metadata in component state. Source contains no upload, persistent browser storage or raw HTML rendering of these inputs. These observations apply only to the current guest UI. Deployment logging, host configuration and external retention are unverified.
- **Dependency exposure.** Full npm audit returned 17 affected package entries, including inherited findings in lint tooling. The underlying advisories reported for cross-spawn concern Windows process invocation, and minimatch concerns cache-key weighting. The package-entry count is not a count of distinct flaws. Production-only audit returned zero. Reachability, a compatible fix and other platforms need triage. No remediation was attempted.
- **Release boundary.** No provider key handling, student authentication, session isolation or billable endpoint exists to test. Before introducing that path, define server-only credential ownership, input/rendering boundaries, isolation, retention, usage limits and explicit paid-model consent. No project license or asset-rights inventory found.

## 11. Testing and validation baseline

All project commands below ran in /workspace/TaliBCode on 10 December 2026. Dependencies were already installed. No lockfile changes, dependency installs or fixes. Build products are ignored. A clean installation and deployment were outside this run.

| Exact command | Exit | Result |
|---|---:|---|
| npm ls --depth=0 | 0 | Direct packages installed with versions in §4. |
| npm run lint | 0 | No ESLint errors or warnings. |
| ./node_modules/.bin/tsc --noEmit --incremental false | 0 | No diagnostics in this checkout with generated Next types available. |
| npm run build | 0 | Compilation and framework type checks passed. Static /, /chat, /login, /signin and framework not-found route. Build labels agentFeedback experimental. |
| npm audit --json --fetch-retries=0 | 1 | 15 critical and 2 low package entries. Includes transitive development dependencies. |
| npm audit --omit=dev --json --fetch-retries=0 | 0 | Zero reported production vulnerabilities at assessment time. |
| npm run start -- --hostname 127.0.0.1 --port 3199 | Started | Ready in 128ms. Stopped intentionally after checks. |
| Unit, integration, E2E, AI eval and CI security suites | — | No repository command, suite or workflow exists. Live AI calls unavailable and unnecessary for this assessment. |

npm printed an available-major-version notice. An exploratory version lookup using package subpath exports failed for @tailwindcss/turbopack. Reading installed manifest files directly and running npm ls resolved the inventory. No project test or install prerequisite was missing for the checks executed. Framework-generated route types are referenced by tsconfig. Registry connectivity is required to repeat the audits, whose results can change over time.

**Supplemental browser evidence.** Python Playwright drove system Chromium against the built app at 390×900 and 1440×900. Both widths passed route status/heading/overflow, guest entry, exercise selection, current hint disclosure, disabled empty note, adding text and a filename, clearing notes on switch, invalid query fallback, initial Tab focus and landing exercise CTA checks. These were inline probes with no test files added.

Two initial hint probes exited 1: a click on the generic hint opened an earlier hint, then a selector restricted to visible summaries matched two controls. Scoping the click to the selected exercise verified its hint and the other checks (exit 0). A separate probe waited 1.5 seconds after moving from Debugging to System Design and counted two visible summaries, then three after returning. This isolates a product defect from selector timing. Reproduce in the production server: enter /chat, select “Plan a study circle”, count visible “Reveal a hint” controls, then select “Find the missing name” and count again. Expected one disclosure for the current question. Cross-browser behavior and root cause remain unverified.

## 12. AI-native engineering readiness

| Principle | Evidence | Consequence for an autonomous task |
|---|---|---|
| Invest in agent context | Upstream AGENTS v0.2, PRD IDs, decisions and vision are substantive. Local instructions are stale and README is generic. | Anchor tasks to a revision and requirement, then use PROJECT_CONTEXT for entry points. |
| Slow down to speed up | Routes and shared data are simple. No approved provider/data design or mode boundaries. | Decide the request lifecycle and policy boundaries before coupling a provider to the notebook. |
| Feed agents, don't babysit them | Existing install, lint, build and local server allow independent reproduction. No scripted behavioral checks or CI. | An agent can validate rendering today. It lacks an executable definition of correct hint switching or assistant behavior. |
| Make intent explicit | D-01–D-07 constrain scope. D-08–D-15 distinguish policy choices from implementation. | Attach approved examples to each task. Resolve mode, language and cost policies before implementing dependent behavior. |
| Shift testing left | Static checks passed while a visible hint defect survived them. No mocks or model evaluations. | Add a deterministic navigation regression first. Distinguish simulated provider failure/isolation tests from bilingual educational-quality evaluations. |

## 13. Technical debt register

| Debt | Evidence | Paydown trigger |
|---|---|---|
| Documentation and checkout drift | Local agent guide and missing product docs, starter README font claim | Establish a common baseline before assigning implementation tasks (F-01). |
| Stateful notebook navigation | Visible stale hints and duplicated exercise href construction | Exercise switching regression and targeted diagnosis (F-05). |
| Verification gap | No suites for four public routes, provider behavior or evaluation | Before feature development and before pilot (F-04). |
| Maintenance noise | Dense JSX, unused-looking assets/dependency and old theme utilities | Verify references and address only when touching the relevant surface (F-09). |
| Release provenance | Missing license and official logo, undocumented asset rights | Before public open-source distribution (F-07). |

## 14. Prioritized findings

Priorities below express assessment urgency. P0 blocks the named release or decision gate, not review of this assessment. Complexity is relative: S is a localized task, M crosses several surfaces, L needs coordinated product/service work. “Required” follows confirmed scope or a named release gate. Detailed remedies are recommendations subject to approval.

| ID / priority | Finding and evidence | Impact | Recommended action | Complexity / dependencies |
|---|---|---|---|---|
| F-01 · P1 | Local AGENTS and docs differ from pinned upstream, README omits checks | Agents can implement against stale decisions | Agree on a revision and safely reconcile existing checkout changes in a separately authorized task | S / working-tree owner |
| F-02 · P0 | Required conversation, review and both mode policies absent (Notebook, package.json, FR-02–06) | No end-to-end MVP journey | Approve mode behavior and a bounded service design with session, cancellation, review and error contracts | L / D-10, D-11, D-14 |
| F-03 · P0 | Required free/paid choices and bilingual experience absent (shell, Notebook, FR-09/11) | Launch promise unfulfilled, uncontrolled cost/privacy risk if rushed | Establish feasible models, cost owner, disclosure, UI coverage and fallback, including failed free access | L / D-11, D-12, D-14 |
| F-04 · P1 | package.json, repository tree lack behavioral tests, evals and CI | Passing build overlooks student-visible failures | Define route regressions and credential-free provider fixtures; separately define EN/FR mode and review rubrics | M / approved behaviors for AI cases |
| F-05 · P1 | Reproduced stale disclosures in Notebook after exercise changes (§11) | A student can reveal a hint for the wrong question | Capture a failing navigation test, then diagnose ownership of disclosures across transitions | S–M / production-mode reproduction |
| F-06 · P1 | npm audit flags development toolchain, package-lock.json | Potential contributor/CI exposure. Production audit clean | Establish affected environments and dependency paths, then approve a compatible remediation and re-audit | M / package-owner review |
| F-07 · P1 | No project license or official Logo.svg, public/ has third-party marks (FR-01/12) | Open-source release and approved identity cannot be signed off | Obtain authoritative asset, verify rights and select license/contribution terms before distribution | M / D-13 and asset owner |
| F-08 · P2 | Partial accessibility evidence, no long-snippet/keyboard/language-switch tests (globals.css, shell, Notebook) | Barriers may reach bilingual pilot | Verify focus, zoom, contrast, code wrapping/scrolling and localized errors on core flows | M / D-12 for bilingual checks |
| F-09 · P3 | daisyui, unused-looking SVGs, stale utilities and dense JSX (§8) | Extra review effort and ambiguous conventions | Optional targeted cleanup after confirming external consumers and visual effects | S / usage verification |

## 15. Engineering readiness scores

Scale: 0 absent, 1 rudimentary, 2 partial, 3 usable for current prototype, 4 verified for release scope, 5 sustained by repeatable operational evidence. Scores describe repository evidence, not hosting or team performance.

| Dimension | /5 | Basis |
|---|---:|---|
| Project architecture | 2 | Clear App Router/client split and reusable data, no conversation or provider boundary. |
| Code quality | 3 | Strict types and lint pass, limited duplication, dense JSX and reproduced stale-hint behavior. |
| Documentation | 3 | Upstream PRD and policies are detailed; checkout drift, starter setup and absent technical design reduce usability. |
| Developer experience | 3 | Installed dependencies support a fast local lint/build/start loop. No runtime pin, named typecheck or behavior suite. |
| Testing infrastructure | 1 | Compiler, lint and build available. No project-owned behavioral, integration or AI checks. |
| Security | 2 | Limited data exposure and ignore rules, production-only audit clean; full audit flags tooling and future trust controls are undefined. Deployment posture unverified. |
| UI/UX consistency | 3 | Shared brand shell, tokens and responsive guest routes. Stale hints and missing official logo. |
| Accessibility | 2 | Labelled controls, focus treatment, skip link and viewport checks. End-to-end assistive technology use unverified. |
| Product alignment | 2 | Learning exercises match pedagogy and student context, but core assistant, review, modes and French absent. |
| AI agent context | 3 | Upstream instructions and PRD IDs provide detailed direction. Local snapshot lacks that guidance before this report. |
| Agent autonomy | 2 | Can inspect, build and reproduce frontend behavior. No automated behavioral oracle or policy fixtures. |
| Release readiness | 1 | Buildable prototype. Required assistant workflows, licensing and pilot evidence outstanding. |

## 16. Risks and blockers

**MVP release:** FR-02–05, FR-09 and FR-11 lack a working student journey. Mode defaults, model availability/funding and data handling have no approved operational contract. **Pilot:** consent, retention, thresholds and bilingual quality remain open. No learning outcome can be inferred from exercise completion. **Open-source release:** licensing and asset provenance remain unresolved. **Assessment limitations:** clean install, deployed controls, historical secret audit, formal accessibility assessment, real-provider behavior and pilot outcomes are unverified. No evidence requires building an editor, terminal or persistent accounts to unblock the assessment.

## 17. Questions requiring founder decisions

| PRD ID | Decision and consequence |
|---|---|
| D-08 | Which cohort, experience level, age eligibility, consent and retention rules govern the pilot? Needed before collecting student evidence. |
| D-09 | Which outcomes, thresholds, capacity, budget and timeline define success? Needed for release/pilot gates. |
| D-10 | Which mode starts a session, when may Learning Mode give full solutions, and what persists on switching? Needed for FR-03 examples. |
| D-11 | Which free/paid providers are viable, who owns credentials and costs, and what quotas/disclosures apply? Needed for FR-11. |
| D-12 | Which UI and response surfaces must be bilingual and what fallback is acceptable? Needed for FR-09 acceptance. |
| D-13 | Which license, asset rights and contribution policy are approved? Where is the authoritative Logo.svg? Needed for public release. |
| D-14 | Does the pilot require accounts or history? What hosting, disclosure, isolation and deletion rules apply? Needed before retaining student submissions. |
| D-15 | Which future harness form merits investigation after the MVP? Defer this decision for the conversational release. |

## 18. Recommended next steps

1. Establish one working revision for future tasks while preserving local edits. Confirm the pinned PRD, AGENTS and ownership of the missing brand asset.
2. Settle D-10 through D-12 and the relevant privacy/hosting portions of D-08 and D-14. Specify representative bilingual question, review, mode-switch and failure cases.
3. Review a minimal conversation/review design covering server-held credentials, context isolation, cost limits, safe output and explicit provider failure. Attach proposed acceptance criteria to FR IDs.
4. Establish deterministic local feedback, beginning with the stale-hint regression and representative provider fixtures. Define separate real-model quality rubrics and cost authorization.
5. Triage the development advisories and define license, asset and pilot release gates before distribution.

**Next-phase objective for approval:** produce a feasible, testable technical design for one bilingual conversation-and-code-review journey across both modes and model access classes. This assessment concludes Phase 0.
