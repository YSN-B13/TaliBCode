# AI infrastructure spike (credential-free)

| Document information | Value |
|---|---|
| Date | 11 December 2026 |
| Phase | 3 — engineering foundation |
| Status | Spike complete. Results are evidence for a **Proposed** transport decision; no AI capability is implemented in the product. |
| Scope | Streaming transport, terminal-state handling, cancellation, error paths and UTF-8 safety using synthetic responses only. |

> This spike did **not** call any model provider, use any API key, incur any cost or add an AI dependency to the TaliBCode application. It ran in an isolated temporary directory outside the repository. Nothing here authorizes production AI endpoints, provider selection or spending (D-08–D-15 remain open).

## 1. Question

The Phase 2 design proposed a custom newline-delimited JSON (NDJSON) stream. Before making that part of the architecture, we needed evidence for three things:

1. Can a streaming protocol deliver French accented text and multiline fenced code without corruption, including when UTF-8 bytes are split across transport chunks?
2. Can we guarantee exactly one terminal state and a clean cancellation/error path?
3. Is a custom NDJSON protocol justified, or does the AI SDK UI Message Stream remove the need for a second parser?

## 2. Constraints

- No network calls to a provider; no credentials; no billable inference.
- All model output synthetic (`MockLanguageModelV4` + `simulateReadableStream`).
- Temporary installation kept out of the repository and its lockfile.
- The spike is evidence only; the transport decision stays `Proposed` until founder review.

## 3. Environment

| Item | Version / value |
|---|---|
| Node.js | 22.23.3 (satisfies the project floor 22.12.0) |
| npm | 10.9.9 |
| `ai` | 7.1.4 (Apache-2.0) |
| `@ai-sdk/openai-compatible` | 3.0.104 (Apache-2.0) |
| `@ai-sdk/react` | 4.0.200 (Apache-2.0) |
| `react` / `react-dom` | 19.3.0 (MIT) |
| Location | `%LOCALAPPDATA%\Temp\opencode\ai-spike` (outside the repository) |
| Audit of the isolated install | 0 vulnerabilities (`npm audit`), 27 production deps + 1 peer |

The `@ai-sdk/openai-compatible` package was installed to confirm the provider adapter exists but was **not** used to call a provider. Scripts imported only `ai` and `ai/test`.

## 4. Experiments and observed results

All scripts used a mock model; `doStreamCalls` was asserted to confirm the route would invoke a provider at most once.

### 4.1 Successful stream — French accents, em dash, multiline fenced code

Synthetic deltas: `Déjà `, `vu — `, `café, `, `élève.\n`, ` ```js\n`, `const x = 1;\n`, ` ```\n`.

```
OK {"text":"Déjà vu — café, élève.\n```js\nconst x = 1;\n```\n", ... ,"totalTokens":21,"terminal":1}
CALLS 1
```

- Text reassembled exactly, including accents and the em dash.
- Usage reported: 12 input / 9 output / 21 total tokens.
- One provider call; one terminal state.

### 4.2 Manual NDJSON framing with split UTF-8 boundaries

To test the custom protocol directly, events were JSON-encoded, concatenated, encoded to UTF-8 bytes, then fed through a `TextDecoder` in 3-byte slices (forcing multi-byte characters to be split across reads):

```
NDJSON_EVENTS 7
NDJSON_TEXT Déjà vu — café, élève.
```js
const x = 1;
```

NDJSON_TERMINALS 1
```

- A correct NDJSON parser can recover the text, but only because the spike implemented line buffering **and** streaming `TextDecoder` handling by hand.
- That is exactly the second parser/cancellation/terminal implementation the design wanted to avoid.

### 4.3 Provider error mid-stream

Injected an `error` part after the first two deltas:

```
FAILED {"text":"Déjà vu — café, élève.\n```js\nconst x = 1;\n```\n","sawError":true,"errors":["simulated provider failure"],"terminal":1}
```

Observations:

- The AI SDK surfaced the failure through the `error` part **and** the `onError` callback; the consumer still saw exactly one terminal state.
- With this mock, text parts queued after the injected error were still delivered. **Inference:** the mock does not truncate the queue, so the UI must treat an `error` part as terminal and discard any later text; the server should also stop reading the provider stream after an error. This is a behaviour to cover with an application test, not an SDK guarantee.
- No second provider call occurred.

### 4.4 Cancellation

Aborted after ~80 ms of a delayed 20-chunk stream:

```
ABORTED {"text":"chunk-0 chunk-1 ","finishReason":"thrown:AbortError","sawError":false,"usageOut":null,"terminal":1}
```

