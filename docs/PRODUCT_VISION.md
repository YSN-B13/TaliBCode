# TaliBCode — Product Vision

| Document information | Value |
|---|---|
| Version | 0.2 |
| Status | Founder direction confirmed — detailed policies pending |
| Date | 2026-12-10 |
| Product | TaliBCode |
| Companion document | [PRD.md](./PRD.md) |

> **Decision status:** The founder has confirmed the seven product decisions recorded below. Detailed operating policies, milestones, and implementation choices remain proposed unless explicitly approved. Neither this document nor the PRD asserts that requirements have already been implemented.

## 1. Executive summary

TaliBCode is an open-source educational project whose long-term goal is an AI coding harness comparable in product category to Claude Code or Codex, differentiated by a learning-first approach for university and engineering students. The first release validates that experience through AI conversation and code review only. Its purpose is to help learners understand concepts, solve problems, explain their reasoning, and develop the ability to build software independently.

The product should be particularly relatable to Moroccan students while remaining accessible and relevant to learners internationally. Its identity should combine the credibility of a professional developer tool with the approachable experience of a learning environment.

**Central idea:** a working program is valuable; a learner who understands how to build, debug, and improve that program is more valuable still.

### Founder-confirmed decisions

| Dimension | Confirmed direction |
|---|---|
| Audience | University and engineering students, especially Moroccan students |
| Product category | Learning-focused AI coding harness |
| Assistance modes | Learning Mode and Execution Mode |
| First release | AI conversation and code review only |
| Model access | Multiple options, including free and paid models |
| Long-term ambition | Open-source educational project |
| Initial languages | English and French |

Execution Mode in the first release is interpreted as direct coding assistance in chat, not actual execution or autonomous edits. This interpretation and the detailed switching rules remain proposals for founder review.

## 2. Origin and problem statement

The founder's stated motivation is to address a pattern of AI-assisted programming in which students obtain complete solutions without understanding the underlying concepts. This is sometimes described as passive vibe coding. The concern is not the use of AI itself, but the way it is used.

The product is motivated by the following problems:

- A student can obtain correct-looking code without understanding how it works.
- Copying complete solutions can bypass opportunities to practice problem decomposition, debugging, and reasoning.
- Generic task-completion workflows may optimize for a finished artifact rather than a student's understanding.
- Learners need guidance that adapts to their questions and helps them make progress without unnecessarily taking over their work.

These are product hypotheses, not claims about every student or every competing AI tool. Their prevalence and severity in the target population must be validated through student interviews and product testing.

## 3. Vision and mission

**Vision (proposed wording):** A future in which students use AI to become more capable, independent software engineers, rather than becoming dependent on it to write software.

**Mission (proposed wording):** Make AI-assisted programming an active learning experience by combining contextual guidance, progressive hints, explanations, and feedback with practical coding tasks.

**Proposed brand message:** Don't just write code. Learn to think like an engineer.

## 4. Target users

### Primary audience

University and engineering students learning programming, with particular emphasis on Moroccan students. The initial pilot may include different experience levels; the specific cohort is still to be selected.

### Proposed early-adopter segments

| Segment | Typical need |
|---|---|
| Beginner programming student | Understand syntax, core concepts, errors, and basic problem-solving |
| Intermediate CS/engineering student | Translate a problem into a design, implement it, and debug independently |
| Student building a personal or university project | Learn unfamiliar libraries and engineering practices while making progress on a real application |

These segments describe experience levels within the confirmed audience; the first pilot cohort remains a founder decision. The product should not assume that all Moroccan students share a language preference, skill level, or device capability.

### Potential future audiences (not committed)

Self-taught developers, student clubs, educators, and universities. Institutional sales and classroom-management products are not established priorities.

## 5. Product philosophy

The following principles operationalize the founder's learning-first intent. They are proposed product decision rules.

1. **Learning before delegation.** Prefer interventions that build understanding instead of immediately completing a task for the learner.
2. **Guidance, not obstruction.** Give useful help at the appropriate depth. Do not force unnecessary questioning or withhold essential information when a learner is stuck.
3. **Practice in context.** Connect explanations to the student's actual problem, code, and goals.
4. **Progressive assistance.** Start with a useful explanation or hint, deepen assistance when needed, and use worked examples purposefully.
5. **Student agency.** Keep the learner informed and in control of consequential code changes, execution, and decisions.
6. **Evidence over confidence.** Treat demonstrated understanding, code behavior, and test results as stronger evidence than an AI's subjective judgment.
7. **Respect and accessibility.** Use clear, supportive language; avoid shaming learners for mistakes or their level of experience.
8. **Honesty.** Distinguish verified results from AI-generated suggestions. Do not invent execution results, learning progress, or mastery.

