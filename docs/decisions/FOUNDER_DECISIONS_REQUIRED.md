# TaliBCode - Founder Decisions Required Before a Live Provider Pilot

| Document information | Value |
|---|---|
| Version | 0.1 - Phase 5C.1 deliverable for founder review |
| Date | 17 December 2026 |
| Status | **Decision request only.** Nothing in this document is approved or implemented on the founder's behalf. TaliBCode remains simulated/mock-verified with real inference disabled. |
| Scope | D-10, D-11, D-12, D-14, ADR-015 and ADR-016; cross-references to D-08/D-09/D-13 where they gate a pilot |
| Companion documents | [Live provider readiness spec](../specs/LIVE_PROVIDER_READINESS.md), [ADR-016 durable storage](./ADR-016-DURABLE_STORAGE.md), [First live provider selection](../research/FIRST_LIVE_PROVIDER_SELECTION.md), [Provider management spec](../specs/PROVIDER_MANAGEMENT.md), [Provider catalogue](../research/PROVIDER_CATALOG.md), [PRD](../PRD.md) |

**How to use.** Each section states what remains undecided, a **recommended default** for a conservative first live pilot, the consequences, and what changes if the recommendation is rejected or changed. A recommendation is not an approval: mark each item **Approved / Rejected / Modified** before Phase 5C.2 starts.

---

## 1. D-10 - Learning Mode default, direct-solution boundary, mode persistence and switching

**Current verified behavior.** `/chat` requires a mode (`learning` or `execution`), displays the active mode, and builds prompts through the provider-independent Learning Engine with separate EN/FR policies. Neither mode claims to have executed, edited or tested code. The PRD reserves the default, solution boundary, switching and persistence policy for the founder.

**Recommended default:**

- **Default mode:** Learning Mode for a new conversation when no explicit mode is supplied; do not silently change a mode the student selected.
- **Learning Mode solution boundary:** always answer factual/conceptual questions directly and give short illustrative snippets; decompose exercises and give a first hint; provide a complete worked solution when the student explicitly asks for the solution after making an attempt, or after repeated difficulty, with an explanation and an optional understanding check. Do not refuse basic help or shame the student.
- **Execution Mode:** direct explanations and complete code in chat when requested, clearly labelled as a chat suggestion; never claim execution or testing.
- **Switching:** student-controlled, visible, applies to the next turn (not retroactively to an earlier reply); no automatic mode inference from message content.
- **Persistence:** per conversation/session only; do not persist mode across sessions or accounts unless D-14 approves accounts/history. A reload may restore the active mode from the session if implemented, but must not silently switch it.
- **Evaluation:** EN/FR cases for concept questions, incomplete attempts, direct solution requests, repeated difficulty and mode switches before live activation.

**Consequences:** A conservative boundary keeps the learning purpose while remaining helpful. Choosing "never give a complete solution in Learning Mode" would increase friction and requires a clear refusal UX; choosing "always give the complete solution on request" weakens the learning distinction. Any change to defaults requires updating the Learning Engine policy version and evals.

---

## 2. D-11 - Free/paid providers, credentials, funding, quotas and cost transparency

**Current verified behavior.** The 20-entry catalogue exists; connections and credentials are owner-scoped and encrypted in process memory; mock tests/discovery/replies are deterministic and offline; browser submits only opaque model ids; fallback is opt-in, bounded, cost-monotonic and never free→paid; live inference remains behind Phase 5A fail-closed gates (`TALIB_REAL_INFERENCE=approved`, allowlisted provider/model, server key, monthly spend cap, data-handling ack, durable ledger, no local provider in production). The in-memory ledger prevents live metered inference by construction.

**Recommended default (first live pilot):**

