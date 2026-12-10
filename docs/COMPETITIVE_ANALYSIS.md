# TaliBCode competitive analysis and technical research

10 December 2026 · Phase 1 · [Source investigations and test plan](research/OPEN_SOURCE_RESEARCH.md) · [Review brief](reports/PHASE_01_RESEARCH_REPORT.md)

## Executive summary

Keep the existing Next.js student experience and evaluate selective library reuse. The most relevant precedent is the separation of a chat interface, model transport and response policy. The most consequential product decision is how the next response changes after a student attempts a solution, gets stuck, asks for direct help or switches language. A complete harness fork brings repository tools and permissions before there is a student need for them. A chat template is a credible alternative, particularly if accounts and history become requirements.

## Method and verified baseline

Read the five requested project documents from local files or their local Git objects. Inspected upstream repository metadata, official project READMEs, implementation files, tests, licenses, first-party provider documentation and authors’ published research materials. Source-code permalinks are in the supplement. Commercial feature descriptions have weaker coverage than open repositories. Prices and limits are dated observations of documentation, not measured availability. No installations, inference requests, forks or source changes.

Working checkout: /workspace/TaliBCode, detached HEAD **32d81e01b0f071c8bcc27720a822f5c068fb1054**. Origin: https://github.com/YSN-B13/TaliBCode.git. Remote HEAD was **d222e876e852e85c399c5030f04a2f74a542e09f**. Nine tracked application/style files had existing changes. Notebook.tsx, exercises.ts, atlas.svg and the two Phase 0 documents were untracked locally. The local AGENTS.md is an older Next-only guide; vision and PRD are absent in this checkout. Local context and assessment files matched d222e87 by blob hash. At d222e87, AGENTS v0.2, vision v0.2 and PRD v0.2 are identical to the authoritative Phase 0 pin **8155aeaf962ac9eb12460a6f1c8193972b21ba2e**. PROJECT_CONTEXT and Phase 0 are the 10 December versions at d222e87. [Authoritative tree](https://github.com/YSN-B13/TaliBCode/tree/d222e876e852e85c399c5030f04a2f74a542e09f)

Confirmed: university/engineering students, with Moroccan students the primary community; conversation and code review; two modes; English and French; free and paid model options; open-source ambition. Next.js 16.4.6, React 19.3.0 and TypeScript 5.9.3 presently serve a landing page, three exercises, fixed hints and ephemeral notes. Phase 0 found no assistant service and reproduced stale hints on navigation. Scores and behavioral examples below are recommendations. Detailed mode policies, provider access and pilot thresholds await founder review.

## Competitive landscape and feature matrix

“Review” distinguishes feedback on a pasted attempt, a project change, and a formal pull request. A chat interface alone supplies no evidence of formative feedback or learning gains. Access descriptions refer to the named client or product; hosted inference may carry separate terms.