The founder has confirmed two assistance modes. Learning Mode emphasizes guidance and student reasoning; Execution Mode allows direct solutions and complete code. The proposed default is Learning Mode, with explicit user-controlled switching. In the first release, both modes operate through conversation and code review; automatic edits and runtime execution are outside scope. Detailed boundaries for complete solutions within Learning Mode remain to be approved.

## 6. Value proposition and differentiation

**For students who want to use AI while genuinely learning programming, TaliBCode is an AI coding mentor that helps them understand, practice, and improve their own work through contextual guidance and feedback.**

The core differentiation is the product's default interaction model and how success is measured, not merely the underlying LLM or chat interface.

| Task-completion-first workflow | TaliBCode's intended learning-first workflow |
|---|---|
| Optimize for producing an artifact | Optimize for useful progress and understanding |
| Complete a requested coding task | Help the student reason about and implement the task |
| Explain code when requested | Integrate explanation, hints, and feedback where useful |
| Verify that the software works | Encourage verification of both the software and the learner's understanding |

This comparison describes workflows, not categorical claims about Cursor, Codex, Claude Code, or other products. General-purpose assistants can also support learning. TaliBCode must demonstrate that its learning-first defaults create distinct value.

## 7. Core product experience (proposed)

| Mode | Intended experience | First-release capabilities |
|---|---|---|
| Learning Mode | Learn by doing, with guidance, hints and feedback | Conversational explanations, progressive hints, review of submitted code, optional understanding checks |
| Execution Mode | Obtain direct assistance when the learner chooses to prioritize completing a task | Conversational code generation, complete examples, suggested fixes and code review; no actual execution or file edits |

Both modes should preserve technical accuracy, user control and transparency. The proposed design makes the active mode visible and allows intentional switching. The student should not be silently moved into Execution Mode.

A student arrives with a coding question, an error, an exercise, or a project goal.

1. TaliBCode identifies the student's goal and relevant context, asking only necessary questions.
2. It chooses an appropriate intervention: explanation, hint, diagnostic question, code feedback, or worked example.
3. The student attempts the next step and shares code or reasoning.
4. TaliBCode reviews the attempt, explains relevant mistakes, and offers a next step.
5. When appropriate, the student demonstrates understanding through an explanation, a modification, or a related task.

Example: a student asks for help implementing binary search. Rather than automatically returning the entire function, TaliBCode can explain the invariant, ask the student to propose a midpoint calculation, review the attempt, and use a concrete test case to reveal a boundary error. If needed, it can escalate to a worked example under the Learning Mode policy.

This is a flexible interaction loop, not a mandatory sequence for every conversation.

## 8. Brand and experience direction

- Use the exact brand name **TaliBCode** and the existing official logo at `public/Logo.svg`.
- Maintain a distinctive, modern student-centered identity. The existing dark/purple direction can be refined rather than replaced without reason.
- The landing page should convey the contrast between passive vibe coding and learning with TaliBCode. It should not misrepresent competing products or shame their users.
- Reflect Moroccan student life through relevant examples, authentic language and context, and approachable messaging rather than relying on stereotypes or decorative clichés.
- Design for clarity, keyboard accessibility, responsive layouts, readable code, and low cognitive load.
- English and French are the confirmed initial languages. The proposed launch scope covers core UI and AI conversation in both languages; full localization depth remains to be confirmed. Arabic and Moroccan Darija are not committed for the first release.

## 9. Strategic pillars (proposed)

| Pillar | Strategic intent |
|---|---|
| Learning intelligence | Choose useful pedagogical interventions based on the task and learner's context. |
| Practical programming | Support real questions, code, debugging, and project work. |
| Student autonomy | Help students make decisions and build independent skills. |
| Trust and transparency | Be clear about AI limitations, permissions, and actual verification. |
| Student accessibility | Keep the product approachable and offer free and paid model options, testing affordability and availability with the target audience. |
| Open-source collaboration | Enable transparent development, reproducibility and community contributions under an appropriate open-source license. |

