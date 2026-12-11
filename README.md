# TaliBCode

TaliBCode is a learning-focused coding studio for university and engineering students, with particular attention to Moroccan students. The current application is a guest exercise notebook: students pick a programming exercise, predict what a snippet does, reveal an authored hint and keep temporary scratchpad notes.

This repository is in an engineering-foundation phase. It does **not** yet contain an AI conversation endpoint, model provider, account system, persistent conversations or code execution.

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

The browser tests deliberately run against a production build because the stale-hint regression only appeared in that mode. They never call a real model provider and need no AI credentials.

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
  chat/                   Exercise notebook (query parameter `exercise`)
  (auth)/login, signin    Guest entry notices
components/
  exercises.ts            Static exercise catalogue and `getExercise`
  Header, Footer, VibeCodingComparison
docs/                     Product, design, research and phase reports
tests/
  unit/                   Vitest unit tests
  e2e/                    Playwright browser regressions
```

## Supported environment

- Windows 10/11 with PowerShell or Windows Terminal.
- WSL2 with a current Ubuntu release.
- Linux and macOS with Node 22.12+.

The commands are the same on all platforms. On Windows, Playwright uses the downloaded Chromium build; no system Chrome is required.

## Known limitations

- No AI response capability or model integration is implemented.
- No accounts, durable conversations or database.
- Notes are local React state and disappear when the exercise changes or the page reloads.
- The interface is English-only; French is a planned launch language but localization is not implemented.
- The chat route is a practice notebook, not a conversational assistant.
- The official `Logo.svg` and project license are still unresolved founder decisions (D-13).

## Documentation

- [Product vision](docs/PRODUCT_VISION.md)
- [Product requirements and decision register](docs/PRD.md)
- [Technical design](docs/TECHNICAL_DESIGN.md)
- [Phase 2 architecture decisions](docs/decisions/PHASE_02_ARCHITECTURE_DECISIONS.md)
- [Project context](docs/PROJECT_CONTEXT.md)
- [Phase 0 repository assessment](docs/reports/PHASE_00_REPOSITORY_ASSESSMENT.md)
- [Phase 1 research report](docs/reports/PHASE_01_RESEARCH_REPORT.md)
- [Phase 2 technical design report](docs/reports/PHASE_02_TECHNICAL_DESIGN_REPORT.md)
- [Phase 3 engineering foundation report](docs/reports/PHASE_03_ENGINEERING_FOUNDATION_REPORT.md)
- [AI infrastructure spike](docs/research/AI_INFRASTRUCTURE_SPIKE.md)

Repository-wide agent instructions live in [AGENTS.md](AGENTS.md).
