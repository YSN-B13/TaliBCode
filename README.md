# TaliBCode

TaliBCode is a learning-focused coding studio for university and engineering students, with particular attention to Moroccan students. The application is a guest exercise notebook with a bilingual conversational tutor panel: students pick a programming exercise, predict what a snippet does, reveal an authored hint, keep temporary scratchpad notes, and discuss the exercise in English or French.

This repository is in an engineering-foundation phase. The conversation panel is a **local, simulated prototype**: it has no activated model provider, no credentials, no real inference, no accounts, no persistent storage and no code execution. Every reply is deterministic, labelled as simulated, and produced inside this repository. Phase 5A adds a provider adapter behind fail-closed approval gates, but it stays inactive. The product's real AI capability still requires founder decisions D-08–D-15 and the Phase 2 architecture ADRs.

## Prerequisites

- **Node.js 22.12.0 or newer in the 22.x line** (`.nvmrc` pins `22.12.0`). The test tooling requires at least 22.12; newer LTS lines are expected to work but are not the pinned target.
- **npm 10 or newer** (the repository uses `package-lock.json` and `npm ci`).
- Git.

Check your versions:

```bash
node --version
npm --version
```

If you use nvm, nvm-windows or fnm:

```bash
nvm use
```

## Install

From the repository root:

```bash
npm ci
```

Use `npm ci` for reproducible installs from the lockfile. `npm install` is only appropriate when intentionally changing dependencies.

Install the Playwright browser once per machine before running browser tests:

```bash
npx playwright install chromium
```

On Linux or WSL, install the browser and its operating-system dependencies with:

```bash
npx playwright install --with-deps chromium
```

This may require `sudo` for the OS packages.

## Development commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Next.js development server at `http://localhost:3000`. |
| `npm run lint` | Run ESLint over the repository. |
| `npm run typecheck` | Generate Next.js route types and run `tsc --noEmit`. |
| `npm run test` | Run unit tests once with Vitest. Non-interactive; suitable for CI. |
| `npm run test:watch` | Run unit tests in watch mode while developing. |
| `npm run build` | Create a production build and run framework type checking. |
| `npm run start` | Serve the production build (run `npm run build` first). |
| `npm run test:e2e` | Build, start the production server on port 3100 and run Playwright browser tests. |
| `npm run eval:live` | Opt-in live model evaluation. Refuses to run without explicit Phase 5B authorization and a spend cap; never part of CI. |
| `npm audit --audit-level=low` | Audit installed packages; the Phase 3, 4 and 5A baselines report 0 vulnerabilities. |

The browser tests deliberately run against a production build because the stale-hint regression only appeared in that mode. They never call a real model provider and need no AI credentials. The chat tests drive the deterministic simulator, including prototype-only `/simulate …` commands.

Typical local loop:

```bash
npm run test:watch
# in another terminal
npm run dev
```

Before opening a pull request:

```bash
npm run lint
npm run typecheck
npm run test
npm run build
npm run test:e2e
```

## Project structure

```text
app/
  layout.tsx              Shared document shell, header, footer and skip link
  page.tsx                Landing page and exercise cards
  chat/                   Exercise notebook and simulated conversation panel
  api/chat/               POST turn stream, conversation GET/DELETE
  api/capabilities/       Server-owned public capability catalogue
lib/
  learning/               Pure, versioned mode policy, prompt builder, guardrails
  application/            Validation, turn lifecycle, conversation queries, ports
  infrastructure/         Simulated gateway, inactive provider adapter, in-memory stores, telemetry, stream serializer
  server/                 Signed guest cookie, origin check
  client/                 Conversation hook and stream parser
  i18n/                   Typed EN/FR catalogues
evals/                    28 synthetic cases, rubric, prompt snapshot and opt-in live runner
components/
  exercises.ts            Static exercise catalogue and localized copy
  Header, Footer, VibeCodingComparison
docs/                     Product, design, research, specs and phase reports
tests/
  unit/                   Vitest unit and integration tests
  e2e/                    Playwright browser regressions
```

## Supported environment

- Windows 10/11 with PowerShell or Windows Terminal.
- WSL2 with a current Ubuntu release.
- Linux and macOS with Node 22.12+.

The commands are the same on all platforms. On Windows, Playwright uses the downloaded Chromium build; no system Chrome is required.

## Known limitations

- No activated AI provider or inference. The conversation uses a deterministic simulator and a synthetic token ledger. A provider adapter exists but requires explicit approval, credentials, data-handling acknowledgement and a durable ledger, which is not implemented.
- No accounts, durable conversations, database or hosted deployment. Conversation, guest and allowance state live in one process and reset on restart; `TALIB_DEPLOYMENT=hosted` is refused.
- No code execution, file/repository/terminal access or tools. Replies cannot run or test student code.
- Notes remain local React state and disappear when the exercise changes or the page reloads.
- English and French UI copy exist; Arabic, Darija and RTL are not implemented.
- Learning Mode's default and solution boundary, the free-lane definition, provider/funding and localization depth remain open founder decisions (D-10, D-11, D-12).
- Prototype `/simulate …` commands are development-only and must be removed when a real provider is adopted.
- The official `Logo.svg` and project license are still unresolved founder decisions (D-13).
- The interface has not had a formal accessibility audit; the design system records what is implemented and what is unverified.

## Documentation

- [Product vision](docs/PRODUCT_VISION.md)
- [Product requirements and decision register](docs/PRD.md)
- [Technical design](docs/TECHNICAL_DESIGN.md)
- [Design system](docs/DESIGN_SYSTEM.md)
- [Conversational prototype specification](docs/specs/CONVERSATIONAL_PROTOTYPE.md)
- [Phase 2 architecture decisions](docs/decisions/PHASE_02_ARCHITECTURE_DECISIONS.md)
- [Project context](docs/PROJECT_CONTEXT.md)
- [Phase 0 repository assessment](docs/reports/PHASE_00_REPOSITORY_ASSESSMENT.md)
- [Phase 1 research report](docs/reports/PHASE_01_RESEARCH_REPORT.md)
- [Phase 2 technical design report](docs/reports/PHASE_02_TECHNICAL_DESIGN_REPORT.md)
- [Phase 3 engineering foundation report](docs/reports/PHASE_03_ENGINEERING_FOUNDATION_REPORT.md)
- [Phase 4 conversational prototype report](docs/reports/PHASE_04_CONVERSATIONAL_PROTOTYPE_REPORT.md)
- [Phase 5A AI integration report](docs/reports/PHASE_05_AI_INTEGRATION_REPORT.md)
- [AI behaviour evaluations](evals/README.md)
- [AI infrastructure spike](docs/research/AI_INFRASTRUCTURE_SPIKE.md)

Repository-wide agent instructions live in [AGENTS.md](AGENTS.md).