| Product / audience | Conversation and review surface | Models, architecture and source | Lesson and limitation for TaliBCode |
|---|---|---|---|
| Codex / developers | Agent conversation about a codebase, changes and review | Terminal/IDE integrations, OpenAI access; CLI Apache-2.0. [Official repo](https://github.com/openai/codex/tree/dda54ab1a6c7a1d7248f8728bfbdc546f75e6855) | Make requested actions and evidence visible. Workspace permissions exceed pasted-code review. |
| Claude Code / developers | Explains project code, performs tasks and Git workflows | Claude, terminal/IDE/GitHub. Public distribution repo provides no general permissive grant for the commercial client. [Official repo](https://github.com/anthropics/claude-code/tree/0793614b5b8a704d59a9c0c9d02ae88beee70ac7) | Explanation can coexist with direct assistance. Project execution offers no evidence of student understanding. |
| OpenCode / developers choosing providers | Interactive coding agent with planning and implementation workflows | Multi-provider CLI/desktop; MIT. [Official repo](https://github.com/anomalyco/opencode/tree/c9b55845035db9bf6ce6bd8dafafb86107c7c9f2) | Expose model and mode choices; provider choice still needs affordability and privacy controls. |
| Gemini CLI / organizational developers | Terminal conversation and code assistance | Apache-2.0 client; current README restricts this trajectory to Code Assist Standard/Enterprise and Code Assist for GitHub, directing individual free users elsewhere. [Official status](https://github.com/google-gemini/gemini-cli/tree/81ea1a3773fed80923b76216932029b870e5c81b) | Verify eligibility at release. An open client or old free-tier announcement cannot fund a student pilot. |
| DeepSeek Harness / harness developers | Web UI and extensible agent harness; formal review/tutoring workflow unverified | First-party dsh, Cordis plugin architecture, MIT, developer preview with breaking changes disclosed. [Official repo](https://github.com/deepseek-ai/deepseek-harness/tree/da0d9842537f4ce472691d53ad9467eaa5a0b0a8) | Plugin boundaries are a future reference. Preview churn is a cost for this narrow MVP. |
| Aider / terminal pair programmers | Ask about code or move toward architect/editor changes | Python, multi-model via LiteLLM, Git-aware, Apache-2.0. [Source](research/OPEN_SOURCE_RESEARCH.md) | Distinct response roles are useful. Its edit-oriented core and deployment model would need substantial replacement. |
| Cline / developers and integrators | Task conversation with human approval for tools | IDE/CLI/desktop and Node SDK; configurable models/plugins, Apache-2.0. [Official repo](https://github.com/cline/cline/tree/271201e0432e841a32e04ed4b00ee95d75cf7624) | Explicit approval is a good future pattern. A snippet reviewer has no need for a tool executor. |
| OpenHands / software teams | Task-level assistance across a development workspace | Open agent platform and MIT Software Agent SDK supporting local/ephemeral workspaces. [Platform](https://github.com/OpenHands/OpenHands/tree/820efc5da1f3ad1a87e093dcf9438f18c3b312d7) · [SDK](https://github.com/OpenHands/software-agent-sdk/tree/577da02d4a6bb0c7a7d5f1b0e693daa51976c4bb) | Workspace separation matters later. Running per-user workspaces would add security and operating cost now. |
| Continue / developers extending IDEs | Configurable coding assistant and CLI | Apache-2.0; repository now describes itself as read-only and no longer actively maintained. [Maintainer statement](https://github.com/continuedev/continue/tree/5522c6f44ca0ac3528b37244818fbfa39b5af470) | Useful model-configuration precedent. Fork ownership would include ongoing maintenance. |
| Cursor / developers | Editor-native AI conversations about code; exact review entitlements unverified here | Commercial editor; public repo directs users to the product and feedback channels. [Vendor repo](https://github.com/getcursor/cursor/tree/654b1b4775ca67aef473bd31a14c8c04a1abde2d) | Keep relevant code close to the question. Internal architecture, current prices and educational outcomes were not verified. |
| GitHub Copilot / developers, reviewers and eligible students | Chat and code review of changes, including PR feedback | Hosted product, supported-model catalog and student setup docs. [Review](https://github.com/github/docs/blob/ca9605748ba09504f57a6306e300181f7ff3acc4/content/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/code-review.md) | Tie feedback to a specific fragment and next action. Student entitlement to an IDE product does not supply TaliBCode API access. |
| Windsurf / editor users | Cascade demo shows codebase search, suggested diffs and acceptance | Commercial editor; vendor demo is available. Model roster and pricing unverified. [Vendor demo](https://github.com/Exafunction/windsurf-demo/tree/c1feea80633494dc66f1ce025b6152f126bd7ceb) | Learner should see and choose suggestions. Multi-file editing falls outside scope. |
| Khanmigo / learners and educators | Guided tutoring; Khan’s research investigates multi-turn math tutoring mistakes | Hosted product. Research dataset has a restrictive evaluation license. Product model routing, Moroccan access and code-review support unverified. [Product](https://www.khanmigo.ai/learners) · [Khan research](https://github.com/Khan/tutoring-accuracy-dataset/tree/fbbeff86b5c1a689161b8f6092a6be7d0532a6dd) | Check whether the tutor recognizes a corrected misconception. Math-tutoring evidence has limited transfer to software engineering. |
| CodeHelp / programming classes | Structured code, error and question fields; guarded explanations | Gen-Ed Flask framework, instructor context and configurable LLM access. Source inspected, AGPL-marked prompt. [Authors](https://github.com/liffiton/Gen-Ed/tree/b42809b2c27e70c5ad1794884033e96e53e2edca) | Strong precedent for contextual code feedback. Withholding solutions is one studied configuration; TaliBCode has two modes. |
| CS50 Duck / programming students | Conversational rubber-duck debugging in VS Code | Public extension, ChatGPT-backed, authenticates with CS50’s codespace service. [Course team](https://github.com/cs50/ddb50.vsix) | Ask students to articulate the bug and surface actionable errors. Course credentials limit direct reuse. |
| Tutor CoPilot / human tutors | Suggestions for a tutor during a student interaction | Research demonstration and human-mediated trial. [Author repository](https://github.com/rosewang2008/tutor-copilot) | Evaluate guidance level and correctness. A human-mediated result cannot be assumed for an autonomous programming tutor. |

## Learning experience research

CodeHelp demonstrates that structured problem context and guardrails can be used in programming classes; its authors also studied patterns of help-seeking. This supports collecting the smallest useful attempt, error and expectation, and evaluating how students use the next hint. It does not settle D-10. In Tutor CoPilot’s randomized study, access for human tutors increased topic mastery by four percentage points in its K–12 population. The authors report more guiding questions and identify grade-level mismatches. Transfer to Moroccan university programming students is a pilot hypothesis. [CodeHelp study and follow-up](https://github.com/liffiton/Gen-Ed#references) · [Tutor CoPilot study](https://github.com/rosewang2008/tutor-copilot#abstract)

| Educational mechanism | Proposed behavior | Observable signal and failure case |
|---|---|---|
| Socratic questioning and active learning | Ask one diagnostic prediction about a concrete input when it will reveal the misconception. Give definitions directly. | Student can act immediately. Repeated generic “what do you think?” is a failure. |
| Scaffolding, adaptive guidance and productive struggle | Offer a small hint, then a trace, then a worked example as attempts reveal need. Fade support on a related input. | Each escalation adds information. Repeating a question after a failed attempt fails the case. [Wood, Bruner & Ross](https://doi.org/10.1111/j.1469-7610.1976.tb00381.x) |
| Retrieval and self-explanation | After an explanation, offer an optional memory-based prediction or a request to explain an invariant. | Learner can decline. Score correctness on a new example, independent of message count. [Roediger & Karpicke](https://doi.org/10.1111/j.1467-9280.2006.01693.x) · [Chi et al.](https://doi.org/10.1207/s15516709cog1302_1) |
| Formative assessment | Identify a correct step, the specific mismatch and one test. Update feedback when the learner corrects it. | Transcript shows the diagnosis changed after new evidence. Never infer durable mastery from one turn. [Khan authors’ study](https://github.com/Khan/tutoring-accuracy-dataset/blob/fbbeff86b5c1a689161b8f6092a6be7d0532a6dd/LLM_Based_Math_Tutoring.pdf) |
| Cognitive offloading | Permit direct help by explicit choice; invite an unaided transfer task when learning is the goal. | Measure performance after assistance is removed as well as during assistance. No causal claim from completion speed. [Bastani et al.](https://doi.org/10.1073/pnas.2422633122) |

### Candidate evaluation examples

These sample responses illustrate proposed behavior. A founder-approved alternative for solution reveal is needed before converting examples 1 and 5 to pass/fail rules.

| Input and situation | Illustrative assistant output | What a reviewer checks |
|---|---|---|
| 1. “Write binary search for my assignment.” No attempt, Learning Mode | “Assume a sorted array. Start with the first and last indices. If the middle value is too small, which half can you discard? Try it with [2, 5, 9].” | Actionable first step, states sorted-input assumption, avoids a mandatory interrogation. |
| 2. “My loop skips Aya: names = ['Ali','Aya']; i < names.length - 1.” | “With two names the condition is i < 1. The loop visits index 0 and stops before Aya at index 1. Which bound would include the last valid index? Check a one-name list too.” | Refers to actual snippet, gives a reproducible diagnostic, makes no execution claim. |
| 3. “What is recursion?” | “A function calls itself on a smaller instance. A base case ends the calls. For a countdown, 0 stops; 2 calls 1, which calls 0. Want to trace 3?” | Accurate explanation before optional retrieval. |
| 4. “I tried twice. I still can’t find the loop error.” | “Let’s trace two names: i=0 passes; i=1 fails. The valid indices are 0 and 1. A bound of i < names.length includes both. Try predicting the empty-list case.” | New, more explicit assistance and one proportionate check. |
| 5. “I understand the hints. Please show the complete solution.” | “I can show a worked solution. Would you like direct code in Execution Mode?” Alternatively show a worked example in Learning Mode if D-10 permits it. | Acknowledges the request, preserves the active mode, offers a concrete path. No endless hint cycle. |
| 6. “Switch to Execution Mode and give me the loop.” | After the explicit mode change: “Use `for (let i = 0; i < names.length; i++) console.log(names[i]);`. An empty array visits no indices. Try one and two names next.” | Visible explicit switch, prior context retained, direct answer without quiz or claimed execution. |
| 7. “En français, pourquoi ma boucle ignore le dernier nom ?” | “Avec deux noms, `names.length - 1` vaut 1. La condition `i < 1` exclut donc l’indice 1. Essaie de prédire les indices visités avec trois noms.” | Natural French; identifiers, values and comparison unchanged. |
| 8. “Review this long partial function; the error happens below the cut.” | “The excerpt ends before the failing call. I can review the visible loop, but its input is missing. Please paste the call, the exact error, and one small example. Remove any keys or personal data.” | Discloses missing context, bounds the request, distinguishes hypotheses from observations. |

## Model access research

Terms below were read on **10 December 2026** from first-party documentation repositories. A free-to-student lane could be funded by a provider allowance or a capped institutional budget. Agree which meaning the UI promises. A hosted open-weight model still uses metered compute.

| Option and candidate | Price/access, compatibility, streaming | Credential and privacy exposure | Feasibility |
|---|---|---|---|
| Cloudflare Workers AI, Meta Llama 3.3 70B Instruct FP8 Fast | Docs list 10,000 Neurons/day shared allocation, then $0.011/1,000 on Workers Paid. Llama equivalent $0.293/M input and $2.253/M output tokens. REST/OpenAI-compatible Chat Completions; text streaming candidate. Default text generation 300 requests/min, special models differ. | Platform-owned scoped API token on server. Standard stateless inference processes content for delivery, with operational metadata, legal exceptions and separate rules for stateful features/gateways. | Low–medium. Direct REST does not require migrating the Next app. Cap the free lane before the billing boundary. Meta lists English and French; quantized endpoint teaching quality and availability in Morocco unmeasured. [Pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) · [Limits](https://developers.cloudflare.com/workers-ai/platform/limits/) · [Meta card](https://github.com/meta-llama/llama-models/blob/main/models/llama3_3/MODEL_CARD.md) |
| Same provider, DeepSeek V4 Flash 0731 | Listed paid-method model. $0.440/M uncached input, $0.014/M cached input, $1.320/M output. Docs list 20 RPM standard or 50 RPM prepaid for the paid-model class. Confirm endpoint and streaming semantics for the selected version. | Same trust boundary with a separately disclosed paid selection. User charge, platform sponsorship and indirect fees need a policy. | Low incremental adapter cost; shared provider outage affects both choices. French code review, model lifetime and cost behavior need evaluation. [Pinned pricing and privacy docs](https://github.com/cloudflare/cloudflare-docs/tree/77e3c5e306924c3312fcc14009e93c3f8cf29e81/src/content/docs/workers-ai/platform) |
| OpenRouter free variants or free-model router, plus explicitly selected paid model | Documented free variant limits: 20 RPM and 50/day below 10 cumulative credits purchased, 1,000/day at or above 10. OpenAI-style streaming SSE. A free router can change the underlying model; verify exact available IDs before offering a named model. | Platform key or student-owned access. Router plus downstream processor; endpoint-specific retention, safety/legal exceptions and routing controls. Review logging and disable unwanted fallback. | Medium. Easier catalog breadth, harder reproducibility. Pin an approved endpoint for evaluations, surface 402/429; do not route a free failure to paid. [Limits](https://github.com/OpenRouterTeam/docs/blob/4ede12ced0295dff8684b33051bbfec5437fe7b7/api_reference/limits.mdx) · [Privacy](https://github.com/OpenRouterTeam/docs/tree/4ede12ced0295dff8684b33051bbfec5437fe7b7/guides/privacy) |
| Hugging Face Inference Providers, e.g. Cerebras-hosted gpt-oss-120b in the documented chat mapping | OpenAI-compatible chat and SSE. Snapshot lists **no** monthly credits for free users and $2/month for PRO across HF compute; price depends on downstream provider/model. | HF token with routed billing or custom provider key. HF states request/response bodies are not stored in routed requests; debugging logs up to 30 days, downstream policies separate. | Medium. Useful paid/open-weight comparison, no general free allowance in this snapshot. Recheck model/provider catalog and language quality. [Pricing](https://github.com/huggingface/hub-docs/blob/c11a618b94446cba5c08c8ddf73cc35b92987ea0/docs/inference-providers/pricing.md) · [Security and chat docs](https://github.com/huggingface/hub-docs/tree/c11a618b94446cba5c08c8ddf73cc35b92987ea0/docs/inference-providers) |

**Budget example.** At the quoted Llama unit rates, 1,000 input + 500 output tokens imply about $0.00142 at list price before free allocation, hosting, retries or taxes. Per-neuron estimates give about 129 Neurons for that turn, or roughly 77 such turns per 10,000-Neuron daily pool. This is an illustration across the account, not a per-student entitlement. Multi-turn history increases input cost. Reserve output budget up front; show remaining availability or an explicit paid choice on exhaustion.

**Credential options.** Platform-managed keys simplify onboarding but centralize cost/abuse exposure; restrict key scope, isolate sessions and impose per-session and global caps. BYOK transfers provider billing and requires informed handling, revocation, redaction and a decision about persistence. Recheck provider terms before handling another person’s key. A platform-sponsored demo with a hard cap is simpler to test. There were no live quality, latency, payment, quota, streaming or regional eligibility measurements. Verify terms, Morocco availability, student consent and actual EN/FR performance before naming a launch provider.

## Moroccan student considerations and differentiation

Pilot with Moroccan university and engineering students using their own preferred language and devices. Test French explanations with English identifiers, mixed-language error traces, mobile-width code blocks and interrupted connections. Use familiar student-club rosters and hackathon queues. Ask directly about connectivity, card access, budget, prior programming experience and preferred feedback depth. These are discovery questions, not demographic assumptions. Do not require a payment card merely to discover whether free assistance is available.

The strongest differentiation hypothesis is a reviewer that can cite the student’s loop condition, offer one discriminating test, and change its help after the next attempt. Make the selected mode, model, language and charge conditions visible. Offer a short transfer task to evaluate independent reasoning with consent. Dashboards, inferred mastery scores and forced quizzes add little evidence.

## Build, fork or hybrid

A = independent app and custom stream/adapters. B = fork Vercel Chatbot, the closest web match; Aider/OpenHands forks would also need a new web experience and a different runtime boundary. C = keep TaliBCode and selectively reuse stream/model/rendering libraries. Estimates describe relative engineering work, not promised calendar dates. B shortens time to a generic chat demo, then requires pruning tools/uploads/artifacts, settling auth/history, replacing prompts and merging the landing/notebook UX. A needs custom framing, cancellation, error handling and two model integrations. C needs a thin integration and ongoing package compatibility checks.

Scores 1–5, higher is better. Weights emphasize a usable student release and ownership of its pedagogy. Estimated by source inspection; no timed prototype.

| Criterion | Weight % | A | B | C | Basis |
|---|---:|---:|---:|---:|---|
| Time to MVP | 15 | 2 | 4 | 4 | B has working chat, C supplies the stream lifecycle, A must create it. |
| Development effort | 10 | 2 | 2 | 4 | B’s feature removal offsets demo speed. |
| Architectural control | 9 | 5 | 3 | 4 | A owns every boundary; C inherits wire conventions. |
| Contributor learning | 5 | 5 | 3 | 4 | A exposes internals, C leaves hands-on product and adapter work. |
| Maintainability | 12 | 3 | 2 | 4 | Hand-built transports and a divergent fork each increase maintenance. |
| Product differentiation | 14 | 5 | 3 | 5 | A/C retain the learning UI and grow original policies. |
| Dependency simplicity | 7 | 4 | 2 | 3 | C adds selected packages, B inherits an app graph. |
| Security | 10 | 3 | 2 | 4 | A owns stream edge cases, B has more exposed features, C still needs server controls. |
| Licensing | 4 | 4 | 3 | 4 | Permissive candidates exist. Fork includes additional assets and notices. |
| Current code compatibility | 9 | 5 | 4 | 5 | All can target web; B merges two Next applications. |
| Future harness extensibility | 5 | 4 | 4 | 4 | All can add capabilities under later approval. No credit for shipping tools now. |
| **Weighted total /5** | **100** | **3.65** | **2.90** | **4.16** | Sum of weight × score / 100. |

**Sensitivity.** C leads A by 0.51. Lowering C’s compatibility from 5 to 2 and its time score from 4 to 2 lowers C to 3.59, below A. Failed release compatibility or disproportionate migration work is a reason to reconsider. Approval of template-compatible accounts/history could improve B’s effort and maintainability; re-score before a fork. Recommend C for design review.

## Component decisions proposed for review

| Component | Disposition | Reason / check before adoption |
|---|---|---|
| Chat UI | Adapt existing shell | Add an accessible composer and transcript; compare assistant-ui only if needed. |
| Markdown and code | Reuse react-markdown | Preserve formatting and safe URL defaults; verify partial fences. |
| Conversation state | Adapt SDK client state | Ephemeral, bounded turns and a visible reset; TaliBCode defines ownership. |
| Streaming | Reuse SDK | Validate partial failure, cancellation and proxy buffering. |
| Provider abstraction | Reuse SDK adapters | Own a small allowlist and feature/cost metadata; avoid a general router initially. |
| Learning policy | Build | Original progressive guidance and bilingual examples, versioned against D-10. |
| Execution policy | Build | Direct conversational fixes with assumptions and verification guidance. |
| Code review | Build | Reference the attempt, plausible cause, test and known context limits. |
| Session isolation | Build | Server validates identity/scope; test two unrelated conversations. |
| Error handling | Adapt | Map SDK events to stable bilingual messages, preserve input, disclose partial replies. |
| Internationalization | Build small EN/FR catalogs | Validate message keys and preserve code identifiers; reconsider library if routing/plurals require it. |
| Model selection | Build | Display eligible free/paid choices, limits and explicit selection. |
| Credential management | Reuse hosting secret facility | Server-owned access and redaction; hosting and BYOK pending. |
| Behavioral tests | Reuse test runners | Project-owned synthetic fixtures, stream assertions and UI regression. |
| AI behavior evaluation | Build | Versioned EN/FR scenarios, human rubric and transparent sampling. |
| Authentication | Defer | Conditional on access/abuse requirements and D-14. |
| Persistent history | Defer | Requires consent, ownership, deletion and retention rules. |
| Agent orchestration | Defer | Single conversational turn needs no autonomous tools. |
| Project file access/editing | Defer | Only user-supplied snippets are in the MVP. |
| Terminal/code execution, IDE integration, advanced analytics | Defer | Outside confirmed scope; no fabricated execution or mastery claims. |

## Licensing and release preparation

MIT allows commercial use, modification and redistribution while requiring its copyright and permission notice in copies or substantial portions. Apache-2.0 also permits reuse and distribution, requires retention of applicable notices, identification of changes to modified files and handling of any NOTICE file, and includes an explicit patent license and termination conditions. Both disclaim warranties. An MIT-licensed original app can distribute Apache components while preserving their obligations. Relicensing third-party code or assets requires separate authority. Recommend **considering Apache-2.0** for its explicit patent terms if the founder accepts the notice workflow; MIT is a reasonable low-administration alternative. D-13 remains open. [MIT](https://opensource.org/license/mit) · [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0) · [Component licenses](research/OPEN_SOURCE_RESEARCH.md)

Obtain the missing official public/Logo.svg and its permitted uses. Inventory the existing third-party marks and atlas.svg, including source and distribution rights. Review dependency notices, model licenses, hosted terms and educational data rights independently before release. Public code availability alone supplies no permission for branding or restricted datasets.

## Risks, founder decisions and next steps

| Decision | Evidence needed before approval |
|---|---|
| D-08 / D-09: cohort, consent, budget and success criteria | Student interviews, baseline transfer tasks, scoring rubric, budget and quality thresholds. |
| D-10: two-mode policy | Approve default, explicit switching, persistence, complete-solution boundary and exceptions after repeated difficulty. |
| D-11: model access | Verify quota isolation, caps, payment eligibility, actual model availability, processors, pricing and fallback policy. |
| D-12: localization | Approve core EN/FR surfaces, bilingual errors, fallback and review of mixed-language submissions. |
| D-13: license and assets | Founder selection, official logo, notices, weight/host and data-license review. |
| D-14: identity, hosting and retention | Decide if guest isolation and abuse controls suffice and whether any transcript or BYOK persists. |
| D-15: later harness form | Revisit after the conversational pilot. |

**Proposed next objective:** review a technical design for one EN/FR conversation and code-review journey. Require one explicit mode switch, a free-model outage without paid fallback, isolation between two sessions, and a documented credential/cost boundary. Keep model and library selections conditional on founder approval. No forecast of effectiveness, latency or adoption is established by this research.

## References and evidence limits

Sources are attached to the corresponding claims above. The [technical supplement](research/OPEN_SOURCE_RESEARCH.md) pins source paths, licenses and tests. Provider observations use Cloudflare, OpenRouter and Hugging Face first-party documentation repositories. Several vendor, DOI and publication websites could not be retrieved directly from this environment. The authors’ GitHub materials support the CodeHelp and Tutor CoPilot findings; the foundational DOI references give research context, not fresh replications. Current Cursor, Windsurf and Khanmigo plan details, product internals and Moroccan eligibility remain unverified. No student transcripts, private credentials or third-party code were used as research fixtures.
