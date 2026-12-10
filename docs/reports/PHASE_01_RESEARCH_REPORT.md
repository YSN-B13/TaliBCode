# Phase 1 research report

**READY FOR REVIEW WITH LIMITATIONS** · 10 December 2026

## Objective and work completed

Determine how to deliver TaliBCode’s confirmed conversation-and-code-review MVP while preserving its educational purpose and student-facing scope. Reconciled the detached working checkout with the five authoritative documents at upstream d222e876e852e85c399c5030f04a2f74a542e09f. The PRD, vision and current agent guide match the Phase 0 pin. The working tree contains the older guide, local Phase 0 outputs and existing application edits.

Compared coding assistants, commercial development environments and educational systems, inspected five source repositories, examined hosted model access and license terms, and proposed behavioral fixtures. The deliverables are this report, the [competitive analysis](../COMPETITIVE_ANALYSIS.md) and the [open-source research](../research/OPEN_SOURCE_RESEARCH.md). No dependency, configuration, application source or approved product document was changed.

## Main findings and strategy

1. **Selective reuse has the best fit under the current constraints.** Weighted scores were hybrid 4.16/5, independent 3.65 and template fork 2.90. The closest fork, Vercel Chatbot, already has chat, but its data, account, tool, upload and telemetry choices would need separate decisions. If SDK compatibility or integration time proves poor, the independent strategy can overtake hybrid.
2. **TaliBCode’s product work is the response to a learner’s next attempt.** Own the mode contract, original system instructions, code-review feedback, progressive hints, EN/FR examples and educational rubric. Explain concepts directly. Invite prediction where useful, increase specificity after repeated failure, and allow an explicit switch to direct assistance. Validate independent transfer separately from assisted completion.
3. **Free access is a funding and capacity decision.** Cloudflare documents a shared daily allowance and model-specific metering. OpenRouter has request caps and endpoint-dependent privacy rules. Hugging Face’s inspected pricing page lists no included monthly credits for free accounts. A provider’s free plan or open-weight model does not establish affordable access for an entire cohort.
4. **A passing stream can still teach the wrong thing.** Route tests can establish that the server passed the correct locale, mode, model and context. They cannot establish whether the resulting French explanation is correct or whether the learner can solve a related exercise.

## Infrastructure and ownership

Evaluate Vercel AI SDK core and React bindings for streaming/model adapters, react-markdown for safe formatted output and existing Next.js routes and styles for the UI. assistant-ui is a conditional option if accessible thread/composer behavior becomes costly. Keep the product-specific model allowlist, charge disclosure, consent, session isolation, error mapping and bilingual policy under TaliBCode control. The source supplement identifies specific implementation paths and license gates. No dependency is approved by this recommendation.

For a pilot feasibility check, compare a capped Llama 3.3 free-access lane with an explicitly selected paid model. Confirm country eligibility, terms, credentials, hard spend limits, availability, EN/FR code review and request cancellation before advertising either. A service failure should preserve the student’s input and offer a deliberate next action. Tools, file access, code execution and durable accounts/history are unnecessary for the initial comparison.

## Testing recommendations

Start with a small unit/integration runner for policy, bounded context, isolation and mock streams, plus Playwright against a production build. Reproduce the existing defect by navigating Debugging → System Design → Debugging. After each navigation assert exactly one visible hint disclosure across the entire page and the correct hint text. Add deterministic cancellation, duplicate-send, partial-failure and free-model-429 cases. Run ordinary CI without model keys. For real-model evaluation, use separate authorized runs, repeat bilingual scenarios across both modes, and record reviewer agreement, cost and observed failures. No tests were implemented or executed against a model in Phase 1.

## Founder decisions and research limitations

Approve mode default, switching and solution reveal (D-10), access/funding and spend limits (D-11), bilingual coverage (D-12), pilot cohort, consent and success gates (D-08/09), and guest identity, retention and hosting (D-14). D-13 covers license choice and asset rights, including the missing official logo. Future harness form (D-15) can wait. The SDK/package combination and provider terms need release-time verification. Local providers and devices were not benchmarked, Morocco availability was not tested and no live billable requests were made. Direct access to some commercial and publication sites was restricted; source coverage and evidence strength are recorded in the comparison.

## Proposed Phase 2 objective

Prepare a founder-reviewable technical design for one student submitting a snippet, receiving contextual feedback, switching modes and continuing in English or French. Specify session and credential boundaries, cost enforcement, stream states, failure behavior and acceptance fixtures, including a free model becoming unavailable. Technical design and implementation require a separate approval.