- **Credential ownership:** per-student BYOK only. No shared TaliBCode provider key, no server-funded spending during the pilot. Each student obtains their own free-plan key and can delete it.
- **Provider allowlist:** Groq only for the first pilot, with `openai/gpt-oss-120b` (primary candidate) and `openai/gpt-oss-20b` (alternate candidate) classified **free** after live confirmation. OpenRouter is the next candidate only after separate approval. Custom endpoints and local providers stay **disabled** in production; loopback/HTTP remains development-only behind `TALIB_ALLOW_LOCAL_ENDPOINTS=yes`.
- **Fallback:** automatic fallback **disabled** for the first live pilot. If enabled later: opt-in, `MAX_FALLBACKS = 3`, free→paid prohibited, no retry after output/abort or on auth/rate-limit/validation/safety/spend/empty-completion failures, cumulative worst-case reservation, full-reservation conservative settlement when any attempt failed, and disclosure of the answering model.
- **Quotas/caps:** because the pilot is BYOK and free-plan, TaliBCode's server-funded cap is **$0**; still enforce per-guest request/rate limits, per-guest token allowance, a per-guest daily request cap, and the provider's own org-level free limits (Groq documents 100 requests/day and 200K tokens/day for the candidate models on the Free plan). Any server-funded lane requires a positive monthly cap approved in advance and a durable ledger.
- **Cost transparency:** every model shows `free`, `paid` or `unknown` cost class; `unknown` is not selectable; a free model never silently uses a paid model or paid fallback; the UI shows provider/model identity, mock vs live status and data-sharing/consent notice.
- **Data handling:** students see that questions/code are sent to the chosen provider (Groq, US processing, retention/ZDR description from official docs), that TaliBCode does not persist raw secrets and does not log raw chats. Require explicit acknowledgement before the first live request. Founder must confirm D-08 age/cohort/consent requirements.
- **Live verification labels:** distinguish catalogue-listed, mock-compatible, configured, mock-verified, live-verified and connection-error. Only a successful authorized live check using synthetic prompts can mark a model/connection `live-verified`; mock results must never be presented as live interoperability.
- **Kill switch / denial:** an operator flag/environment control can disable live inference immediately without deleting provider connections; when disabled the UI returns to honest "live inference disabled / simulated" behavior. Spend-limit, accounting or config failures fail closed with explicit errors and no provider call.

**Consequences:** BYOK free-tier limits are per student account; a shared server key would need per-student accounting, durable storage and a funded cap. Choosing server-funded access before ADR-016/ledger is implemented would risk unbounded spend and violate C-06. Choosing a different provider changes the allowlist and the research recommendation. Disabling fallback in the pilot is the simplest safe accounting path; enabling it requires the cumulative reservation tests/implementation already present plus live per-attempt verification.

---

## 3. D-12 - Exact English/French UI coverage and fallback

**Current verified behavior.** EN/FR dictionaries (`lib/i18n/messages/en.ts`, `fr.ts`) have parity tests; provider UI uses typed message keys; language switch updates `document.documentElement.lang` and the locale cookie; code/identifiers remain untranslated. No Arabic/Darija commitment exists.

**Recommended default:**

- **Coverage:** all user-facing product surfaces — `/chat`, `/provider`, dialogs, errors, empty/loading/saving states, provider warnings/disclosures, accessible labels and live-region messages — are covered in **English and French** for launch.
- **Fallback:** if a key is missing in French, fall back to English and surface the missing key in tests/CI (do not crash or show raw keys). Parity tests should fail on mismatched key sets; runtime fallback is defence in depth.
- **Content:** code, model ids, provider names, commands and identifiers are not translated; examples and tutor replies follow the selected language.
- **Not committed:** Arabic and Darija remain out of launch scope; adding them requires a separate decision.

**Consequences:** Full bilingual coverage increases copy review effort and French text length (already verified at 390 px in provider screenshots). English-only fallback reduces effort but breaks parity with the confirmed bilingual audience. Any runtime fallback must not hide missing translations from CI.

---

## 4. D-14 - Accounts, history, hosting and data handling (and ADR-016 storage choice)

**Current verified behavior.** No accounts; signed guest cookie; one active conversation per guest held in process memory; provider connections/credentials/config also in memory; `TALIB_DEPLOYMENT=hosted` is refused; ledger/attempt records are not persisted; `TALIB_CREDENTIAL_KEY` is required for production credential writes.

**Recommended default:**

- **Accounts:** no account system for the first pilot. Keep signed guest cookies; do not mint identity on read-only GETs; guest access is pseudonymous and documented as such.
- **History/retention:** conversation TTL of 24 hours or less (cleared on demand; no long-term transcript archive) unless the pilot charter (D-08) requires something else; provider connections/credentials/model config persist until the student deletes the connection or key; spend reservations/attempts retain amounts/metadata only for 30 days (proposal) with no prompt/code content.
- **Hosting:** a single persistent Node instance with a persistent encrypted volume for the first pilot; no serverless/multi-instance deployment until PostgreSQL is implemented.
- **Storage mechanism (ADR-016):** SQLite as the first durable adapter behind existing store ports, transactional holds/idempotency/reconciliation, WAL, versioned migrations, fail-closed startup. PostgreSQL is the documented target if hosting changes to multi-instance/serverless. Redis is not the system of record.
- **Encryption keys:** production `TALIB_CREDENTIAL_KEY` (base64 of exactly 32 bytes) from server environment/secret storage, never in the DB/backups/repository; add key-version rotation/re-encryption procedure and encrypted backup/restore before pilot data exists; losing the key fails closed. Do not log secrets, provider bodies or raw chats.
- **Data handling/consent:** pilot privacy notice covering provider transmission (Groq, US), retention, deletion, telemetry content-free principle, age/cohort consent (D-08), and no claim of live execution of student code. Founder owns D-08 eligibility/consent.
- **Durable account deletion path:** deleting a connection deletes its encrypted credentials and prunes default/fallback references; guest/conversation expiry sweeps remove old data; operator runbook for backups and key rotation.

