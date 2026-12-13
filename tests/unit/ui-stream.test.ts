import { describe, expect, it } from "vitest";
import type { TalibUIChunk } from "@/lib/contracts/chat";
import { readUIStream } from "@/lib/client/ui-stream";
import { createUIStreamResponse, encodeUIChunk } from "@/lib/infrastructure/ai/ui-stream";

const encoder = new TextEncoder();

function streamOf(parts: string[]): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const part of parts) controller.enqueue(encoder.encode(part));
      controller.close();
    },
  });
}

function byteStreamOf(bytes: Uint8Array[], splitAt: number): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      const all = new Uint8Array(bytes.reduce((total, part) => total + part.length, 0));
      let offset = 0;
      for (const part of bytes) {
        all.set(part, offset);
        offset += part.length;
      }
      for (let index = 0; index < all.length; index += splitAt) {
        controller.enqueue(all.slice(index, index + splitAt));
      }
      controller.close();
    },
  });
}

async function collect(stream: ReadableStream<Uint8Array>): Promise<TalibUIChunk[]> {
  const chunks: TalibUIChunk[] = [];
  for await (const chunk of readUIStream(stream)) chunks.push(chunk);
  return chunks;
}

describe("UI message stream framing", () => {
  it("writes one data line per chunk", () => {
    const bytes = encodeUIChunk({ type: "text-delta", id: "m1", delta: "hi" });
    expect(new TextDecoder().decode(bytes)).toBe(
      'data: {"type":"text-delta","id":"m1","delta":"hi"}\n\n',
    );
  });

  it("round-trips every documented chunk type", async () => {
    const chunks: TalibUIChunk[] = [
      { type: "start", messageId: "m1" },
      {
        type: "data-meta",
        data: {
          conversationId: "c1",
          requestId: "r1",
          messageId: "m1",
          modelId: "sim-free-fast",
          mode: "learning",
          language: "en",
          lane: "free",
          policyVersion: "v1",
          simulated: true,
        },
      },
      { type: "text-start", id: "m1" },
      { type: "text-delta", id: "m1", delta: "é" },
      { type: "text-end", id: "m1" },
      { type: "data-guardrail", data: { code: "EXECUTION_CLAIM" } },
      { type: "finish", finishReason: "stop" },
    ];
    const body = chunks.map((chunk) => new TextDecoder().decode(encodeUIChunk(chunk))).join("");
    expect(await collect(streamOf([body, "data: [DONE]\n\n"]))).toEqual(chunks);
  });

  it("reassembles a character split across transport chunks", async () => {
    const body = new TextDecoder().decode(
      encodeUIChunk({ type: "text-delta", id: "m1", delta: "déjà vu 👋" }),
    );
    const bytes = new TextEncoder().encode(body + "data: [DONE]\n\n");
    const chunks = await collect(byteStreamOf([bytes], 1));
    expect(chunks).toEqual([{ type: "text-delta", id: "m1", delta: "déjà vu 👋" }]);
  });

  it("ignores malformed frames and unknown chunk types, and stops at [DONE]", async () => {
    const body = [
      "data: not-json\n\n",
      'data: {"type":"unknown","x":1}\n\n',
      'data: {"type":"text-delta","id":"m1","delta":"kept"}\n\n',
      "data: [DONE]\n\n",
      'data: {"type":"text-delta","id":"m1","delta":"after"}\n\n',
    ].join("");
    expect(await collect(streamOf([body]))).toEqual([
      { type: "text-delta", id: "m1", delta: "kept" },
    ]);
  });
});

describe("UI stream response", () => {
  it("closes with exactly one [DONE] frame", async () => {
    const response = createUIStreamResponse({
      signal: new AbortController().signal,
      produce: async (write) => {
        write({ type: "start", messageId: "m1" });
        write({ type: "text-delta", id: "m1", delta: "hello" });
        write({ type: "finish", finishReason: "stop" });
      },
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    expect(response.headers.get("cache-control")).toContain("no-store");

    const text = await response.text();
    expect(text.match(/data: \[DONE\]/g)).toHaveLength(1);
    expect(text.trimEnd().endsWith("data: [DONE]")).toBe(true);
    expect(await collect(streamOf([text]))).toHaveLength(3);
  });

  it("reports an internal error if the producer throws before a terminal chunk", async () => {
    const response = createUIStreamResponse({
      signal: new AbortController().signal,
      produce: async (write) => {
        write({ type: "start", messageId: "m1" });
        throw new Error("boom");
      },
    });

    const chunks = await collect(streamFromResponse(response));
    expect(chunks.at(-1)).toEqual({
      type: "error",
      errorText: "INTERNAL_ERROR",
      data: { code: "INTERNAL_ERROR" },
    });
  });

  it("stops producing when the client disconnects", async () => {
    const abort = new AbortController();
    const response = createUIStreamResponse({
      signal: abort.signal,
      produce: () =>
        new Promise<void>(() => {
          // Never resolves: only the abort can end this stream.
        }),
    });

    const pending = response.text();
    abort.abort();
    expect(await pending).toBe("");
  });
});

function streamFromResponse(response: Response): ReadableStream<Uint8Array> {
  if (!response.body) throw new Error("expected a body");
  return response.body;
}
