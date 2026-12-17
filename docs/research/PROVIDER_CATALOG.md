# TaliBCode - Provider Catalogue Research (Phase 5B)

| Document information | Value |
|---|---|
| Version | 0.2 - Phase 5B registry record, reviewed in Phase 5C.1 |
| Date | 16 December 2026; reviewed 17 December 2026 |
| Status | Classification of the implemented Phase 5B provider registry. Planning/research evidence only; it activates no provider, credential or spend. Phase 5C.1 adds the connection-lifecycle distinction and first-live-provider review; the registry itself is unchanged. |
| Registry source | `lib/providers/registry.ts` (`PROVIDER_CATALOGUE_VERSION = "2026-12-16.1"`) |
| Related documents | [Provider management spec](../specs/PROVIDER_MANAGEMENT.md), [Live provider readiness spec](../specs/LIVE_PROVIDER_READINESS.md), [First live provider selection](./FIRST_LIVE_PROVIDER_SELECTION.md), [ADR-015](../decisions/ADR-015_PROVIDER_MANAGEMENT.md), [Phase 5A AI integration report](../reports/PHASE_05_AI_INTEGRATION_REPORT.md), [AI infrastructure spike](./AI_INFRASTRUCTURE_SPIKE.md) |

> **Scope and method.** The table records how TaliBCode classifies each requested provider in this repository. `status` describes implementation state inside TaliBCode, not whether a live account, key or request has been exercised. Official documentation URLs are the sources stored in the registry; each entry carries `verificationDate: "2026-12-16"`. Provider APIs, model ids, prices and free tiers change frequently; every entry must be re-checked against the linked official documentation before any live activation (D-11). No provider was contacted and no credential was validated in Phase 5B.

---

## 1. Status vocabulary

| Status | Meaning |
|---|---|
| `available` | The reusable OpenAI-compatible adapter path exists and deterministic mock test/discovery/chat flows work. This is **not** a claim of live verification, pricing accuracy or permitted production use. |
| `experimental` | Compatibility layer, local endpoint or custom endpoint whose upstream behavior or support carries documented caveats; mock-tested only. |
| `planned` | No implemented adapter or auth flow. UI exposes the entry as not configurable; no success or connection can be created. |
| `unavailable` | Reserved for a provider that must be shown but cannot be integrated. Currently unused. |

Integration classification is stored with category (`cloud`, `oauth`, `local`, `custom`), protocol (`openai-compatible`, `native`, `none`), auth methods, model discovery support, streaming/usage flags, pricing evidence (`published`, `partial`, `unknown`), hard limitations and model limit. Every catalogue entry has non-empty limitations and at least one mock model limit.

## 2. Provider registry (20 entries)

All rows were reviewed for registry classification on **2026-12-16**. Base URLs are the documented defaults stored in the registry; providers marked custom/local require user-supplied or local endpoints and strict endpoint validation.

