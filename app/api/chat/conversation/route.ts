import { clearConversation, getConversationView } from "@/lib/application/conversation-queries";
import { toAppError, toErrorEnvelope } from "@/lib/domain/errors";
import { getPrototypeRuntime } from "@/lib/infrastructure/runtime";
import { assertSameOrigin, peekGuest } from "@/lib/server/request-context";

function withHeaders(setCookie?: string): Headers {
  const headers = new Headers();
  headers.set("Cache-Control", "no-store");
  if (setCookie) headers.set("Set-Cookie", setCookie);
  return headers;
}

function errorResponse(error: unknown): Response {
  const appError = toAppError(error);
  return new Response(JSON.stringify(toErrorEnvelope(appError)), {
    status: appError.status,
    headers: withHeaders(),
  });
}

/**
 * Returns the guest's committed conversation, or 204 when there is none.
 *
 * Read-only: an unknown guest is *not* minted here, so opening the page can
 * never race the first send and rotate the identity.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    const dependencies = getPrototypeRuntime();
    const guestHash = peekGuest(request);
    if (!guestHash) return new Response(null, { status: 204, headers: withHeaders() });

    const view = getConversationView(guestHash, dependencies.conversations);
    if (!view) return new Response(null, { status: 204, headers: withHeaders() });

    const headers = withHeaders();
    headers.set("Content-Type", "application/json; charset=utf-8");
    return new Response(JSON.stringify(view), { status: 200, headers });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request): Promise<Response> {
  try {
    assertSameOrigin(request);
    const dependencies = getPrototypeRuntime();
    const guestHash = peekGuest(request);
    // Clears content only. Guest identity, rate limit and allowance stay.
    if (guestHash) clearConversation(guestHash, dependencies.conversations);
    return new Response(null, { status: 204, headers: withHeaders() });
  } catch (error) {
    return errorResponse(error);
  }
}
