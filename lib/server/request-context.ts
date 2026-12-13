import type { Clock, GuestStore } from "@/lib/application/ports";
import { LIMITS } from "@/lib/config/limits";
import { AppError } from "@/lib/domain/errors";
import {
  GUEST_COOKIE,
  buildSetCookie,
  createGuestId,
  hashGuestId,
  parseCookieHeader,
  readGuestCookieValue,
} from "./guest-cookie";

export interface GuestResolution {
  guestId: string;
  guestHash: string;
  /** Present only when a new signed cookie must be set on the response. */
  setCookie?: string;
  isNew: boolean;
}

/**
 * Resolves the guest identity from the signed cookie, minting one on first use.
 * The raw guest id is never returned to the client in a body or header.
 */
export function resolveGuest(
  request: Request,
  dependencies: { guests: GuestStore; clock: Clock },
): GuestResolution {
  const now = dependencies.clock.now();
  const cookies = parseCookieHeader(request.headers.get("cookie"));
  const signed = readGuestCookieValue(cookies[GUEST_COOKIE]);

  if (signed) {
    const record = dependencies.guests.get(signed);
    if (record) {
      dependencies.guests.put({ ...record, lastSeenAt: now });
    } else {
      // Cookie is authentic but the record was lost (server restart). Keep the
      // identity and recreate the allowance record rather than silently
      // rotating it; the conversation itself is still gone.
      dependencies.guests.put({
        id: signed,
        createdAt: now,
        lastSeenAt: now,
        expiresAt: now + LIMITS.guestIdleMs,
      });
    }
    return { guestId: signed, guestHash: hashGuestId(signed), isNew: false };
  }

  const guestId = createGuestId();
  dependencies.guests.put({
    id: guestId,
    createdAt: now,
    lastSeenAt: now,
    expiresAt: now + LIMITS.guestIdleMs,
  });

  return {
    guestId,
    guestHash: hashGuestId(guestId),
    isNew: true,
    setCookie: buildSetCookie(guestId, {
      secure: new URL(request.url).protocol === "https:",
      maxAgeSeconds: Math.floor(LIMITS.guestIdleMs / 1000),
    }),
  };
}

/**
 * Reads an existing guest identity without minting one. Used by read-only
 * endpoints so a page load can never race a send and rotate the identity.
 */
export function peekGuest(request: Request): string | null {
  const cookies = parseCookieHeader(request.headers.get("cookie"));
  const guestId = readGuestCookieValue(cookies[GUEST_COOKIE]);
  return guestId ? hashGuestId(guestId) : null;
}

/**
 * Rejects cross-site requests before any work is done. A missing Origin is
 * allowed only when the browser did not label the request cross-site, so
 * server-to-server and test clients still work.
 */
export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");

  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    throw new AppError("ORIGIN_REJECTED", { detail: `sec-fetch-site=${fetchSite}` });
  }

  if (!origin) return;

  const url = new URL(request.url);
  const host = request.headers.get("host");
  const candidates = new Set([url.origin]);
  if (host) {
    candidates.add(`https://${host}`);
    candidates.add(`http://${host}`);
  }
  if (!candidates.has(origin)) {
    throw new AppError("ORIGIN_REJECTED", { detail: "origin mismatch" });
  }
}