| Provider (id) | Category | Status | Protocol / auth | Discovery | Default base URL | Pricing evidence | Official source(s) | Limitations / notes |
|---|---|---|---|---|---|---|---|---|
| Mock provider (`mock`) | custom | available | openai-compatible / none | Yes | n/a (in-repo only) | published (zero cost) | No external docs — deterministic fixture in `mock-adapters.ts` | Never contacts network or real provider; intentionally mock-only testing surface. |
| OpenAI (`openai`) | cloud | available | openai-compatible / api-key | Yes | `https://api.openai.com/v1` | published | [API reference](https://platform.openai.com/docs/api-reference), [API keys](https://platform.openai.com/api-keys) | Live calls disabled pending Phase 5A gates; model ids/limits/prices must be re-checked. |
| Anthropic (`anthropic`) | cloud | experimental | openai-compatible / api-key | No | `https://api.anthropic.com/v1` | published | [OpenAI SDK compatibility](https://docs.anthropic.com/en/api/openai-sdk), [Console keys](https://console.anthropic.com/settings/keys) | Uses OpenAI-compatibility layer, not native Messages API; manual model ids; live calls disabled. |
| Google Gemini (`google-gemini`) | cloud | experimental | openai-compatible / api-key | Yes | `https://generativelanguage.googleapis.com/v1beta/openai` | published | [OpenAI compatibility](https://ai.google.dev/gemini-api/docs/openai), [API key](https://aistudio.google.com/app/apikey) | Documented OpenAI-compatible endpoint, not native Gemini API; mock fixtures mark some models unknown cost. |
| Groq (`groq`) | cloud | available | openai-compatible / api-key | Yes | `https://api.groq.com/openai/v1` | published | [OpenAI compatibility](https://console.groq.com/docs/openai), [Keys](https://console.groq.com/keys) | Mock fixtures mark models unknown cost, so manual confirmation is required before chat selection. |
| Mistral AI (`mistral`) | cloud | available | openai-compatible / api-key | Yes | `https://api.mistral.ai/v1` | published | [API docs](https://docs.mistral.ai/api/), [Console keys](https://console.mistral.ai/api-keys/) | Mock fixtures mark discovery results unknown cost; model ids/prices must be confirmed. |
| OpenRouter (`openrouter`) | cloud | available | openai-compatible / api-key | Yes | `https://openrouter.ai/api/v1` | published | [API reference](https://openrouter.ai/docs/api-reference/overview), [Keys](https://openrouter.ai/keys) | Free variants have account daily limits and can change; free/paid variants may share a name and cost class must be confirmed. |
| Cloudflare Workers AI (`cloudflare-workers-ai`) | cloud | experimental | openai-compatible / api-key + 32-hex account id | No | `https://api.cloudflare.com/client/v4/accounts` (account-scoped) | published | [OpenAI compatibility](https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/), [API tokens](https://dash.cloudflare.com/profile/api-tokens) | Account-scoped base URL; discovery not implemented (manual model ids); Neurons are account-wide, so free allocation is not per student. Phase 5A recommends this as a future free-lane candidate, not activated. |
| Together AI (`together`) | cloud | available | openai-compatible / api-key | Yes | `https://api.together.xyz/v1` | published | [Chat completions](https://docs.together.ai/reference/chat-completions), [API keys](https://api.together.ai/settings/api-keys) | Live disabled; model ids/limits/prices must be re-checked. |
| DeepSeek (`deepseek`) | cloud | available | openai-compatible / api-key | Yes | `https://api.deepseek.com/v1` | published | [API docs](https://api-docs.deepseek.com/), [Platform keys](https://platform.deepseek.com/api_keys) | Live disabled; model ids/limits/prices must be re-checked. |
| xAI (`xai`) | cloud | experimental | openai-compatible / api-key | Yes | `https://api.x.ai/v1` | partial | [API reference](https://docs.x.ai/docs/api-reference), [Console](https://console.x.ai/) | Pricing and availability still changing; live disabled. |
| Cohere (`cohere`) | cloud | experimental | openai-compatible / api-key | No | `https://api.cohere.ai/compatibility/v1` | published | [Compatibility API](https://docs.cohere.com/docs/compatibility-api), [API keys](https://dashboard.cohere.com/api-keys) | Uses compatibility API; model discovery not implemented (manual ids). |
| GitHub Models (`github-models`) | cloud | experimental | openai-compatible / api-key | No | `https://models.inference.ai.azure.com` | partial | [GitHub Models docs](https://docs.github.com/en/github-models), [Tokens](https://github.com/settings/tokens) | Rate limits/model availability depend on GitHub account tier; discovery not implemented. |
| Azure OpenAI (`azure-openai`) | cloud | planned | native / api-key | No | User-supplied endpoint | published | [Azure OpenAI reference](https://learn.microsoft.com/en-us/azure/ai-services/openai/reference), [Azure portal](https://portal.azure.com/) | Not implemented: deployment-scoped URL and `api-version` query parameter; dedicated adapter and live verification required. Fields are shown as planned metadata only and cannot be connected. |
| AWS Bedrock (`aws-bedrock`) | cloud | planned | native / api-key (future SigV4) | No | Region-scoped (not implemented) | published | [Bedrock API reference](https://docs.aws.amazon.com/bedrock/latest/APIReference/welcome.html), [IAM console](https://console.aws.amazon.com/iam/) | Not implemented: requires SigV4 request signing, region-scoped endpoint, credential model and live verification. |
| Ollama (`ollama`) | local | experimental | openai-compatible / none | Yes | `http://127.0.0.1:11434/v1` (customizable) | published (zero marginal cost) | [OpenAI compatibility](https://docs.ollama.com/api/openai-compatibility), [Ollama](https://ollama.com) | Loopback only and only outside production with explicit local endpoint authorization; model must be installed locally; TaliBCode never downloads models; live disabled. |
| LM Studio (`lm-studio`) | local | experimental | openai-compatible / none | Yes | `http://127.0.0.1:1234/v1` (customizable) | published (zero marginal cost) | [OpenAI-compatible endpoints](https://lmstudio.ai/docs/app/api/endpoints/openai), [LM Studio](https://lmstudio.ai) | Same local-only restrictions as Ollama; development only. |
| Custom OpenAI-compatible endpoint (`custom-openai-compatible`) | custom | experimental | openai-compatible / api-key | Yes | User-supplied required HTTPS endpoint | unknown | No single vendor source; endpoint must implement OpenAI chat-completions streaming shape | Public HTTPS only; loopback only in explicitly authorized development; TaliBCode cannot verify endpoint data handling, pricing or availability; cost class starts unknown and must be set by user for chat selection. |
| ChatGPT / OpenAI OAuth (`chatgpt-oauth`) | oauth | planned | none / oauth | No | n/a | unknown | [ChatGPT](https://chatgpt.com) (no third-party OAuth inference API documented in registry) | Planned only: no official third-party OAuth inference flow implemented; ChatGPT cookies/internal endpoints must never be reused; requires official developer registration, terms review and approved token flow. |
| GitHub Copilot (`github-copilot`) | oauth | planned | none / oauth | No | n/a | unknown | [GitHub Copilot docs](https://docs.github.com/en/copilot), [Copilot](https://github.com/features/copilot) | Planned only: no approved public inference API for third-party clients; subscription tokens, editor cookies and internal endpoints must not be scraped or reused. |

**Summary:** 20 providers — 7 `available`, 9 `experimental`, 4 `planned`, 0 `unavailable`. The deterministic mock provider is the only `mockOnly` entry.

## 3. Reuse decision: OpenAI-compatible adapters first

Phase 5B reuses the single `ChatModelGateway` port and the OpenAI-compatible streaming shape instead of adding a provider SDK or a second streaming protocol:

- **Reusable path implemented:** direct `fetch` SSE adapter from Phase 5A plus Phase 5B mock adapters. Providers documented as exposing an OpenAI-compatible chat-completions surface are classified `available` or `experimental` based on caveats (compatibility layer vs native API, missing discovery, partial pricing).
- **Native adapters deferred:** Azure OpenAI (`api-version`/deployment URL) and AWS Bedrock (SigV4) are heterogeneous enough that they remain `planned` until a dedicated adapter, credential model and live verification are approved. No integration is fabricated.
- **No per-provider SDKs added:** this avoids dependency sprawl, version coupling and new supply-chain exposure; `package.json` dependencies remain unchanged (Next.js, React, React DOM).
- **Discovery caveats:** providers with documented compatibility but no registry-configured discovery path (`anthropic`, `cloudflare-workers-ai`, `cohere`, `github-models`) require manual model entry. The UI states "Model discovery is not implemented for this provider. Add model ids manually." rather than pretending discovery worked.
- **Local providers:** Ollama and LM Studio remain `experimental` and development-only because a hosted student cannot rely on a local server and loopback endpoints are rejected in production.
- **Free-lane recommendation unchanged:** Phase 5A's recommendation of Cloudflare Workers AI with `@cf/qwen/qwen2.5-coder-32b-instruct` as a future free-lane candidate (OpenRouter fallback) remains unactivated and subject to D-11. The Phase 5B registry does not authorize spend.

## 4. OAuth and subscription providers

Both OAuth entries stay `planned`, non-configurable and protocol `none`:

- **ChatGPT/OpenAI OAuth:** no official third-party OAuth inference flow is implemented in this repository; reusing ChatGPT web cookies or internal endpoints is prohibited.
- **GitHub Copilot:** no approved public inference API for third-party clients is implemented; subscription tokens/editor cookies/internal endpoints must not be scraped or reused.

The UI shows a "Planned" status and an OAuth notice ("OAuth sign-in is not implemented. No simulated success is shown."). Any future integration must use an official registration/mechanism with PKCE, state validation, callback validation, secure server-side token storage and terms review. The OAuth buttons are not rendered as usable actions.

## 5. Credential, pricing and endpoint classification rules

- **API key providers** require a server-stored encrypted credential; keys are accepted only in write payloads and only masked hints are returned. Cloud providers that are configurable require `api-key` auth and an `apiKey` field (enforced by registry tests).
- **No-key providers** (`mock`, Ollama, LM Studio) can be created without a secret; the manager still stores an encrypted empty credential envelope so ownership and lifecycle are uniform, and rejects a supplied secret for a no-key provider.
- **Cost class is explicit data, not a price lookup.** Mock discovery fixtures assign `free`, `paid` or `unknown`; manual entry requires the user to choose. Models with `unknown` cost stay visible on a connection but are excluded from chat/fallback selection, so a free-to-paid or unknown-cost fallback cannot be saved or resolved.
- **Cloudflare account id** must be 32 lowercase hex characters; regions (`azure-openai` metadata, `aws-bedrock`) must match `^[a-z0-9-]{2,32}$`; API versions and deployment names have strict patterns. Unknown provider fields are rejected.
- **Custom/local endpoints** must pass strict URL validation (HTTPS public default, no credentials/query/fragment, default port 443, blocked private/loopback/metadata hosts, injected DNS address checks, no redirects/cache). Loopback with explicit non-privileged port and HTTP are allowed only when `NODE_ENV !== "production"` and `TALIB_ALLOW_LOCAL_ENDPOINTS=yes`.

## 6. Verification status and re-check procedure

What is verified in this phase:

- Registry tests confirm unique ids, honest status values, non-empty limitations, ISO verification dates, official HTTPS docs for non-mock available/experimental non-custom providers, no OAuth implementation claims, native providers planned, and field constraints.
- Mock tests verify connection management, credential encryption, opaque ids, discovery, manual ids with slashes, fallback rules and API security without touching a network or real credential.
- Browser tests verify the provider UI and `/chat` integration against deterministic mocks only.

What is **not** verified and must be re-checked before live activation:

1. Provider API compatibility, current base URLs, deprecated model ids and streaming edge cases against each linked official documentation URL.
2. Free-tier quotas, unit prices, billing rules and data-handling/retention terms (especially Cloudflare account-wide Neurons, OpenRouter free daily caps and pricing changes).
3. Credential ownership, key management, durable storage and retention (D-11, D-14).
4. Terms of service for any OAuth/subscription mechanism and official developer registration requirements.
5. Production environment gate: `TALIB_ALLOW_LOCAL_ENDPOINTS` must remain ineffective in production; `TALIB_CREDENTIAL_KEY` must be configured server-side.

No live provider request or credential validation was performed. Any claim of live availability, price or model quality would require separate founder authorization and evidence.

---

## 7. Phase 5C.1 classification review and distinction of states

Reviewed on **17 December 2026**. The 20 entries and status counts remain unchanged (7 `available`, 9 `experimental`, 4 `planned`, 0 `unavailable`). Phase 5C.1 adds a separate per-connection lifecycle in the UI/API (`lib/providers/store.ts`): `configured`, `mock-verified`, `live-verified` (reserved, unreachable in this build), `connection-error` and `disconnected`. Do not confuse these with catalogue status.

| Provider (id) | Catalogue-listed | Mock-compatible (configurable in build) | Can become configured / mock-verified | Can become connection-error | Can become live-verified | Planned / unavailable |
|---|---|---|---|---|---|---|
| `mock` | Yes | Yes (in-repo, mock-only) | Yes | Yes (mock test failure probe) | **Never** (mock-only by design) | Available |
| `openai` | Yes | Yes | Yes | Yes | No (live disabled) | Available |
| `anthropic` | Yes | Yes (manual model ids, compatibility layer) | Yes | Yes | No | Experimental |
| `google-gemini` | Yes | Yes | Yes | Yes | No | Experimental |
| `groq` | Yes | Yes (mock fixtures only; **not** live model evidence) | Yes | Yes | No | Available |
| `mistral` | Yes | Yes | Yes | Yes | No | Available |
| `openrouter` | Yes | Yes | Yes | Yes | No | Available |
| `cloudflare-workers-ai` | Yes | Yes (manual ids; no mock discovery) | Yes | Yes | No | Experimental |
| `together` | Yes | Yes | Yes | Yes | No | Available |
| `deepseek` | Yes | Yes | Yes | Yes | No | Available |
| `xai` | Yes | Yes | Yes | Yes | No | Experimental |
| `cohere` | Yes | Yes (manual ids) | Yes | Yes | No | Experimental |
| `github-models` | Yes | Yes (manual ids; no mock discovery) | Yes | Yes | No | Experimental |
| `azure-openai` | Yes | No | No | No | No | Planned |
| `aws-bedrock` | Yes | No | No | No | No | Planned |
| `ollama` | Yes | Yes in development only (loopback) | Dev only | Dev only | No | Experimental |
| `lm-studio` | Yes | Yes in development only (loopback) | Dev only | Dev only | No | Experimental |
| `custom-openai-compatible` | Yes | Yes in development only; public HTTPS validated, live custom endpoints disabled | Dev only | Dev only | No | Experimental |
| `chatgpt-oauth` | Yes | No (OAuth not implemented) | No | No | No | Planned |
| `github-copilot` | Yes | No (OAuth not implemented) | No | No | No | Planned |

Notes:

- "Mock-compatible" means a deterministic in-repo adapter path exists for testing the provider's connection/discovery/chat flow. It does **not** mean live interoperability, and mock chat is available only for `mock-verified` models with known cost class. Mock fixtures are frozen test data, not current provider catalogues.
- `groq`'s mock fixtures (`llama-3.3-70b-versatile`, `llama-3.1-8b-instant`) are stale relative to the official model page fetched 17 December 2026, which lists `openai/gpt-oss-120b` and `openai/gpt-oss-20b` as production models with published prices and marks `llama-3.3-70b-versatile` as enterprise/contact-sales. Live allowlisting must use re-checked official ids only.
- Official pages re-fetched for the first-live-provider review (17 December 2026): Groq [rate limits](https://console.groq.com/docs/rate-limits), [models](https://console.groq.com/docs/models), [your data](https://console.groq.com/docs/your-data), [OpenRouter limits](https://openrouter.ai/docs/api-reference/limits), [Cloudflare Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/), [Mistral usage/rate limits](https://docs.mistral.ai/deployment/laplateforme/tier/), [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing) and [Gemini API terms](https://ai.google.dev/gemini-api/terms). These were documentation reads only, not provider calls. The results and recommendation are in [FIRST_LIVE_PROVIDER_SELECTION.md](./FIRST_LIVE_PROVIDER_SELECTION.md).
- The registry verification dates remain `2026-12-16`; any future live activation must re-check all sources on the activation day. No OAuth flow, native Azure/Bedrock adapter, custom live endpoint or provider spend was added in Phase 5C.1.
