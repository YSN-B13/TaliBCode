# TaliBCode project context

**Baseline, 11 December 2026.** TaliBCode aims to help university and engineering students, particularly Moroccan students, explain, debug and improve their own code. The first release is scoped to AI conversation and code review in Learning and Execution Modes, in English and French, with free and paid model options. The current application is a guest exercise notebook with no AI capability.

The verified repository baseline for Phase 3 is commit `6b8659629e3446a4d50007822aa346008085060d` on `main`. Phase 2 and Phase 3 changes are uncommitted working-tree changes on top of that commit. Phase 2 decisions remain **Proposed**, and founder decisions D-08–D-15 remain open.

## Start here

- [Product vision v0.2](PRODUCT_VISION.md)
- [PRD v0.2 and D-08–D-15](PRD.md)
- [Technical design](TECHNICAL_DESIGN.md)
- [Phase 2 architecture decisions](decisions/PHASE_02_ARCHITECTURE_DECISIONS.md)
- [Phase 0 assessment](reports/PHASE_00_REPOSITORY_ASSESSMENT.md)
- [Phase 1 research](reports/PHASE_01_RESEARCH_REPORT.md)
- [Phase 2 technical design report](reports/PHASE_02_TECHNICAL_DESIGN_REPORT.md)
- [Phase 3 engineering foundation report](reports/PHASE_03_ENGINEERING_FOUNDATION_REPORT.md)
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
| `app/layout.tsx`, `app/globals.css` | English document, metadata, skip link, shared header/main/footer, dark theme and responsive layout |
| `app/page.tsx`, `components/{Header,Footer,VibeCodingComparison}.tsx` | Landing page, navigation, practice library and learning-workflow comparison |
| `components/exercises.ts` | Typed catalogue of three static exercises plus `getExercise`, the single fallback rule for missing or unknown ids |
| `app/chat/page.tsx`, `app/chat/Notebook.tsx` | Suspense boundary and client notebook. Query parameter `exercise` selects the exercise, defaulting to the first. Hint disclosure is controlled and reset by exercise. Notes use React state and clear on exercise change. Image references display filenames only. |
| `app/(auth)/{login,signin}/page.tsx` | Guest entry notices. Signin re-exports login. No account flow. |
| `tests/unit/` | Vitest tests for exercise selection, fallback and catalogue integrity |
| `tests/e2e/` | Playwright regressions for landing, guest entry, exercise navigation, hints, notes, invalid ids, responsive widths and keyboard entry |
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

- Unit tests cover the exercise catalogue and the shared fallback helper. They are deterministic, offline and require no credentials.
- Browser tests cover the current guest product at desktop and mobile widths. They use synthetic text and file names only.
- CI uses Node 22.12.0, `npm ci`, minimal `contents: read` permissions, and no secrets or deployment.
- Live model evaluation is deliberately absent. It is a separate, credentialed activity requiring founder approval (D-08–D-11).

## Current defects and limitations

- No application API, model provider, database, authentication, durable session, locale system or production spending controls.
- No AI conversation, Learning/Execution Mode policy, French UI or model selector. These are designed in Phase 2, not implemented.
- Notes are in-memory only; changing exercise or reloading discards them.
- The stale-hint defect is fixed by a controlled disclosure in `Notebook.tsx`, with a production-mode regression test. The root cause was reliance on a keyed native `<details>` element to reset open state during App Router navigation.
- The interface remains English-only and `app/layout.tsx` still hardcodes `lang="en"`.
- The official logo and project license remain unresolved (D-13).

## Constraints for future tasks

No model credentials are required to explore or test exercises. Do not add AI endpoints, credentials, databases or product features without an approved phase and the relevant founder decisions. Keep provider spending, retention, locale coverage, mode policy and licensing as founder decisions. Project file access, execution tools and autonomous edits remain outside the student-facing MVP.
