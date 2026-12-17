# TaliBCode

TaliBCode is a learning-focused coding studio for university and engineering students, with particular attention to Moroccan students. The application is a guest exercise notebook with a bilingual conversational tutor panel: students pick a programming exercise, predict what a snippet does, reveal an authored hint, keep temporary scratchpad notes, and discuss the exercise in English or French.

This repository is in an engineering-foundation phase. The conversation panel is a **local, simulated prototype**: it has no activated model provider, no real inference, no accounts, no persistent storage and no code execution. Every reply is deterministic, labelled as simulated or as a mock-provider answer, and produced inside this repository. Phase 5A adds a provider adapter behind fail-closed approval gates, but it stays inactive. Phase 5B adds a provider manager at `/provider` (honest provider catalogue, BYOK connections, encrypted server-side credentials, model discovery/manual entry, default and bounded fallback configuration) verified only with deterministic mocks; saving a key never activates live inference. Phase 5C.1 is a readiness pass only: cumulative worst-case fallback reservation, conservative fallback settlement, connection lifecycle labels, model search, expandable diagnostics, connection-time endpoint revalidation helper and redirect/cache hardening. It adds no live provider, database adapter or spending. The product's real AI capability still requires founder decisions D-08-D-15, [ADR-015](docs/decisions/ADR-015-PROVIDER_MANAGEMENT.md), [ADR-016](docs/decisions/ADR-016-DURABLE_STORAGE.md) and the [founder decision package](docs/decisions/FOUNDER_DECISIONS_REQUIRED.md).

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
| `npm run eval:live` | Opt-in live model evaluation. Refuses to run without explicit Phase 5B/5C.2 authorization and a spend cap; never part of CI or the current simulated build. |
| `npm audit --audit-level=low` | Audit installed packages; the Phase 3, 4, 5A, 5B and 5C.1 baselines report 0 vulnerabilities. |

The browser tests deliberately run against a production build because the stale-hint regression only appeared in that mode. They never call a real model provider and need no AI credentials. The chat tests drive the deterministic simulator, including prototype-only `/simulate …` commands. Provider-manager browser tests use deterministic mock adapters and a test-only `TALIB_CREDENTIAL_KEY` injected by `playwright.config.ts`; local/plain-HTTP endpoints are rejected in the production test build.

Provider settings are memory-only and reset when the process restarts. In local development, credential writes use an ephemeral process key if `TALIB_CREDENTIAL_KEY` is unset; in production, credential writes require `TALIB_CREDENTIAL_KEY` (base64, 32 bytes) and fail closed with `ENCRYPTION_UNAVAILABLE` otherwise. `TALIB_ALLOW_LOCAL_ENDPOINTS=yes` permits loopback/plain-HTTP custom endpoints only outside production. Live inference remains disabled regardless of saved connections.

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
  chat/                   Exercise notebook, simulated conversation and provider-model selection
  provider/               Provider manager UI (manager, dialog, model/fallback config)
  api/chat/               POST turn stream, conversation GET/DELETE
  api/capabilities/       Server-owned public capability catalogue
  api/provider/           Provider catalogue, connections, actions and config routes
lib/
  learning/               Pure, versioned mode policy, prompt builder, guardrails
  application/            Validation, turn lifecycle, fallback gateway, conversation queries, ports
  providers/              Registry, endpoint/SSRF validation, credential crypto, stores, mock adapters, fallback policy, ProviderManager
  contracts/              Wire contracts for chat and provider APIs
  infrastructure/         Simulated gateway, inactive provider adapter, in-memory stores, telemetry, stream serializer
  server/                 Signed guest cookie, origin check, provider HTTP helpers and validation
  client/                 Conversation hook, provider API client and stream parser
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

