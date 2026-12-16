import type { PrototypeRuntime } from "@/lib/infrastructure/runtime";
import { AppError, toAppError, toErrorEnvelope } from "@/lib/domain/errors";
import { LIMITS } from "@/lib/config/limits";
import { peekGuest, resolveGuest } from "./request-context";

/**
 * Shared HTTP plumbing for provider-management routes.
 *
 * Every write requires same-origin and a guest identity (minted lazily on the
 * first write), enforces a rate limit, caps the body size and returns
 * `no-store` JSON. Secrets are never included in an error envelope.
 */

const MAX_PROVIDER_BODY_BYTES = 16_384;

export interface ProviderResponseOptions {
  status?: number;
  setCookie?: string;
}

export function providerJson(body: unknown, options: ProviderResponseOptions = {}): Response {
  const headers: Record<string, string> = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (options.setCookie) headers["Set-Cookie"] = options.setCookie;
  return new Response(JSON.stringify(body), { status: options.status ?? 200, headers });
}

export function providerNoContent(setCookie?: string): Response {
  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  if (setCookie) headers["Set-Cookie"] = setCookie;
  return new Response(null, { status: 204, headers });
}

export function providerErrorResponse(error: unknown, setCookie?: string): Response {
  const appError = toAppError(error);
  const headers: Record<string, string> = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (setCookie) headers["Set-Cookie"] = setCookie;
  if (appError.retryAfterSeconds !== undefined) {
    headers["Retry-After"] = String(appError.retryAfterSeconds);
  }
  return new Response(JSON.stringify(toErrorEnvelope(appError)), {
    status: appError.status,
    headers,
  });
}

export async function readProviderJson(request: Request): Promise<Record<string, unknown>> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    throw new AppError("UNSUPPORTED_MEDIA_TYPE");
  }
  const raw = await request.text();
  if (new TextEncoder().encode(raw).length > MAX_PROVIDER_BODY_BYTES) {
    throw new AppError("PAYLOAD_TOO_LARGE");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new AppError("INVALID_REQUEST", { detail: "malformed json" });
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new AppError("INVALID_REQUEST", { detail: "body must be a JSON object" });
  }
  return parsed as Record<string, unknown>;
}

export function requireProviderOwner(
  request: Request,
  runtime: PrototypeRuntime,
  options: { write: boolean },
): { guestHash: string; setCookie?: string } {
  if (options.write) {
    const guest = resolveGuest(request, {
      guests: runtime.guests,
      clock: runtime.clock,
    });
    const rate = runtime.rateLimiter.take(
      `provider:write:${guest.guestHash}`,
      LIMITS.providerWritesPerWindow,
      LIMITS.providerWriteWindowMs,
    );
    if (!rate.allowed) {
      throw new AppError("RATE_LIMITED", { retryAfterSeconds: rate.retryAfterSeconds });
    }
    return { guestHash: guest.guestHash, ...(guest.setCookie ? { setCookie: guest.setCookie } : {}) };
  }
  const guestHash = peekGuest(request);
  if (!guestHash) throw new AppError("GUEST_INVALID");
  return { guestHash };
}

export function assertObjectKeys(
  value: Record<string, unknown>,
  allowed: readonly string[],
): void {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) {
      throw new AppError("INVALID_REQUEST", { detail: "unexpected field" });
    }
  }
}
