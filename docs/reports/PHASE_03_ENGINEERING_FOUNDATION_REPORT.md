# Phase 3 — Engineering foundation report

| Document information | Value |
|---|---|
| Date | 11 December 2026 |
| Phase | 3 — correct the Phase 2 architecture and establish a reproducible, testable engineering foundation |
| Baseline commit | `6b8659629e3446a4d50007822aa346008085060d` (`main`) |
| Working tree | Phase 2 and Phase 3 changes are uncommitted. Nothing was committed or pushed. |
| Overall status | **READY FOR REVIEW WITH LIMITATIONS** |

## 1. Objective and scope

Phase 3 had two jobs:

1. Correct material errors in the Phase 2 architecture (streaming protocol, spending/session model, PRD traceability and reference scenarios) while keeping all architecture ADRs **Proposed** and D-08–D-15 open.
2. Make the existing app reproducible and testable: pinned runtime, verified scripts, deterministic unit/browser tests, fixed stale-hint defect, dependency audit triage, credential-free AI streaming spike, CI, and updated documentation.

Explicitly **not** done: production AI endpoints, real model integration, credentials, billable calls, auth, persistent/durable conversations, production database, spending infrastructure, code execution, repository tools, redesign, commits, pushes or Phase 4 work.

Relevant requirement areas: FR-02 (conversation), FR-04 (code input/feedback), FR-07 (student-centered interface), FR-11 (multiple models), plus NFR reliability, security, privacy and cost. These are **design coverage only**; the product capability is still unimplemented.

## 2. What changed

### 2.1 Runtime and tooling

| Change | Detail |
|---|---|
| Node floor | `engines.node >= 22.12.0`, `engines.npm >= 10`; `.nvmrc` = `22.12.0` |
| Why 22.12 | Vitest 5.1.2 / Vite 8 require `^22.12.0 || ^24 || >=26`; Next.js needs less |
| Unit tests | Vitest `5.1.2` + Vite `8.4.2` |
| Browser tests | Playwright `1.66.0`, Chromium only |
| Type alignment | `@types/node` from `^20` to `^22.20.8` |
| Scripts | `typecheck` (`next typegen && tsc --noEmit --incremental false`), `test`, `test:watch`, `test:e2e` |
| Browser target | Playwright builds and serves the **production** app on port 3100; `PLAYWRIGHT_BASE_URL` allows testing an external server |

### 2.2 Dependency audit triage

| Step | Result |
|---|---|
| Initial audit | 2 findings: `cross-spawn` (transitive dev path via ESLint) and `minimatch` (transitive dev) |
| Exposure | Both were development-only transitive dependencies; no production runtime package was affected |
| Remediation | `npm update cross-spawn minimatch` (patched within existing major range) |
| Vitest advisories | Early Vitest 3.x candidate carried advisories in the advisory range; resolved by selecting Vitest `5.1.2` |
| Forbidden actions avoided | No `npm audit fix --force`, no major upgrades unrelated to the task, no `--omit=dev` workaround |
| Final audit | `npm audit --audit-level=low` → `found 0 vulnerabilities`, exit 0 |

Incidental within-range transitive updates: `cross-spawn 7.0.6 → 7.1.2`, `minimatch 11.0.9 → 11.0.12` (nested), `source-map-js 1.2.4 → 1.3.0`, `@types/estree` patch. No application dependency changed.

### 2.3 Stale-hint defect — test-first fix

**Defect.** After opening an exercise hint and navigating to another exercise in a **production build**, the previous `<details>` remained in the DOM, so the page could show two hints and then three on further navigation. The dev server did not reproduce it.

**Root cause.** The notebook relied on `key={exercise.id}` on the native `<details>` element to reset user-controlled open state during App Router navigation. In the production navigation path the keyed native element was appended rather than replaced; the rest of the section (including the keyed `Notes`) updated correctly.

**Fix.** Controlled disclosure in `app/chat/Notebook.tsx`: `openHintId` state derived from the current exercise id; `open={openHintId === exercise.id}`; `onToggle` updates or clears the state; the native `key` was removed from `<details>`. `Notes` remains keyed so scratchpad state still resets on exercise change.

