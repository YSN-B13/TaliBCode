import type { TalibUIChunk } from "@/lib/contracts/chat";

/**
 * Streaming UI Message Stream parser.
 *
 * Frames are `data: <json>` separated by a blank line and terminated by
 * `data: [DONE]`. Text decoding is incremental, so a multi-byte character split
 * across transport chunks is reassembled before parsing.
 */
const KNOWN_TYPES = new Set<TalibUIChunk["type"]>([
  "start",
  "data-meta",
  "text-start",
  "text-delta",
  "text-end",
  "data-guardrail",
  "finish",
  "error",
]);

const DONE = Symbol("done");

function parseFrame(frame: string): TalibUIChunk | typeof DONE | null {
  const payload = frame
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).replace(/^ /, ""))
    .join("\n")
    .trim();

  if (!payload) return null;
  if (payload === "[DONE]") return DONE;

  try {
    const parsed = JSON.parse(payload) as { type?: unknown };
    if (typeof parsed.type !== "string" || !KNOWN_TYPES.has(parsed.type as TalibUIChunk["type"])) {
      return null;
    }
    return parsed as TalibUIChunk;
  } catch {
    return null;
  }
}

export async function* readUIStream(body: ReadableStream<Uint8Array>): AsyncGenerator<TalibUIChunk> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let boundary = buffer.indexOf("\n\n");
      while (boundary >= 0) {
        const chunk = parseFrame(buffer.slice(0, boundary));
        buffer = buffer.slice(boundary + 2);
        if (chunk === DONE) return;
        if (chunk) yield chunk;
        boundary = buffer.indexOf("\n\n");
      }
    }

    buffer += decoder.decode();
    if (buffer.trim().length > 0) {
      const chunk = parseFrame(buffer);
      if (chunk && chunk !== DONE) yield chunk;
    }
  } finally {
    reader.releaseLock();
  }
}