## 10. Product boundaries

TaliBCode is intended to be a learning-first AI coding product. It should not become merely a code-generation chatbot with education-themed branding.

**Confirmed first-release boundary:** conversation and code review only. Integrated editors, project-file access, terminal execution and autonomous changes are deferred.

**Additional proposed non-goals:**

- Feature-for-feature parity with full-scale coding agents or IDEs.
- A proprietary foundation model or a custom code editor built solely for differentiation.
- A comprehensive LMS, university administration system, or certification platform.
- Unverified claims about improved grades, guaranteed mastery, or employability.
- A broad autonomous coding system that changes or executes student projects without appropriate authorization.

These boundaries guide early product investment; they do not permanently prohibit future expansion.

## 11. Success and validation (proposed)

The product should be evaluated on learning outcomes as well as usability and adoption. Initial measures:

| Measure | Interpretation |
|---|---|
| Independent transfer-task success | Can the student solve a related problem without receiving its final solution? |
| Explanation quality | Can the student explain a relevant concept or decision in their own words? |
| Useful session completion | Does the learner achieve a meaningful next step or resolve a learning goal? |
| Repeat usage | Do students return for new coding problems? |
| Assistance quality | Are hints correct, proportionate, contextual, and appropriately actionable? |

A candidate North Star metric is the weekly number of learners who successfully demonstrate a skill on an independent transfer task. This requires a defensible assessment method and must not be inferred solely from chat volume or self-reported confidence.

Set quantitative targets after a pilot establishes a baseline. Learning gains should be tested with an appropriate comparison or pre/post assessment before making causal claims.

## 12. Long-term direction (proposed sequencing, not a delivery commitment)

- **Near term:** release a minimal conversational assistant with Learning Mode, Execution Mode and code review, supporting English and French and multiple model options.
- **Medium term:** explore project context, read-only tools, and adaptive assistance after validating the learning experience.
- **Long term:** develop an open-source learning-focused coding harness with controlled file operations, execution and verification capabilities, subject to technical and security review.

The founder has confirmed the open-source educational ambition, not a specific license, hosting or funding arrangement. Free and paid model options refer to model access; they do not establish a subscription business model. Provider availability, funding, credentials, quotas and cost disclosures require design decisions. Community governance and contribution guidelines should be established before public contributions are solicited.

## 13. Key assumptions and risks

| Assumption or risk | Validation or response |
|---|---|
| Students value understanding, not only rapid completion | Interview students; compare guided and direct-assistance experiences. |
| Progressive guidance improves learning without excessive friction | Test task completion, transfer learning, and abandonment. |
| The AI can give reliable programming explanations | Evaluate representative exercises and adversarial or ambiguous requests. |
| Student affordability and connectivity affect adoption | Investigate device access, language preferences, API costs, and connectivity during discovery. |
| AI can over-assess student mastery | Use observable evidence, explicit uncertainty, and clear assessment rubrics. |
| Project context can expose credentials or private code | Minimize data collection; enforce permissions and define retention before launch. |

## 14. Open founder decisions

The seven high-level decisions in section 1 are resolved. Remaining questions concern implementation and operating policy (see the PRD decision register):

- Which experience levels and pilot cohort should be prioritized within university and engineering students?
- Is Learning Mode the default, and when may it provide complete solutions without switching modes?
- Which form of harness (CLI, web workspace, IDE extension or combination) should follow the conversational release?
- Which free and paid model providers, access mechanisms, quotas and cost responsibilities are feasible?
- Should the initial bilingual scope cover the entire interface or only core flows alongside AI responses?
- Which open-source license, contribution and governance policies should apply?
- What privacy, retention, evaluation, release schedule and budget constraints apply?

## 15. Decision-making rule

Before adding a major feature, ask: Does it improve the student's ability to understand or independently perform a programming task? Does it solve a validated need? Does it preserve the student's agency and trust? Is it necessary for the current product stage?

If the benefit is mainly feature parity with another coding tool, defer it unless a validated user need justifies the investment.

## 16. Revision history

| Version | Date | Changes |
|---|---|---|
| 0.1 | 2026-12-10 | Initial draft based on founder statements and explicitly proposed product strategy. |
| 0.2 | 2026-12-10 | Incorporated seven founder decisions; defined dual modes, first-release boundary, bilingual direction, model access and open-source ambition. |
