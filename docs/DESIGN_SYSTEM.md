# TaliBCode — Design System

| Document information | Value |
|---|---|
| Version | 0.2 - Phase 5B, documents the implemented interface |
| Status | Observed implementation, proposed for review. It is not an approved brand guideline or an accessibility conformance claim. |
| Date | 16 December 2026 |
| Source of truth | `app/globals.css`, `app/layout.tsx`, `components/`, `app/chat/`, `app/provider/` |
| Related documents | [Technical design](./TECHNICAL_DESIGN.md), [conversational prototype spec](./specs/CONVERSATIONAL_PROTOTYPE.md), [provider management spec](./specs/PROVIDER_MANAGEMENT.md), [Phase 4 report](./reports/PHASE_04_CONVERSATIONAL_PROTOTYPE_REPORT.md), [Phase 5B report](./reports/PHASE_05B_PROVIDER_MANAGEMENT_REPORT.md) |

> **How to read this document.** It describes the visual and interaction conventions that exist in the repository today. Tokens are the CSS custom properties actually defined in `app/globals.css`; components are the classes and markup actually used. If the code and this document disagree, the code wins and this document should be corrected.

## 1. Direction

TaliBCode is a learning studio, not a chat-product landing page. The interface is dark, quiet and code-first:

- A near-black canvas with slightly raised panels, one violet accent and a muted green for the assistant voice.
- Dense, readable notebook content; no decorative gradients, glass panels, glowing orbs or hero animation.
- The conversational panel is part of the exercise page, below the code and scratchpad, not a separate full-screen chatbot.
- Every simulated or limited capability is labelled in plain language. The UI never implies that code ran or that a paid model answered.

The existing dark/purple direction is retained; Phase 4 extends it rather than replacing it.

## 2. Tokens

Defined in `:root` in `app/globals.css`:

| Token | Value | Use |
|---|---|---|
| `--canvas` | `#101014` | Page background, select background |
| `--panel` | `#19191f` | Raised surfaces and cards |
| `--ink` | `#f3f1f5` | Primary text |
| `--muted` | `#b3b0be` | Secondary text, hints, metadata |
| `--line` | `#35333e` | Borders, separators, message rails |
| `--violet` | `#c2adfa` | Primary accent, focus ring, links, user rail |
| `--radius` | `12px` | Panel, fieldset, transcript, error and code-block corners |
| `--mono` | `ui-monospace, "Courier New", monospace` | Code, labels, metadata, eyebrows |

Additional literal values are intentionally limited to the assistant rail/code surface (`#6fae95`, `#b1decd`, `#131318`, `#151a18`, `#23222b`) and the error surface (`#6b3a34`, `#2a1b19`, `#ff8f7a`, `#ffb4a8`). If more states are added, promote these to tokens rather than scattering new hex values.

## 3. Typography

| Role | Rule | Example |
|---|---|---|
| Body | `16px/1.55 "Inter", Arial, sans-serif` | Paragraphs, messages, controls |
| Display heading | `h1`, `clamp(40px, 5.3vw, 78px)`, weight 600, letter-spacing `-.045em` | Exercise title |
| Section heading | `h2`, `clamp(28px, 3vw, 42px)`; panel heading `clamp(24px, 2.6vw, 32px)` | “Ask TaliBCode” |
| Sub-heading | `h3`, `23px`; simulation help `15px` | “Predict the output” |
| Lead | `18px`, max-width `460px` | Landing introduction |
| Body small | `13px` (`12px` for subtle hints) | Control hints, notices |
| Eyebrow / speaker / meta | `600 11px/1.5 var(--mono)`, uppercase, `.12em` tracking | “LEARNING STUDIO”, “TALIBCODE” |
| Micro meta | `600 10px/1.6 var(--mono)`, uppercase | Lane/model footer |
| Code | `13px/1.6 var(--mono)`; inline `13px/1.5` | Fenced and inline code |

Sentence case is used for actions and headings; uppercase is reserved for machine-like labels. Do not use all-caps for prose.

## 4. Layout and spacing