- No activated AI provider or inference. The conversation uses a deterministic simulator and a synthetic token ledger; provider-manager connection tests, discovery and chat replies are deterministic mock fixtures. A provider adapter exists but requires explicit approval, credentials, data-handling acknowledgement and a durable ledger, which is not implemented. Saving a provider key never enables live inference.
- No accounts, durable conversations, database or hosted deployment. Conversation, guest, allowance and provider connection/credential/config state live in one process and reset on restart; `TALIB_DEPLOYMENT=hosted` is refused. Durable credential storage and key management await D-14.
- Planned-only providers: Azure OpenAI and AWS Bedrock native adapters, and ChatGPT/OpenAI and GitHub Copilot OAuth/subscription flows, are shown as not configurable; no OAuth success is simulated.
- No code execution, file/repository/terminal access or tools. Replies cannot run or test student code.
- Notes remain local React state and disappear when the exercise changes or the page reloads.
- English and French UI copy exist; Arabic, Darija and RTL are not implemented.
- Learning Mode's default and solution boundary, the free-lane definition, provider/funding and localization depth remain open founder decisions (D-10, D-11, D-12).
- Prototype `/simulate …` commands are development-only and must be removed when a real provider is adopted.
- Provider-manager mock verification is not live provider evidence: registry model ids, pricing, free-tier limits and official docs must be re-checked before live activation (D-11). Provider credentials and settings do not persist across restarts until D-14 approves durable storage and key management.
- The official `Logo.svg` and project license are still unresolved founder decisions (D-13).
- The interface has not had a formal accessibility audit; the design system records what is implemented and what is unverified.

## Documentation

- [Product vision](docs/PRODUCT_VISION.md)
- [Product requirements and decision register](docs/PRD.md)
- [Technical design](docs/TECHNICAL_DESIGN.md)
- [Design system](docs/DESIGN_SYSTEM.md)
- [Conversational prototype specification](docs/specs/CONVERSATIONAL_PROTOTYPE.md)
- [Provider management specification](docs/specs/PROVIDER_MANAGEMENT.md)
- [Provider catalogue research](docs/research/PROVIDER_CATALOG.md)
- [Phase 2 architecture decisions](docs/decisions/PHASE_02_ARCHITECTURE_DECISIONS.md)
- [ADR-015 provider management](docs/decisions/ADR-015-PROVIDER_MANAGEMENT.md)
- [Project context](docs/PROJECT_CONTEXT.md)
- [Phase 0 repository assessment](docs/reports/PHASE_00_REPOSITORY_ASSESSMENT.md)
- [Phase 1 research report](docs/reports/PHASE_01_RESEARCH_REPORT.md)
- [Phase 2 technical design report](docs/reports/PHASE_02_TECHNICAL_DESIGN_REPORT.md)
- [Phase 3 engineering foundation report](docs/reports/PHASE_03_ENGINEERING_FOUNDATION_REPORT.md)
- [Phase 4 conversational prototype report](docs/reports/PHASE_04_CONVERSATIONAL_PROTOTYPE_REPORT.md)
- [Phase 5A AI integration report](docs/reports/PHASE_05_AI_INTEGRATION_REPORT.md)
- [Phase 5B provider management report](docs/reports/PHASE_05B_PROVIDER_MANAGEMENT_REPORT.md)
- [Phase 5C.1 live provider readiness report](docs/reports/PHASE_05C1_LIVE_PROVIDER_READINESS_REPORT.md)
- [Live provider readiness specification](docs/specs/LIVE_PROVIDER_READINESS.md)
- [Founder decisions required](docs/decisions/FOUNDER_DECISIONS_REQUIRED.md)
- [ADR-016 durable storage](docs/decisions/ADR-016-DURABLE_STORAGE.md)
- [First live-provider selection](docs/research/FIRST_LIVE_PROVIDER_SELECTION.md)
- [AI behaviour evaluations](evals/README.md)
- [AI infrastructure spike](docs/research/AI_INFRASTRUCTURE_SPIKE.md)

Repository-wide agent instructions live in [AGENTS.md](AGENTS.md).