**Regression evidence (production build, port 3100):**

| Run | Command | Result |
|---|---|---|
| Before fix (fix temporarily reverted) | `npm run test:e2e -- -g "hint disclosure" --reporter=list` | **2 failed**, exit 1. Both tests: `expect(locator('summary')).toHaveCount(1)` → `Received: 2` |
| After fix | same command | **2 passed**, exit 0 |

The two regression tests cover (a) opening a hint then navigating, and (b) closing the hint first then navigating; both assert one summary per page and correct hint content after returning.

### 2.4 Tests and CI

| File | Coverage |
|---|---|
| `tests/unit/exercises.test.ts` | 6 tests: unique ids, required content, known-id resolution, null/undefined/unknown/empty fallback, hint correctness |
| `tests/e2e/app.spec.ts` | 12 tests: landing, guest entry, exercise navigation, invalid-id fallback, notes scoping and draft clearing, two hint regressions, mobile/desktop overflow, skip link, keyboard exercise opening |
| `vitest.config.mts` | Node environment, `tests/unit/**/*.test.ts` |
| `playwright.config.ts` | Chromium, production `webServer`, CI reporters/retries, external base URL support |
| `.github/workflows/ci.yml` | `contents: read`, Node 22.12.0, `npm ci`, lint, typecheck, unit, build, browser tests; no secrets, no deployment, no billable inference |

The CI workflow was syntax- and action-reviewed locally but **has not run on GitHub**, so the workflow itself is not proven green.

### 2.5 Documentation corrections (Task A)

`docs/TECHNICAL_DESIGN.md` (now version 0.2) and `docs/decisions/PHASE_02_ARCHITECTURE_DECISIONS.md` were corrected:

- **Streaming protocol:** custom NDJSON withdrawn; AI SDK UI Message Stream via `toUIMessageStreamResponse` + `useChat` is the single protocol (ADR-005). Step-framing chunks (`start-step`/`finish-step`) are acknowledged.
- **Identity model:** guest identity, conversation identity, request identity and usage allowance are separated (ADR-006). Clearing a conversation does **not** reset allowance or rate limits.
- **Spending:** reservation lifecycle now includes `dispatched`/`unknown`, reconciliation, fail-closed accounting, provider-native units (USD micro / neurons / credits) and no blind release after dispatch (ADR-007).
- **Hosting:** durable guest/conversation/ledger storage is required for **any** hosted pilot, including a single instance; in-memory is development/simulation only (ADR-014).
- **PRD traceability:** FR-02 for conversation, FR-04 for code review, FR-11 for models/lane; FR-01 limited to entry/identity; explicit FR-05/FR-08/FR-10 exclusions.
- **Reference scenarios:** rewritten around the real catalogue (`debug` JavaScript loop, `design`, `test`) instead of a fabricated Python exercise, with free-lane failure, two guest sessions, clear-during-stream, invalid exercise and expired session.
- **README, `docs/PROJECT_CONTEXT.md`, `AGENTS.md`:** verified commands, stack, code map, test infrastructure, known limitations and Phase 3 defect lessons.

### 2.6 Credential-free AI infrastructure spike

Executed in `%LOCALAPPDATA%\Temp\opencode\ai-spike`, outside the repository, with synthetic model output only. No provider call, key or cost. Results are in `docs/research/AI_INFRASTRUCTURE_SPIKE.md`; the key findings:

- AI SDK UI stream delivered French accents, em dash and multiline fenced code intact.
- Exactly one terminal state on success, mid-stream error, 429 and abort.
- Cancellation produced `AbortError` and `null` usage — accounting must mark dispatched work `unknown`, not release it.
- 429 surfaced as a structured `APICallError` with one provider call when retries were disabled.
- The custom NDJSON alternative was feasible but required a hand-written parser and streaming UTF-8 decoder with no client consumer.

## 3. Decisions and assumptions