**Consequences:** SQLite + single instance is the smallest safe step but is not compatible with serverless hosting; choosing serverless now forces PostgreSQL and more operational work. Adding accounts would require authentication design, password/OAuth decisions, session security and a new D-14 amendment; not needed for the first BYOK pilot. Persisting BYOK credentials is necessary for a usable pilot, so ADR-016 approval is a prerequisite for live activation.

---

## 5. ADR-015 - Provider management architecture (proposed)

**What is implemented and verified (mock only):** 20-provider honest registry, encrypted AES-256-GCM credentials with AAD binding to owner/connection/credential, owner-scoped stores, endpoint validation/SSRF checks, opaque server-issued model ids, mock adapters/tests/discovery, cost-monotonic bounded fallback policy, `/provider` UI (connected providers, lifecycle labels, model filter, expandable diagnostics), `/chat` integration, same-origin/body/rate limits and redaction.

**Phase 5C.1 changes to approve as part of ADR-015:**

- **Connection lifecycle:** `configured`, `mock-verified`, `live-verified`, `connection-error`, `disconnected`; `live-verified` is unreachable in this build and only a future authorized live check may set it.
- **Cumulative fallback accounting:** `FallbackChatGateway.maxTokens` sums all candidate worst-case estimates; when any attempt failed, settlement charges the full cumulative reservation because failed attempts may have billed input whose usage is unknown. Successful turns without failed attempts settle reported usage or conservative estimate.
- **Network hardening prerequisite:** provider adapter sets `redirect: "error"` and `cache: "no-store"`; `revalidateEndpointForDispatch` requires a DNS resolver and is tested for connection-time rebinding/private-address rejection but is **not wired to a live request path** — live custom endpoints remain disabled until it is.
- **Diagnostics disclosure:** essential live-inference/mock warnings remain always visible; storage/encryption source/catalogue version move into an accessible expandable `<details>` section.

**Recommended founder action:** approve ADR-015 as amended for the Phase 5C.2 scope, with the understanding that live activation still requires every gate in [LIVE_PROVIDER_READINESS.md](../specs/LIVE_PROVIDER_READINESS.md).

**Open points deliberately not decided by ADR-015:** D-11/D-14 items above, native Azure/Bedrock adapters, OAuth flows for ChatGPT/Copilot (remain planned only), formal WCAG audit, logo/license D-13.

---

## 6. Summary checklist for the founder

| Item | Recommendation | Approval needed for |
|---|---|---|
| D-10 | Learning Mode default; helpful hint-first boundary with worked solution after attempt/explicit request; per-session visible mode switching; no accounts | Live tutor behavior and evals |
| D-11 | Groq BYOK free pilot; `openai/gpt-oss-120b` (+ `gpt-oss-20b`), cost class free; no server spend; fallback off; custom/local endpoints off; consent notice | Any live provider call, provider key persistence, pilot model allowlist |
| D-12 | Full EN/FR coverage; English runtime fallback; code untranslated; no Arabic/Darija commitment | Launch localization sign-off |
| D-14 / ADR-016 | No accounts; short guest/conversation TTL; SQLite single instance first; PostgreSQL later if serverless; key rotation/backups/retention plan | Durable store and key-management implementation; pilot hosting; data handling |
| ADR-015 | Approve architecture with lifecycle, cumulative fallback reservation, redirect/cache hardening and revalidation prerequisite | Provider management architecture for Phase 5C.2 |
| D-08 / D-09 / D-13 | Still open; D-08 consent/age and D-09 budget/timeline gate the pilot itself; D-13 license/logo before public release | Pilot launch and public release |

**Status until approved:** `READY FOR REVIEW` — no live activation, database adapter, dependency or deployment has been performed.
