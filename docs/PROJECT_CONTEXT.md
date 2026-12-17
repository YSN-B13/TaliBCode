# TaliBCode project context

**Baseline, 17 December 2026.** TaliBCode aims to help university and engineering students, particularly Moroccan students, explain, debug and improve their own code. The first release is scoped to AI conversation and code review in Learning and Execution Modes, in English and French, with free and paid model options. The current application is a guest exercise notebook plus a local, deterministic **simulated** conversational tutor; no real model is called.

The verified repository baseline is commit `8d4dbf0` on `main` (Phase 5B complete). Phase 5C.1 changes and documents are uncommitted working-tree changes on top of that commit. Phase 4 implemented the conversational prototype against the design; Phase 5A adds provider integration code behind fail-closed approval gates, deterministic bilingual evaluations and workspace hardening, without calling a real model; Phase 5B adds the `/provider` provider manager (honest 20-entry catalogue, encrypted server-side credentials, model discovery/manual entry, default/fallback configuration, `/chat` integration) verified with deterministic mocks only, with live inference still disabled; Phase 5C.1 is a readiness pass adding cumulative worst-case fallback reservation and conservative settlement, connection lifecycle labels, model search, expandable diagnostics, connection-time endpoint revalidation helper and redirect/cache hardening, plus founder-review documents. Phase 2 decisions, ADR-015 and ADR-016 remain **Proposed**, AI SDK adoption is **not approved**, and founder decisions D-08-D-15 remain open including D-11 (providers/credentials/funding) and D-14 (durable storage/hosting/data handling).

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
- [Phase 5B provider management report](reports/PHASE_05B_PROVIDER_MANAGEMENT_REPORT.md)
- [Phase 5C.1 live provider readiness report](reports/PHASE_05C1_LIVE_PROVIDER_READINESS_REPORT.md)
- [Live provider readiness specification](specs/LIVE_PROVIDER_READINESS.md)
- [Founder decisions required](decisions/FOUNDER_DECISIONS_REQUIRED.md)
- [ADR-016 durable storage](decisions/ADR-016-DURABLE_STORAGE.md)
- [First live-provider selection](research/FIRST_LIVE_PROVIDER_SELECTION.md)
- [Provider management specification](specs/PROVIDER_MANAGEMENT.md)
- [Provider catalogue research](research/PROVIDER_CATALOG.md)
- [ADR-015 provider management](decisions/ADR-015-PROVIDER_MANAGEMENT.md)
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
| `app/chat/{page,Notebook,ConversationPanel}.tsx` | Cookie-backed locale at the Suspense boundary, exercise selection, controlled hint disclosure, localized scratchpad and conversation panel. Notes use React state and clear on exercise change. `/chat` loads the provider catalogue, lists mock-verified provider models in an optgroup, shows mock/answered-by metadata and history-sharing disclosure. |
| `app/provider/{page,ProviderManager,ProviderDialog,ModelConfigSection}.tsx` | Server shell with Suspense locale read and client provider manager: diagnostics, searchable/filterable cards, native `<dialog>` configuration modal, encrypted credential management, model discovery/manual entry, default/fallback configuration, EN/FR |
| `app/api/chat/route.ts`, `app/api/chat/conversation/route.ts`, `app/api/capabilities/route.ts` | Streamed turn endpoint (now resolving opaque provider model ids and forwarding fallback meta), committed-conversation read/clear, and public capability catalogue |
| `app/api/provider/**` | Owner-scoped provider catalogue, connection CRUD, connection actions (test/discover/models/credentials) and model configuration routes |
| `lib/learning/` | Pure, versioned Learning/Execution policy, prompt builder, bounded history, guardrails; provider-independent |
| `lib/application/` | Strict validation, turn lifecycle and budget settlement, conversation queries, ports, prototype commands, `FallbackChatGateway` wrapper |
| `lib/providers/` | Provider domain: 20-entry registry, endpoint/SSRF validation, AES-256-GCM credentials, owner-scoped memory stores, deterministic mock adapters, fallback policy, `ProviderManager` service |
| `lib/contracts/` | Wire contracts; `provider.ts` defines provider actions/requests, `chat.ts` includes provider/answered-by meta |
| `lib/infrastructure/` | Deterministic simulated gateway, inactive provider adapter with fail-closed configuration gates, provider runtime composition, in-memory stores/ledger, telemetry, the only UI-stream serializer, local runtime guard |
| `lib/server/` | HMAC-signed guest cookie, same-origin checks, provider HTTP helpers/no-store/validation parsers |
| `lib/client/` | Conversation state hook, provider API helper and the only UI-stream parser |
| `lib/i18n/` | Typed EN/FR catalogues with parity tests |
| `app/(auth)/{login,signin}/page.tsx` | Guest entry notices. Signin re-exports login. No account flow. |
| `tests/unit/` | Vitest tests for policy, guardrails, i18n parity, validation, stores and the reservation lifecycle, provider adapter and config gates, provider registry/endpoint/crypto/service/fallback/API, stream round-trip, guest cookie, simulator, turn orchestration, conversation queries, eval fixtures and exercises |
| `tests/e2e/` | Playwright regressions for landing, guest entry, exercise navigation, hints, notes, invalid ids, responsive widths, keyboard entry, the simulated conversation and the Phase 5B provider manager flow (mock-verified, EN/FR, 390/768/1440) |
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
- Browser tests cover the guest product plus the simulated conversation at desktop and mobile widths: English turn and reload restore, French UI/reply, Execution Mode, Stop, provider error, free-lane denial without fallback, clear, keyboard send, disabled paid option and mobile overflow. Phase 5B adds `/provider` tests: connect/test/discover/manual model, fallback configuration and `/chat` mock answers, credential masking/active selection/deletion, local endpoint rejection in production, catalogue filtering, diagnostics, EN/FR and 390/768/1440 overflow. They use synthetic text only. Playwright injects a deterministic test-only `TALIB_CREDENTIAL_KEY` into the production web server environment.
- CI uses Node 22.12.0, `npm ci`, minimal `contents: read` permissions, and no secrets or deployment.
- Live model evaluation is deliberately absent. It is a separate, credentialed activity requiring founder approval (D-08-D-11). The simulator verifies plumbing, not teaching quality. The mock provider adapter verifies provider-manager plumbing and UI likewise; it is not evidence of live provider interoperability.

