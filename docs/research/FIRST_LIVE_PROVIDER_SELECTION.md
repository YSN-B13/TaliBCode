# TaliBCode - First Live-Pilot Provider Selection

| Document information | Value |
|---|---|
| Version | 0.1 - Phase 5C.1 research deliverable for founder review |
| Date | 17 December 2026 |
| Status | **Recommendation only.** No provider was contacted, no credential was validated and no spend was incurred. Selecting or activating a provider requires D-11 approval and the Phase 5C.2 activation gates. |
| Scope | One first live-pilot provider, one candidate model family, BYOK credential model, and explicit conditions before activation |
| Related documents | [Provider catalogue](./PROVIDER_CATALOG.md), [Live provider readiness spec](../specs/LIVE_PROVIDER_READINESS.md), [Founder decisions](../decisions/FOUNDER_DECISIONS_REQUIRED.md), [ADR-015](../decisions/ADR-015-PROVIDER_MANAGEMENT.md), [ADR-016](../decisions/ADR-016_DURABLE_STORAGE.md) |

> **Honesty boundary.** Every claim below comes from the linked official page fetched on 17 December 2026. Provider plans, free tiers, model ids, prices and terms change frequently; this document is updated evidence for a founder decision, not live verification of TaliBCode's integration. No claim is made that Groq is reachable from Morocco, that a Moroccan student account will be approved, or that the model answers well in English/French until Phase 5C.2 runs authorized live checks.

---

## 1. Recommendation

**Recommend Groq as the first live-pilot provider, using a student-supplied (BYOK) free-plan API key and the `openai/gpt-oss-120b` chat model, with `openai/gpt-oss-20b` as the only candidate alternate.** Keep automatic fallback **disabled** during the first live pilot, keep custom endpoints **disabled**, and activate no server-funded spending.

Why this is the simplest defensible first step:

1. **Free API access without a server-funded pool.** Groq publishes a Free plan with per-model rate limits; the BYOK model means TaliBCode holds no shared provider key and incurs no server spend. Whether Groq requires a phone or card on signup for a Moroccan account is not verified here and must be checked by the founder during onboarding.
2. **OpenAI-compatible transport already implemented.** Groq exposes `https://api.groq.com/openai/v1` with Chat Completions and a `/models` endpoint, so the existing `OpenAICompatibleProvider` SSE path and the registry's `openai-compatible` classification remain valid without a new SDK.
3. **Coding-capable open-weight models with published prices and context limits.** The official model page lists `openai/gpt-oss-120b` (~500 tokens/s, 131,072 context, 65,536 max completion, $0.33 input / $0.71 output per 1M tokens) and `openai/gpt-oss-20b` (~1000 tokens/s, $0.17 / $0.36). The Free plan table lists 10 RPM, 100 RPD, 8K TPM and 200K TPD for both.
4. **Comparatively clear data-handling statement.** Groq's "Your Data in GroqCloud" says customer data is not retained by default for inference, is temporarily retained (up to 30 days) only for reliability/abuse investigation, can be disabled, and offers Zero Data Retention in Data Controls; usage metadata without inputs/outputs is always collected, and retention is in US GCP buckets.
5. **Existing honest catalogue entry.** `groq` is already classified `available` in the registry with official docs and key URL. Its current mock model fixtures are **not** live evidence (see §5) and must be replaced or ignored in favor of manually confirmed ids when live discovery is implemented.

**What must be true first (all of them):** D-11/D-14 approval, ADR-015/ADR-016 approval, durable transactional ledger and credential storage, live network path hardening (including connection-time DNS/private-network checks and no redirects), updated server allowlist and exact upstream model ids, free/paid classification of Groq models as `free` for the pilot tier, a verified data-handling notice/consent flow, and completion of the Phase 5C.2 activation gates in [LIVE_PROVIDER_READINESS.md](../specs/LIVE_PROVIDER_READINESS.md).

---

## 2. Evaluation criteria

| Criterion | Why it matters for the first live pilot | Evidence required before activation |
|---|---|---|
| Student accessibility (Morocco) | Students must be able to register, obtain an API key and use the service without unavailable payment rails | Verified signup and key creation for a Moroccan account during the authorized operator check; do not assume from documentation |
| Transparent pricing | Free and paid options must not surprise a student or TaliBCode | Published per-model price/free-tier page re-checked on activation day; explicit cost class in server config |
| Free access | PRD requires multiple options including free; no silent paid fallback | Documented free-plan limits; no paid model selected when the student expects free |
| EN/FR coding ability | Core tutor behavior is English/French code explanation and review | Synthetic EN/FR coding prompts in Phase 5C.2; deterministic mocks are not model-quality evidence |
| API compatibility | Existing repository has one OpenAI-compatible SSE adapter and one `ChatModelGateway` port | Live streaming response, SSE error handling, usage fields and abort behavior verified with synthetic prompts |
| Data handling | Student code and questions leave the server | Official retention/training/region terms recorded, consent/disclosure reviewed (D-08/D-14) |
| Discovery & streaming | UI depends on honest model listing/streaming/usage | `/models` or manual allowlist decision; streaming and usage tested; discovery is not faked |
| Maintenance | Avoid providers whose free models disappear or whose API requires forbidden auth | Review cadence documented; planned-only OAuth/native providers excluded |

