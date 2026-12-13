import { createHmac, createHash, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Signed guest cookie helpers. Server-only: never import this module from a
 * client component.
 *
 * The prototype secret is a local-development fallback so the app runs without
 * configuration. A hosted deployment must supply TALIB_GUEST_SECRET and durable
 * stores; the prototype refuses to run as "hosted" (see infrastructure/runtime).
 */
export const GUEST_COOKIE = "talib_guest";
const LOCAL_SECRET = "talib-local-prototype-only-secret-do-not-use-in-production";

function secret(): string {
  return process.env.TALIB_GUEST_SECRET?.trim() || LOCAL_SECRET;
}

export function createGuestId(): string {
  return randomBytes(16).toString("base64url");
}

export function hashGuestId(guestId: string): string {
  return createHash("sha256").update(guestId).digest("hex");
}

function sign(guestId: string): string {
  return createHmac("sha256", secret()).update(guestId).digest("base64url");
}

export function serializeGuestCookie(guestId: string): string {
  return `${guestId}.${sign(guestId)}`;
}

export function readGuestCookieValue(value: string | undefined): string | null {
  if (!value) return null;
  const separator = value.lastIndexOf(".");
  if (separator <= 0) return null;
  const guestId = value.slice(0, separator);
  const signature = value.slice(separator + 1);
  if (!guestId || !signature) return null;
  const expected = sign(guestId);
  if (expected.length !== signature.length) return null;
  try {
    if (!timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) return null;
  } catch {
    return null;
  }
  return guestId;
}

export function parseCookieHeader(header: string | null): Record<string, string> {
  if (!header) return {};
  const cookies: Record<string, string> = {};
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    const name = part.slice(0, index).trim();
    if (!name) continue;
    cookies[name] = decodeURIComponent(part.slice(index + 1).trim());
  }
  return cookies;
}

export interface CookieOptions {
  secure: boolean;
  maxAgeSeconds: number;
}

export function buildSetCookie(guestId: string, options: CookieOptions): string {
  const attributes = [
    `${GUEST_COOKIE}=${serializeGuestCookie(guestId)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${options.maxAgeSeconds}`,
  ];
  if (options.secure) attributes.push("Secure");
  return attributes.join("; ");
}