- Shared page container: `.wrap`, with a two-column `.desk` grid on wide screens (exercise navigation aside plus content) and one column on narrow screens.
- The conversation panel sits after the scratchpad and is separated by a top border and `44px` top margin.
- Control grid: two equal columns on wide screens (`minmax(0,1fr)`), stacked below the narrow breakpoint.
- Transcript: max height `440px`, vertical scroll, `overscroll-behavior: contain`, `16px` padding, `12px` radius.
- Composer and controls are vertical grids with `8–16px` gaps; actions wrap instead of shrinking.
- Long words and code use `overflow-wrap:anywhere`; code blocks scroll horizontally inside their own `pre` so the page never gains horizontal overflow.
- The mobile check is 390 px wide; the existing browser suite asserts `scrollWidth - clientWidth <= 0`.

## 5. Components

### 5.1 Shared shell

- Skip link to `#main-content` is the first focusable element.
- Header: wordmark link, primary navigation, and a “Workspace” action.
- `:focus-visible` is a 3 px violet outline with 4 px offset, globally.
- The only transition is a `180ms` border-colour change on exercise cards; it is removed under `prefers-reduced-motion: reduce`. New motion should follow the same rule.

### 5.2 Exercise notebook

- Aside: studio eyebrow, “Exercises” heading, and links with `aria-current="page"` for the current exercise.
- Exercise: category eyebrow, title, description, code block, prediction question, one controlled hint disclosure, scratchpad form.
- The hint is controlled by `openHintId`, not by relying on a keyed `<details>`; this is the production regression fix from Phase 3.

### 5.3 Conversation panel

| Element | Class | Rule |
|---|---|---|
| Panel | `.chat-panel` | Section labelled by its own heading; top border and grid gap |
| Status badge | `.chat-badge`, `.chat-badge-live` | Pill, violet border/text for simulated; distinct green treatment for a live provider; 10 px uppercase |
| Mode control | `.chat-fieldset`, `.chat-radio-row` | Native radios in a fieldset with a legend; hint changes with mode |
| Selects | `.chat-field`, `.chat-selects` | Native `<select>` with visible label; disabled options stay visible |
| Transcript | `.chat-transcript` | `role="region"`, labelled, `tabIndex={0}` so keyboard users can scroll it |
| Empty state | `.chat-empty` | Muted, one sentence |
| Message list | `.chat-list`, `.chat-message` | Ordered list; left rail violet for the student, green for TaliBCode |
| Speaker | `.chat-speaker` | Mono uppercase label (“YOU”, “TALIBCODE”) |
| Prose | `.chat-prose` | Short paragraphs, safe inline code, no raw HTML |
| Code | `.chat-code` | Focusable `pre` with horizontal scroll and a language data attribute |
| Copy code | `.chat-copy` | Per-block button; reports copied/failed via an `aria-live` status; never claims success on failure |
| Meta | `.chat-meta` | Per-turn simulated/live label, lane and model |
| Note | `.chat-note` | Violet left rule for status; `.chat-note-error` uses the error palette |
| Error | `.chat-error` | `role="alert"`, distinct dark red surface, Retry and Dismiss actions |
| Composer | `.chat-composer` | Labelled textarea, visible keyboard hint, live character count, Send/Stop and Clear |
| Disclaimers | `.chat-disclaimers` | No execution, ephemeral session, simulated/live response, policy/model/exercise line |
| Technical details | `.chat-details-toggle`, `.chat-details-body` | Button with `aria-expanded`/`aria-controls`; collapsed by default; never a nested `<details>` |
| Simulation help | `.chat-sim` | Dev-only dashed block listing prototype-only commands inside technical details |

### 5.4 Buttons

- Primary: violet background, dark text, `8px` radius, `12px 18px` padding, weight 650.
- Secondary: transparent background, `--line` border, `10px 14px` padding, 13 px text; hover switches to violet.
- Disabled controls are native `disabled` and visibly dimmed; do not fake a disabled state with colour alone.
- Send is disabled for an empty draft; while streaming it is replaced by Stop; Clear is disabled when there is nothing to clear.

### 5.5 Provider manager

Phase 5B extends the same dark-purple language to `/provider`; Phase 5C.1 refines it (connected providers, model filter, expandable details) without new tokens or a redesign of unrelated pages. The existing surface/line/muted/assistant/error literals are reused.