- Retained the Next.js modular monolith, npm and `package-lock.json`; no stack change.
- Selected exact test versions (Vitest 5.1.2, Vite 8.4.2, Playwright 1.66.0) and pinned Node 22.12.0.
- Chose controlled hint disclosure as the smallest correct fix rather than remounting the whole section.
- Treated the Phase 3 spike as **evidence for a proposed** transport, not approval of the AI SDK.
- Kept all architecture ADRs `Proposed`; no unapproved decision was promoted.
- Assumed the founder accepts development-only test dependencies in the repository, which Phase 3 explicitly authorized.

## 4. Validation evidence

All commands run from the repository root on Windows, Node `22.23.3`, npm `10.9.9`.

| Command | Outcome | Exit |
|---|---|---|
| `npm ci` | 394 packages added, `found 0 vulnerabilities` | 0 |
| `npm run lint` | No ESLint errors | 0 |
| `npm run typecheck` | `next typegen` + `tsc --noEmit` clean | 0 |
| `npm run test` | 1 file, **6 tests passed** | 0 |
| `npm run build` | Next.js 16.4.6 production build; `/`, `/chat`, `/login`, `/signin`, `/_not-found` static | 0 |
| `npm run test:e2e` (full) | **12 tests passed** in 1.5 min | 0 |
| `npm run test:e2e -- -g "hint disclosure"` before fix | **2 failed** (summary count 2) | 1 |
| `npm run test:e2e -- -g "hint disclosure"` after fix | **2 passed** | 0 |
| `npm audit --audit-level=low` | `found 0 vulnerabilities` | 0 |

The browser suite builds the app itself, so the green suite also confirms the production build after the fix.

## 5. Limitations, risks and blockers

### Open founder decisions (not resolved here)

D-08 pilot/consent/retention, D-09 success/budget/timeline, D-10 mode default and solution boundary, D-11 providers/funding, D-12 localization depth, D-13 license and assets, D-14 hosting/accounts/data, D-15 future harness form. Any AI implementation still depends on these.

### Phase limitations

- **No AI capability exists.** No route, provider, credentials, database, auth, durable conversation or mode policy is implemented.
- **No GitHub Actions run.** CI is committed locally and reviewed, but not executed; treat it as unverified until the first PR run.
- **Spike is mock-only.** Real provider usage fields, error shapes, proxy buffering and rate-limit semantics are unverified.
- **ESLint deprecation warning.** `npm ci` reports that ESLint 9.39.5 is no longer supported upstream. It is a pre-existing dev dependency; a major upgrade is out of Phase 3 scope and should be planned deliberately.
- **Interface remains English-only.** `app/layout.tsx` still hardcodes `lang="en"`; French is designed, not implemented.
- **Notes are in-memory only** and disappear on exercise change or reload.
- **No accessibility audit.** Keyboard and responsive tests exist; WCAG 2.2 AA is a target, not a claim.
- **Logo/license unresolved.** `public/Logo.svg` documented in instructions is absent; project license is D-13.
- **Large lockfile diff.** ~8.9k changed lines, mostly 84 newly added test-stack packages; 89 package versions changed, of which only a few are non-test transitive patches (see §2.2). Review should focus on `package.json` and the audit result.
- **Generated AGENTS.md blocks.** `next dev` appends its own Next.js agent-rules and feedback sections to `AGENTS.md`; they are retained as generated framework content, separate from the hand-written Phase 3 guidance.
- **Uncommitted Phase 2 docs** (`TECHNICAL_DESIGN.md`, `decisions/`, Phase 2 report) remain part of the working tree by design.

## 6. Status

**READY FOR REVIEW WITH LIMITATIONS.** Phase 3 acceptance criteria are met with the limitations above: reproducible install, verified commands, deterministic tests, fixed and regression-tested stale-hint defect, zero-vulnerability audit, corrected architecture documents, credential-free spike, and CI workflow. The AI product and all founder decisions remain out of scope and open.

## 7. Next step

Review this report, the diff and the corrected architecture documents. Decide D-08–D-15 relevant to Phase 4 before authorizing any AI implementation. If Phase 4 is approved, start with the pure learning policy and fake gateway, then guest/conversation/ledger ports; do not add a real provider until D-11 is decided and a durable store is selected for any hosted deployment.
