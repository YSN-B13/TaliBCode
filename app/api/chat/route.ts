import { beginTurn } from "@/lib/application/send-message";
import { validateChatRequest } from "@/lib/application/validate-chat-request";
import { LIMITS } from "@/lib/config/limits";
import type { TalibUIChunk } from "@/lib/contracts/chat";
import { AppError, toAppError, toErrorEnvelope } from "@/lib/domain/errors";
import { getPrototypeRuntime } from "@/lib/infrastructure/runtime";
import { createUIStreamResponse } from "@/lib/infrastructure/ai/ui-stream";
import { assertSameOrigin, resolveGuest } from "@/lib/server/request-context";

function jsonError(error: AppError, setCookie?: string): Response {
  const headers: Record<string, string> = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  };
  if (setCookie) headers["Set-Cookie"] = setCookie;
  if (error.retryAfterSeconds !== undefined) {
    headers["Retry-After"] = String(error.retryAfterSeconds);
  }
  return new Response(JSON.stringify(toErrorEnvelope(error)), { status: error.status, headers });
}

async function readBody(request: Request): Promise<unknown> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    throw new AppError("UNSUPPORTED_MEDIA_TYPE");
  }

  const raw = await request.text();
  if (new TextEncoder().encode(raw).length > LIMITS.maxRequestBytes) {
    throw new AppError("PAYLOAD_TOO_LARGE");
  }

  try {
    return JSON.parse(raw);
  } catch {
    throw new AppError("INVALID_REQUEST", { detail: "malformed json" });
  }
}

export async function POST(request: Request): Promise<Response> {
  let setCookie: string | undefined;

  try {
    assertSameOrigin(request);
    const body = validateChatRequest(await readBody(request));

    const dependencies = getPrototypeRuntime();
    const guest = resolveGuest(request, {
      guests: dependencies.guests,
      clock: dependencies.clock,
    });
    setCookie = guest.setCookie;

    const turn = await beginTurn({
      guestHash: guest.guestHash,
      request: body,
      deps: dependencies,
    });

    const abort = new AbortController();
    const onAbort = (): void => abort.abort();
    request.signal.addEventListener("abort", onAbort, { once: true });

    const headers: Record<string, string> = {
      "X-Request-Id": body.requestId,
      "X-Talib-Conversation-Id": turn.conversationId,
    };
    if (setCookie) headers["Set-Cookie"] = setCookie;

    return createUIStreamResponse({
      signal: abort.signal,
      headers,
      produce: async (write: (chunk: TalibUIChunk) => void) => {
        const textId = turn.meta.messageId;
        write({ type: "start", messageId: textId });
        write({ type: "data-meta", data: turn.meta });
        write({ type: "text-start", id: textId });

        let terminal = false;
        try {
          for await (const event of turn.run(abort.signal)) {
            switch (event.type) {
              case "meta":
                write({ type: "data-meta", data: event.meta });
                break;
              case "delta":
                write({ type: "text-delta", id: textId, delta: event.text });
                break;
              case "guardrail":
                write({ type: "data-guardrail", data: { code: event.code } });
                break;
              case "finish":
                write({ type: "text-end", id: textId });
                write({ type: "finish", finishReason: event.finishReason });
                terminal = true;
                break;
              case "error":
                write({ type: "text-end", id: textId });
                write({
                  type: "error",
                  errorText: event.error.code,
                  data: {
                    code: event.error.code,
                    ...(event.error.retryAfterSeconds !== undefined
                      ? { retryAfterSeconds: event.error.retryAfterSeconds }
                      : {}),
                  },
                });
                terminal = true;
                break;
              default:
                break;
            }
            if (terminal) break;
          }
        } finally {
          request.signal.removeEventListener("abort", onAbort);
        }

        if (!terminal && !abort.signal.aborted) {
          // Defensive: keep exactly one terminal chunk even if a producer ends
          // without one. Nothing follows except [DONE].
          write({ type: "text-end", id: textId });
          write({ type: "finish", finishReason: "stop" });
        }
      },
    });
  } catch (error) {
    const appError = toAppError(error);
    return jsonError(appError, setCookie);
  }
}