| Element | Class | Rule |
|---|---|---|
| Page shell | `.provider-page`, `.provider-page-head`, `.provider-lead` | Bounded container with eyebrow, `h1`, lead and workspace/language actions; diagnostic panel first |
| Diagnostics | `.provider-diagnostics`, `.provider-diagnostics-essential` | Essential warnings (`Live inference: disabled`, `Verification: deterministic mock only`, mock notice) always visible; storage, encryption source and catalogue version live in an accessible native `<details class="provider-disclosure">`; honest text is never hidden |
| Connected providers | `.provider-connected`, `.provider-connected-list`, `.provider-connected-row` | Section listing saved connections with provider, label, lifecycle pill, model count and Manage action; empty state explains how to start; wraps at narrow widths |
| Lifecycle pills | `.provider-status-configured`, `.provider-status-mock-verified`, `.provider-status-live-verified`, `.provider-status-connection-error`, `.provider-status-disconnected` | Text label alongside colour; `live-verified` style exists for a future authorized state but is unreachable in this build |
| Search and filters | `.provider-filters`, `.provider-filter-row` | Native labelled search input plus pill filter buttons with `aria-pressed`; wraps at narrow widths |
| Provider cards | `.provider-grid`, `.provider-card` | Compact cards with name, status pill, category/mock/local/connection tags, limitations summary, official docs links and one Configure/Availability action; auto-fill grid collapses to one column at 480 px |
| Status pills | `.provider-status`, `.provider-status-*` | Uppercase mono pills: green (available/mock-verified), violet (experimental/unverified), error palette (planned/unavailable/invalid/rate-limited/disconnected); each includes a text label |
| Configuration modal | `.provider-dialog`, `.provider-dialog-head`, `.provider-dialog-section` | Native `<dialog>` opened with `showModal`; labelled heading, Close action, limitation badges, notices and stacked connection sections; scrolls internally and uses `width: min(780px, calc(100vw - 28px))` |
| Connection cards | `.provider-connection`, `.provider-connection-head`, `.provider-subsection` | Existing connection label, status, rename/update, test/discover, credentials, models and two-step delete; runtime status shown alongside mock test result |
| Credentials | `.provider-disclosure`, `.provider-list`, `.provider-list-row` | Discloses add-credential form; masked hint, label, active tag and Make active/Delete actions; full secret never rendered |
| Models | `.provider-list-row`, `.provider-reference` | Upstream display name, cost/source/mock-verified tags and mono human reference; manual-entry form inside disclosure; no opaque id shown to the student |
| Model configuration | `.provider-config`, `.provider-config-grid`, `.provider-fallback-box` | Searchable model filter (by provider/model; selected default remains visible; no-match hint; form `aria-busy` while saving), default model select, opt-in fallback checkbox, ordered fallback rows with move/remove controls, bounded add select, temperature/max-output inputs, status/error and history-sharing note |
| Chat provider integration | `optgroup`, `.chat-meta`, `.chat-badge` | Provider models appear in a labelled optgroup; message meta shows provider label, mock badge, lane/model and answering model; model change discloses possible history sharing |

Provider controls reuse the existing button, input, focus-ring, `role="alert"` and `role="status"` conventions. Plain-HTTP or loopback endpoints rejected in production render an inline error without closing the dialog. The modal and page work at 390, 768 and 1440 px without page-level horizontal overflow.

## 6. States

| State | Presentation |
|---|---|
| Empty | Muted empty-state sentence inside the transcript |
| Streaming | Assistant text grows; Stop replaces Send; screen-reader status says “Generating…” |
| Complete | Assistant message plus per-turn simulated/live label, lane and model |
| Incomplete | Note that the reply was truncated; stored as incomplete |
| Cancelled | Note that the reply was stopped and nothing was committed |
| Guardrail | Note rendered from i18n; text is unchanged |
| Error | `role="alert"` block with localized message, Retry and Dismiss |
| Restored | Status note “Previous turns restored from this session.” |
| Cleared | Status note “Conversation cleared. Your free allowance was not reset.” |

Do not use colour alone to distinguish states: every state also has text. Alerts use `role="alert"`; the busy/ready status is a visually hidden `role="status"`; restore/clear notices are polite status text.

