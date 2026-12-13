import type { TalibUIChunk } from "@/lib/contracts/chat";

const encoder = new TextEncoder();

const SSE_HEADERS: Record<string, string> = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-store, no-transform",
  "X-Accel-Buffering": "no",
};

export function encodeUIChunk(chunk: TalibUIChunk): Uint8Array {
  return encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`);
}

export interface UIStreamOptions {
  produce: (write: (chunk: TalibUIChunk) => void) => Promise<void>;
  signal: AbortSignal;
  headers?: Record<string, string>;
}

/**
 * Serializes a turn into the UI Message Stream. Exactly one terminal chunk is
 * produced by `produce`; `[DONE]` always closes the body and nothing follows it.
 */
export function createUIStreamResponse({ produce, signal, headers = {} }: UIStreamOptions): Response {
  let closed = false;
  let onAbort: (() => void) | undefined;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const write = (chunk: TalibUIChunk): void => {
        if (closed) return;
        try {
          controller.enqueue(encodeUIChunk(chunk));
        } catch {
          closed = true;
        }
      };

      const finish = (): void => {
        if (onAbort) {
          signal.removeEventListener("abort", onAbort);
          onAbort = undefined;
        }
        if (closed) return;
        closed = true;
        try {
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          controller.close();
        } catch {
          // The consumer went away; nothing to close.
        }
      };

      // A disconnected client must not keep the simulated stream alive.
      onAbort = (): void => {
        closed = true;
        try {
          controller.close();
        } catch {
          // Already closed or errored.
        }
      };
      signal.addEventListener("abort", onAbort, { once: true });

      void (async () => {
        try {
          await produce(write);
        } catch {
          write({ type: "error", errorText: "INTERNAL_ERROR", data: { code: "INTERNAL_ERROR" } });
        } finally {
          finish();
        }
      })();
    },
    cancel() {
      closed = true;
    },
  });

  return new Response(stream, {
    status: 200,
    headers: { ...SSE_HEADERS, ...headers, Vary: "Cookie" },
  });
}
