# TaliBCode project context

**Baseline, 14 December 2026.** TaliBCode aims to help university and engineering students, particularly Moroccan students, explain, debug and improve their own code. The first release is scoped to AI conversation and code review in Learning and Execution Modes, in English and French, with free and paid model options. The current application is a guest exercise notebook plus a local, deterministic **simulated** conversational tutor; no real model is called.

The verified repository baseline for Phase 3 was commit `6b8659629e3446a4d50007822aa346008085060d` on `main`. Phase 2–5A changes are uncommitted working-tree changes on top of that commit. Phase 4 implemented the conversational prototype against the design; Phase 5A adds provider integration code behind fail-closed approval gates, deterministic bilingual evaluations and workspace hardening, without calling a real model. Phase 2 decisions remain **Proposed**, AI SDK adoption is **not approved**, and founder decisions D-08–D-15 remain open.

## Start here

- [Product vision v0.2](PRODUCT_VISION.md)
- [PRD v0.2 and D-08–D-15](PRD.md)
- [Technical design](TECHNICAL_DESIGN.md)
- [Design system](DESIGN_SYSTEM.md)
- [Conversational prototype specification](specs/CONVERSATIONAL_PROTOTYPE.md)
- [Phase 2 architecture decisions](decisions/PHASE_02_ARCHITECTURE_DECISIONS.md)
- [Phase 0 assessment](reports/PHASE_00_REPOSITORY_ASSESSMENT.md)
- [Phase 1 research](reports/PHASE_01_RESEARCH_REPORT.md)
- [Phase 2 technical design report](reports/PHASE_02_TECHNICAL_DESIGN_REPORT.md)
- [Phase 3 engineering foundation report](reports/PHASE_03_ENGINEERING_FOUNDATION_REPORT.md)
- [Phase 4 conversational prototype report](reports/PHASE_04_CONVERSATIONAL_PROTOTYPE_REPORT.md)
- [Phase 5A AI integration report](reports/PHASE_05_AI_INTEGRATION_REPORT.md)
- [AI behaviour evaluations](../evals/README.md)
- [AI infrastructure spike](research/AI_INFRASTRUCTURE_SPIKE.md)

## Verified stack

| Area | Version / choice |
|---|---|
| Framework | Next.js 16.4.6 (App Router, Turbopack) |
| UI | React and React DOM 19.3.0 |
| Language | TypeScript 5.9.3, `strict: true` |
| Styling | Tailwind CSS 4.3.3 with `@tailwindcss/turbopack` 4.3.3 |
| Lint | ESLint 9.39.5 with `eslint-config-next` 16.4.6 |
| Unit tests | Vitest 5.1.2 with Vite 8.4.2 |
| Browser tests | Playwright 1.66.0 (Chromium) |
| Runtime target | Node.js >= 22.12.0 (`.nvmrc`: 22.12.0) |
| Package manager | npm >= 10, lockfile v3, `npm ci` |

The current development machine ran Node 22.23.3 and npm 10.9.9. Vitest 5 requires Node `^22.12.0 || ^24 || >=26`, which is the reason for the project's Node floor. Next.js itself requires a lower version; the floor is set by the test toolchain.

## Code map

