import { describe, expect, it } from "vitest";
import {
  GUEST_COOKIE,
  buildSetCookie,
  createGuestId,
  hashGuestId,
  parseCookieHeader,
  readGuestCookieValue,
  serializeGuestCookie,
} from "@/lib/server/guest-cookie";

describe("guest cookie", () => {
  it("mints distinct, high-entropy guest ids", () => {
    const first = createGuestId();
    const second = createGuestId();
    expect(first).not.toBe(second);
    expect(first.length).toBeGreaterThanOrEqual(20);
  });

  it("hashes the guest id so the store never holds the raw value", () => {
    const guest = createGuestId();
    expect(hashGuestId(guest)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashGuestId(guest)).toBe(hashGuestId(guest));
    expect(hashGuestId(guest)).not.toContain(guest);
  });

  it("accepts a signed value it produced", () => {
    const guest = createGuestId();
    expect(readGuestCookieValue(serializeGuestCookie(guest))).toBe(guest);
  });

  it("rejects tampered, unsigned or truncated values", () => {
    const guest = createGuestId();
    const signed = serializeGuestCookie(guest);
    const tampered = `${guest}.${signed.split(".")[1].slice(0, -2)}xx`;
    expect(readGuestCookieValue(tampered)).toBeNull();
    expect(readGuestCookieValue(guest)).toBeNull();
    expect(readGuestCookieValue("")).toBeNull();
    expect(readGuestCookieValue(undefined)).toBeNull();
    expect(readGuestCookieValue(`${guest}.`)).toBeNull();
  });

  it("decodes a cookie header", () => {
    expect(parseCookieHeader(`${GUEST_COOKIE}=a.b; other=1; spaced=hello%20world`)).toEqual({
      [GUEST_COOKIE]: "a.b",
      other: "1",
      spaced: "hello world",
    });
    expect(parseCookieHeader(null)).toEqual({});
  });

  it("sets the hardened attributes and only adds Secure over TLS", () => {
    const guest = createGuestId();
    const insecure = buildSetCookie(guest, { secure: false, maxAgeSeconds: 60 });
    expect(insecure).toContain(`${GUEST_COOKIE}=`);
    expect(insecure).toContain("HttpOnly");
    expect(insecure).toContain("SameSite=Lax");
    expect(insecure).toContain("Max-Age=60");
    expect(insecure).not.toContain("Secure");
    expect(buildSetCookie(guest, { secure: true, maxAgeSeconds: 60 })).toContain("Secure");
  });
});