- Aborting the `AbortSignal` stops delivery promptly.
- The consumer receives a thrown `AbortError`, a single terminal state, and **no usage** (`null`).
- Inference: a cancelled, already-dispatched request has unknown/partial billing. The spend ledger must therefore settle from provider usage if available or mark the reservation `unknown`, never blind-release it (§13.4 of the technical design).

### 4.5 Provider rate limit (HTTP 429)

`doStream` threw `APICallError` with `statusCode: 429`, `retry-after: 60`, `isRetryable: true`, with `maxRetries: 0`:

```
RATE_LIMIT {"sawError":true,"errors":[{"name":"AI_APICallError","status":429,"retryable":true}],"terminal":1,"calls":1}
```

- The error was normalized to a structured part and surfaced once.
- With retries disabled, exactly one provider call occurred; no automatic paid retry.
- A 429 must map to a lane-specific rate-limit response (`RATE_LIMITED` / `FREE_LANE_UNAVAILABLE`), never to a lane switch.

### 4.6 UI Message Stream response

Generated a real `Response` with `streamText(...).toUIMessageStreamResponse()` from a mock model:

```
RESPONSE 200 text/event-stream
UI_CHUNKS start,start-step,text-start,text-delta×7,text-end,finish-step,finish
UI_TEXT Déjà vu — café, élève.
```js
const x = 1;
```
```

- Content type is `text/event-stream`; the body is SSE `data:` frames ending with `[DONE]`.
- The chunk sequence is stable and includes `start`, text parts and a `finish` terminal.
- `@ai-sdk/react` exports `useChat`, `DefaultChatTransport` and `TextStreamChatTransport`, so the default client can consume this stream without a custom parser.
- Note: the SDK emitted `start-step` and `finish-step` in addition to the documented subset. The application may forward only its allowed subset (`start`, `data-meta`, `text-*`, `finish`, `error`) via the UI stream writer, or explicitly document these extra step chunks. Either way it is **one** protocol.

## 5. Findings

| # | Finding | Confidence |
|---|---|---|
| F1 | The AI SDK UI Message Stream delivers accented French and multiline code intact. | Verified (mock) |
| F2 | Exactly one terminal state is observable on success, provider error, 429 and abort. | Verified (mock) |
| F3 | Cancellation yields a thrown `AbortError` and `null` usage, so accounting must handle unknown billing. | Verified (mock) |
| F4 | A provider 429 is surfaced as a structured error with one call when retries are disabled. | Verified (mock) |
| F5 | A custom NDJSON stream is feasible but requires a hand-written parser, line buffering and streaming text decoding; it has no client consumer in this stack. | Verified by implementation |
| F6 | The SDK emits extra step chunks beyond the minimal subset; the design must state which chunks the app forwards. | Verified (mock) |
| F7 | Real provider behaviour (usage reporting, error shapes, buffering by proxies, `retry-after` semantics) is **not** verified by this spike. | Not tested |

## 6. Recommendation

Adopt the **AI SDK UI Message Stream** as the single production protocol, behind the existing `ChatModelGateway` port, and withdraw the custom NDJSON design (proposed in ADR-005). Rationale:

- One protocol and one parser instead of two.
- `useChat` + `DefaultChatTransport` consume it directly; no bespoke client.
- Cancellation, error parts and terminal handling are exercised by the SDK's own test doubles.
- The `ChatModelGateway` port keeps the SDK out of the learning policy and UI.

This recommendation is **Proposed**, not approved. Before production use, the founder must approve the AI SDK dependency (D-11/D-13 context) and the design's remaining provider and spending questions. Real-provider verification is a separate, credentialed, authorized activity.

## 7. Limitations and follow-ups

- Everything above ran against a mock; provider-specific usage fields, error bodies, streaming buffering and rate-limit headers are unverified.
- The spike did not test a browser/proxy path, only Node streams and a `Response` object.
- The error-mid-stream mock delivered queued text after the error; the application must defensively stop after a terminal error part, and a test should lock that behaviour.
- Extra SDK step chunks need an explicit forward/ignore rule in the production serializer.
- Dependency adoption must include a license check and a pinned version, reviewed with the rest of the Phase 4 scope.

## 8. Reproduce

The spike lived outside the repository and is not a committed test. To repeat it:

```bash
# in a temporary directory, not the repository
npm init -y
npm install --save-exact ai@7.1.4 @ai-sdk/openai-compatible@3.0.104 @ai-sdk/react@4.0.200 react@19.3.0 react-dom@19.3.0
# run scripts using ai/test MockLanguageModelV4 + simulateReadableStream
```

Do not add these packages to the application, and do not point them at a real provider, without an approved phase and founder decision.
