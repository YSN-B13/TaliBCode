# TaliBCode project context

**Baseline, 10 December 2026.** TaliBCode aims to help university and engineering students, particularly Moroccan students, explain, debug and improve their own code. The first release is scoped to AI conversation and code review in Learning and Execution Modes, in English and French, with free and paid model options. The current application is a guest exercise notebook.

## Start here

The assessed working tree is detached at `32d81e0` with existing application edits. Its application files, assets, manifest, lockfile and configuration match upstream `8155aea` by Git blob hash. Its local agent instructions are older, and the two product documents are missing locally. Consult the pinned sources for scope, requirement IDs and founder decisions. Detailed acceptance criteria remain under review.

- [Product vision v0.2](https://github.com/YSN-B13/TaliBCode/blob/8155aeaf962ac9eb12460a6f1c8193972b21ba2e/docs/PRODUCT_VISION.md)
- [PRD v0.2 and D-08–D-15](https://github.com/YSN-B13/TaliBCode/blob/8155aeaf962ac9eb12460a6f1c8193972b21ba2e/docs/PRD.md)
- [Repository-wide agent instructions v0.2](https://github.com/YSN-B13/TaliBCode/blob/8155aeaf962ac9eb12460a6f1c8193972b21ba2e/AGENTS.md)
- [Phase 0 assessment, traceability and validation](reports/PHASE_00_REPOSITORY_ASSESSMENT.md)

## Code map

| Path | Responsibility |
|---|---|
| `app/layout.tsx`, `app/globals.css` | English document, metadata, skip link, shared header/main/footer, dark theme and responsive layout |
| `app/page.tsx`, `components/{Header,Footer,VibeCodingComparison}.tsx` | Landing page, navigation, practice library and learning-workflow comparison |
| `components/exercises.ts` | Three static exercises, each with a snippet, question and authored hint |
| `app/chat/page.tsx`, `app/chat/Notebook.tsx` | Suspense boundary and client notebook. Query parameter `exercise` selects the exercise, defaulting to the first. Notes use React state. An image reference displays its filename. |
| `app/(auth)/{login,signin}/page.tsx` | Guest entry notices. Signin re-exports login. No account flow. |
| `public/` | Atlas illustration and five tool-logo SVGs. The documented `Logo.svg` is absent. |
| `package.json`, `package-lock.json`, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs` | Scripts and resolved packages, rendering and CSS loader, strict compiler options, Next lint presets |

## Runtime and checks

Next.js 16.4.6 App Router, React and React DOM 19.3.0, TypeScript 5.9.3, Tailwind CSS and its Turbopack loader 4.3.3, ESLint 9.39.5. npm lockfile v3. The baseline used Node 24.22.3 and npm 11.19.1 with installed dependencies. Next requires Node >=20.9.0. No project-level runtime pin was found.

Run from the repository root:

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run lint` | ESLint |
| `./node_modules/.bin/tsc --noEmit --incremental false` | Installed compiler, no incremental cache write. The config references Next-generated types. |
| `npm run build` | Production compilation, framework type checking and route prerendering |
| `npm run start` | Serve the production build |
| `npm audit`, `npm audit --omit=dev` | Registry-backed checks for all and production dependencies respectively |

## Constraints for future tasks

There is no application API, model provider, database, authentication, durable session, locale system, test suite or CI workflow in the assessed tree. No model credentials are required to explore exercises. Exercise changes discard notes. Switching exercises can leave stale hint disclosures visible. Match tasks to PRD IDs and record actual verification. Reserve provider funding, retention, locale coverage, mode policy and licensing for founder decisions. Project file access, execution tools and autonomous edits are outside the student-facing MVP.