---

## 3. Candidate comparison

| Provider | Official evidence (fetched 17 Dec 2026) | Fit | Decision |
|---|---|---|---|
| **Groq** | Free plan table: `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b` at 10 RPM / 100 RPD / 8K TPM / 200K TPD; `/openai/v1/models`; data not retained by default, up to 30 days reliability logs, ZDR available, US GCP [1][2][3][4] | Best first-pilot fit: OpenAI-compatible, free BYOK, coding-capable models, explicit data controls, published prices | **Recommended first live provider** |
| **OpenRouter** | Free variants (`:free`) limited to 20 RPM and 50 requests/day for accounts with <10 credits purchased, 1000/day at ≥10 credits; account-level credit limit and in-flight budget [5] | Strong second candidate and broad model catalogue, but free daily cap is low and a model name can be a free or paid variant; more routing/pricing ambiguity | Reserve as second pilot/fallback candidate after separate approval; not first |
| **Cloudflare Workers AI** | 10,000 Neurons/day free **per account**, $0.011/1,000 Neurons thereafter; some models require Workers Paid; OpenAI-compatible endpoints [6][7] | Good future server-funded free lane, but free allocation is account-wide (not per student), requires account id, and no model discovery in registry | Not first (needs a shared-pool funding and quota decision under D-11) |
| **Mistral AI** | Free mode has **no API usage**: API requests fail with HTTP 402 until pay-as-you-go prepaid credits or Pro/Team; spending limits configurable [8] | EU provider and coding models, but not a free API tier for students; paid path violates first-pilot "no spend" simplicity | Not first |
| **Google Gemini** | Free tier available for some models; free-tier content is used to improve Google products; Gemini API Additional Terms require users to be 18+ and not directed to under-18 users [9][10] | Free access exists, but free-tier data use and 18+ terms are poor fits for a student pilot until D-08 age/consent decisions are explicit | Not first |
| **OpenAI, Anthropic, Together, DeepSeek, xAI, Cohere** | Mostly paid API keys or trial credits; Anthropic uses a compatibility layer; xAI pricing evidence partial; Cohere/GitHub Models lack registered discovery [11] | Usable later as BYOK paid options; not a free first pilot | Defer to later approved providers |
| **GitHub Models** | Registry marks pricing partial and account-tier-dependent rate limits [11] | Free access tied to GitHub tiers with variable limits; not transparent enough for the first cost-controlled pilot | Defer |
| **Ollama, LM Studio, custom endpoint** | Local/custom endpoints are loopback/public-URL options with SSRF restrictions; production refuses local endpoints [11][12] | Not accessible to a hosted student; custom endpoints unverified for network security | Remain development-only and disabled in production |
| **Azure OpenAI, AWS Bedrock, ChatGPT OAuth, GitHub Copilot** | No implemented adapter or approved third-party OAuth flow; planned only [11] | Not integrable in this phase | Remain `planned` |

**Sources (official pages fetched 17 December 2026):**

1. Groq Rate Limits — <https://console.groq.com/docs/rate-limits>
2. Groq Supported Models — <https://console.groq.com/docs/models>
3. Groq "Your Data in GroqCloud" — <https://console.groq.com/docs/your-data>
4. Groq Quickstart / OpenAI compatibility — <https://console.groq.com/docs/quickstart>, <https://console.groq.com/docs/openai>
5. OpenRouter Limits — <https://openrouter.ai/docs/api-reference/limits>
6. Cloudflare Workers AI Pricing — <https://developers.cloudflare.com/workers-ai/platform/pricing/>
7. Cloudflare Workers AI OpenAI compatibility — <https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/>
8. Mistral "Usage and rate limits" — <https://docs.mistral.ai/deployment/laplateforme/tier/>
9. Gemini Developer API pricing — <https://ai.google.dev/gemini-api/docs/pricing>
10. Gemini API Additional Terms — <https://ai.google.dev/gemini-api/terms>
11. Registry metadata and dates — `lib/providers/registry.ts` (catalogue version `2026-12-16.1`)
12. TaliBCode endpoint policy — `lib/providers/endpoint.ts`, `lib/infrastructure/ai/provider/config.ts`

---

## 4. Why not the other finalists (detail)

### OpenRouter

OpenRouter is attractive because it is a single OpenAI-compatible endpoint with a `/models` surface and free variants. However, the free-tier limits are 50 requests/day until the account has purchased at least 10 credits (then 1000/day), and OpenRouter's own documentation warns that free and paid variants can share a display name (cost class must be confirmed). More importantly, OpenRouter routes across upstream providers; TaliBCode's current budget and data-handling model cannot make claims about which upstream served a free request. That makes it a good **second** provider after Groq, not the first.

### Cloudflare Workers AI