## Current defects and limitations

- No real application provider, durable database, authentication or production spending control. The guest, conversation, allowance and provider connection/credential/config stores are in-memory and local-only; `TALIB_DEPLOYMENT=hosted` is refused (ADR-014). Saving provider credentials never activates live inference; diagnostics always report `liveInference: "disabled"` and `verification: "mock"`. Production credential writes fail closed without `TALIB_CREDENTIAL_KEY`; durable credential/config storage and key management await D-14.
- Provider connection tests, model discovery and provider-model chat replies are deterministic mock fixtures. Native Azure OpenAI/AWS Bedrock adapters and OAuth/subscription flows (ChatGPT/OpenAI, GitHub Copilot) are planned and non-configurable; no simulated OAuth success is shown.
- Local/plain-HTTP endpoints are refused in production; development requires `TALIB_ALLOW_LOCAL_ENDPOINTS=yes` and the server rejects private/metadata targets, credentials in URLs, redirects and DNS-resolved private addresses.
- The `ai`/`@ai-sdk/react` dependencies are not installed. The UI Message Stream wire format is implemented by one in-repo serializer and parser; ADR-005 remains Proposed.
- The conversation panel, EN/FR catalogues and capability catalogue exist, but Learning Mode's default and solution boundary (D-10), the free-lane definition and provider (D-11) and localization depth (D-12) are unresolved.
- Notes are in-memory only; changing exercise or reloading discards them.
- The stale-hint defect is fixed by a controlled disclosure in `Notebook.tsx`, with a production-mode regression test. The root cause was reliance on a keyed native `<details>` element to reset open state during App Router navigation.
- The static shell remains `lang="en"`; the chat workspace and provider manager switch language client-side (the `/provider` server shell reads the locale cookie at its Suspense boundary).
- Accessibility has not been audited against WCAG. See [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) for what is implemented and unverified.
- The official logo and project license remain unresolved (D-13).

## Constraints for future tasks

No model credentials are required to explore or test exercises, the simulated conversation or the provider manager (which uses deterministic mocks). Do not add a real provider call, paid spend, durable credential storage, databases, accounts or expand product scope without an approved phase and the relevant founder decisions (D-10, D-11, D-14). Keep provider spending, credential ownership, retention, locale coverage, mode policy and licensing as founder decisions. Project file access, execution tools and autonomous edits remain outside the student-facing MVP. The `/simulate …` commands are prototype-only and must not survive the adoption of a real provider. OAuth/subscription providers must not simulate successful authorization or reuse cookies/internal endpoints; custom endpoints must keep strict SSRF validation and never forward credentials across redirects.