## 7. Accessibility conventions

Implemented:

- Semantic landmarks (`header`, `nav`, `main`, `aside`, `section`, `footer`) and a skip link.
- One `<h1>` per page (the exercise title); the panel heading is `<h2>` and the dev-only simulation help is `<h3>`. Technical details are a button with `aria-expanded`/`aria-controls`, not a heading-level disclosure.
- Native form controls with associated labels; fieldsets with legends for the mode radios.
- Visible focus ring; transcript and code blocks are keyboard-scrollable.
- Streaming and errors are announced through `role="status"` and `role="alert"`.
- Text states accompany colour states.
- Reduced-motion preference disables the only transition.
- The interface is usable at 390 px without page-level horizontal overflow.

Not claimed:

- No formal WCAG 2.1 AA audit, contrast measurement or screen-reader session has been performed. The muted text (`#b3b0be` on `#101014`) is intended to pass, but this has not been verified with tooling.
- The 10 px mono metadata is small; it is secondary information only and should not carry essential meaning alone.
- No automated axe or lighthouse check is part of the suite.

## 8. Responsive behaviour

| Width | Behaviour |
|---|---|
| ≥ ~900 px | Two-column desk layout; two-column mode/language-model controls |
| Tablet | Controls remain two columns where space allows; transcript fixed max height |
| ≤ ~700 px | Desk becomes one column; control grid stacks; actions wrap |
| 390 px | No page-level horizontal overflow; long code scrolls inside its block; title and panel remain readable |
| Provider page | Filters stack below 760 px; cards become one column below 480 px; dialog padding reduces and stays within the viewport; verified at 390, 768 and 1440 px (EN and FR desktop) |

## 9. Localization

- UI copy comes from `lib/i18n/messages/{en,fr}.ts`; no avoidable hardcoded user-facing strings in the chat panel.
- English and French are equal partners: the language selector changes navigation, exercise copy, hints, controls, notices, errors and simulated replies.
- Keep code, identifiers, model ids and keyboard shortcuts unchanged in both languages.
- Layout must tolerate longer French labels; avoid fixed-width buttons and single-line-only labels.
- The root document is `lang="en"` for the static shell; `Notebook` updates `document.documentElement.lang` when the student switches. The `talib_lang` cookie preserves the choice.
- Arabic/Darija and RTL are not implemented and must not be implied.

## 10. Content and honesty rules

- Say "simulated" or "Mock provider" wherever a reply could be mistaken for a real model answer. In Phase 5B/5C.1 every provider-model reply, connection test and discovery result is mock-only; diagnostics state `Live inference: disabled` and `Verification: deterministic mock only`; these essential warnings are never moved into the expandable details disclosure.
- In `/provider`, show the full masked credential hint only (`••••` + last 4 characters), never a full secret. Show "Not configurable yet" for planned providers and never show an OAuth button that pretends to succeed. Disclose that model changes affect future turns only and earlier messages may be sent to the new provider.
- Never say or imply that code was run, compiled, tested or that output was observed.
- Never show a paid model as usable while it is disabled; explain availability instead of hiding it.
- Never present a free-lane denial as a generic error or silently switch models.
- Errors say what happened and what the student can do next (retry, wait, keep the message).
- Do not shame, grade or quiz the student in interface copy; no invented progress, mastery or scores.

## 11. Do and do not

**Do**

- Reuse the tokens, `.wrap`/`.desk`, `.primary`, `.eyebrow`, the `.chat-*` components and the `.provider-*` patterns before adding new styles.
- Keep one accent (violet) and one assistant colour (muted green).
- Prefer native elements and visible labels over ARIA patches.
- Test at 390 px and desktop, with keyboard only, in both languages.
- Keep metadata monospace and visually subordinate.

**Do not**

- Add a second design language, gradients, glassmorphism, decorative blobs or autoplaying motion.
- Use raw HTML rendering for assistant output or `dangerouslySetInnerHTML`.
- Use placeholder-only labels, icon-only controls without names, or colour-only status.
- Hide the paid lane, the simulated badge or the “cannot run code” disclaimer.
- Add a new font, icon set or component library without an approved design decision.
- Treat this document as proof of accessibility conformance.