The free allocation (10,000 Neurons/day) is account-wide. If TaliBCode used one shared account, every student would consume the same daily pool, and a single noisy session could deny the whole cohort. It also requires a 32-hex account id and the registry has no model discovery for it. It remains the leading candidate for a future **server-funded free lane** once D-11 approves a shared-pool cap, per-guest accounting and durable reconciliation.

### Mistral AI

Current official documentation states that Free mode includes no API usage and API requests fail with HTTP 402 until pay-as-you-go prepaid credits are added or the organization moves to Pro/Team. That makes Mistral a paid BYOK option for a later phase, not a free first pilot. Its published spending limits are a positive for later.

### Google Gemini

Gemini has a free tier for some models, but the free tier explicitly uses content to improve Google products, the paid tier does not, and the Gemini API Additional Terms require users to be 18 or older and prohibit API clients directed to under-18 users. Student age eligibility is an unresolved founder decision (D-08), so Gemini cannot be the first live pilot without a separate legal/age/consent review.

---

## 5. Groq-specific findings and caveats

- **Model ids must come from the live official page, not the mock fixtures.** The Phase 5B Groq mock fixtures list `llama-3.3-70b-versatile` and `llama-3.1-8b-instant` (both cost class `unknown`). The official model page fetched on 17 December 2026 shows `llama-3.3-70b-versatile` as enterprise/contact-sales and `openai/gpt-oss-120b` / `openai/gpt-oss-20b` as production models with published prices. The fixtures are deterministic test data and must not be treated as live evidence; Phase 5C.2 must update or bypass them only under explicit approval.
- **Free-plan limits are organization-wide.** 10 RPM / 100 RPD / 8K TPM / 200K TPD apply to the organization, not per app user. A student's own key gives each student their own organization; a shared key would not scale beyond a tiny cohort.
- **Model choice.** `openai/gpt-oss-120b` is the primary candidate (larger reasoning/coding capacity, 131k context, 65k max completion). `openai/gpt-oss-20b` is the faster/cheaper alternate. `qwen/qwen3.8-27b` appears on the same free table but has higher output pricing and is marked preview; defer unless the first two fail evaluation.
- **Free-tier billing safety.** Although the pilot uses the Free plan, the server must still classify the selected model explicitly as **free** and reject any paid/unknown-cost model before dispatch. A free plan key that receives a 402 or 429 must not trigger a paid model or a paid fallback.
- **Rate-limit handling.** Groq returns HTTP 429 with `Retry-After` when limited. Existing adapter mapping is `PROVIDER_UNAVAILABLE` with `retryAfterSeconds`; the UI must show a clear "try later / free capacity unavailable" outcome and never silently retry on a paid model.
- **Data handling.** Groq's data page says inputs/outputs are not retained by default, but system-reliability/abuse logs may retain data for up to 30 days unless ZDR is enabled; usage metadata (no content) is always retained; retention is in US GCP buckets. The pilot disclosure must state that questions/code are sent to Groq in the US, and that ZDR is a Groq account setting the student/operator can enable. Re-check the page and Groq's privacy/terms before activation; the current page is documentation evidence, not legal advice.
- **Availability and eligibility (Morocco).** No claim is made here that Groq signup, API access or payment-free free-tier use is available to a student in Morocco. The authorized operator must verify account creation and key issuance with a disposable test account before inviting students, and record the outcome. If Groq is not accessible, the fallback selection is OpenRouter (after re-checking its free limits) or a founder-approved server-funded lane.
- **Discovery and streaming.** Groq exposes `GET https://api.groq.com/openai/v1/models` and OpenAI-compatible Chat Completions. Live model discovery is **not** enabled in Phase 5C.1; the Phase 5C.2 plan must either implement a bounded live discovery call with server-side allowlist filtering or require manual model ids only. Streaming and usage must be verified live with synthetic prompts.

---

## 6. Decision requested from the founder

Approve or reject the following package (all under D-11 unless noted):

1. **First live provider:** Groq, BYOK student credential, OpenAI-compatible endpoint `https://api.groq.com/openai/v1`.
2. **Pilot model allowlist:** `openai/gpt-oss-120b` (primary candidate) and `openai/gpt-oss-20b` (alternate candidate), both classified `free` for the Free plan after live confirmation; no other upstream ids.
3. **Credential ownership:** per-student BYOK only; TaliBCode holds no shared provider key and incurs no provider spend during the first pilot.
4. **Fallback:** automatic fallback disabled for the first live pilot; if later enabled, free→paid remains prohibited and cumulative worst-case reservation plus conservative settlement apply.
5. **Data handling:** pilot disclosure naming Groq, the US processing region, retention/ZDR controls, and the fact that simulated/mock verification is not live provider interoperability; D-08 consent/age decision still required.
6. **Second provider (not now):** OpenRouter as the next BYOK candidate after separate approval; Cloudflare Workers AI only for a future server-funded free lane.

If the founder approves a different provider, update this document, the registry allowlist and the Phase 5C.2 plan before any live call.