| Path | Responsibility |
|---|---|
| `app/layout.tsx`, `app/globals.css` | English document shell, metadata, skip link, shared header/main/footer, dark theme and responsive layout. The chat page synchronizes `document.documentElement.lang` client-side. |
| `app/page.tsx`, `components/{Header,Footer,VibeCodingComparison}.tsx` | Landing page, navigation, practice library and learning-workflow comparison |
| `components/exercises.ts` | Typed catalogue of three static exercises with localized copy, `getExercise` and `findExercise` |
| `app/chat/page.tsx`, `app/chat/Notebook.tsx` | Cookie-backed locale at the Suspense boundary, exercise selection, controlled hint disclosure, localized scratchpad and conversation panel. Notes use React state and clear on exercise change. |
| `app/api/chat/route.ts`, `app/api/chat/conversation/route.ts`, `app/api/capabilities/route.ts` | Streamed turn endpoint, committed-conversation read/clear, and public capability catalogue |
| `lib/learning/` | Pure, versioned Learning/Execution policy, prompt builder, bounded history, guardrails |
| `lib/application/` | Strict validation, turn lifecycle and budget settlement, conversation queries, ports, prototype commands |
| `lib/infrastructure/` | Deterministic simulated gateway, inactive provider adapter with fail-closed configuration gates, in-memory stores/ledger, telemetry, the only UI-stream serializer, local runtime guard |
| `lib/server/` | HMAC-signed guest cookie and same-origin checks |
| `lib/client/` | Conversation state hook and the only UI-stream parser |
| `lib/i18n/` | Typed EN/FR catalogues with parity tests |
| `app/(auth)/{login,signin}/page.tsx` | Guest entry notices. Signin re-exports login. No account flow. |
| `tests/unit/` | Vitest tests for policy, guardrails, i18n parity, validation, stores and the reservation lifecycle, provider adapter and config gates, stream round-trip, guest cookie, simulator, turn orchestration, conversation queries, eval fixtures and exercises |
| `tests/e2e/` | Playwright regressions for landing, guest entry, exercise navigation, hints, notes, invalid ids, responsive widths, keyboard entry and the simulated conversation |
| `evals/` | 28 synthetic EN/FR Learning/Execution cases, 0–4 rubric, generated prompt snapshot and an opt-in, budget-capped live runner |
| `public/` | Atlas illustration and five tool-logo SVGs. The documented `Logo.svg` is absent. |
| `vitest.config.mts`, `playwright.config.ts` | Test runner configuration. Playwright builds and serves the production app on port 3100. |
| `.github/workflows/ci.yml` | Pull-request and `main` validation: install, lint, typecheck, unit tests, build, browser tests |
| `package.json`, `package-lock.json`, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs` | Scripts, resolved packages, rendering/CSS loader, strict compiler options and lint presets |

## Development workflow

```bash
npm ci
npm run dev
```

Run focused checks while working:

```bash
npm run lint
npm run typecheck
npm run test
npm run test:watch
```

Before review:

```bash
npm run build
npm run test:e2e
```

`npm run test:e2e` requires the Chromium browser once per machine (`npx playwright install chromium`) and runs against a production build because the stale-hint defect was production-only. The Playwright `webServer` rebuilds and starts the app on port 3100; it does not use live model services.

## Testing infrastructure

- Unit/integration tests cover the pure learning policy, guardrails, EN/FR parity, request validation, guest cookie signing, in-memory stores and ledger concurrency, UI-stream round-trip, simulator behaviour, turn orchestration, conversation queries and the exercise catalogue. They are deterministic, offline and require no credentials.
- Browser tests cover the guest product plus the simulated conversation at desktop and mobile widths: English turn and reload restore, French UI/reply, Execution Mode, Stop, provider error, free-lane denial without fallback, clear, keyboard send, disabled paid option and mobile overflow. They use synthetic text only.
- CI uses Node 22.12.0, `npm ci`, minimal `contents: read` permissions, and no secrets or deployment.
- Live model evaluation is deliberately absent. It is a separate, credentialed activity requiring founder approval (D-08–D-11). The simulator verifies plumbing, not teaching quality.

## Current defects and limitations

- No real application provider, durable database, authentication or production spending control. The guest, conversation and allowance stores are in-memory and local-only; `TALIB_DEPLOYMENT=hosted` is refused (ADR-014).
- The `ai`/`@ai-sdk/react` dependencies are not installed. The UI Message Stream wire format is implemented by one in-repo serializer and parser; ADR-005 remains Proposed.
- The conversation panel, EN/FR catalogues and capability catalogue exist, but Learning Mode's default and solution boundary (D-10), the free-lane definition and provider (D-11) and localization depth (D-12) are unresolved.
- Notes are in-memory only; changing exercise or reloading discards them.
- The stale-hint defect is fixed by a controlled disclosure in `Notebook.tsx`, with a production-mode regression test. The root cause was reliance on a keyed native `<details>` element to reset open state during App Router navigation.
- The static shell remains `lang="en"`; only the chat workspace switches language client-side.
- Accessibility has not been audited against WCAG. See [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) for what is implemented and unverified.
- The official logo and project license remain unresolved (D-13).

## Constraints for future tasks

No model credentials are required to explore or test exercises or the simulated conversation. Do not add a real provider, credentials, databases, accounts or expand product scope without an approved phase and the relevant founder decisions. Keep provider spending, retention, locale coverage, mode policy and licensing as founder decisions. Project file access, execution tools and autonomous edits remain outside the student-facing MVP. The `/simulate …` commands are prototype-only and must not survive the adoption of a real provider.
