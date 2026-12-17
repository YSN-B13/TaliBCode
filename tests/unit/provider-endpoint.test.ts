import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/domain/errors";
import {
  ENDPOINT_FETCH_OPTIONS,
  endpointPolicyFromEnv,
  isLoopbackAddress,
  isPrivateAddress,
  revalidateEndpointForDispatch,
  validateEndpoint,
  type EndpointPolicy,
} from "@/lib/providers/endpoint";

const PUBLIC: EndpointPolicy = { allowLocal: false };

async function expectEndpointError(
  raw: string,
  policy: EndpointPolicy = PUBLIC,
  detail?: RegExp,
): Promise<void> {
  try {
    await validateEndpoint(raw, policy);
    throw new Error(`Expected ${raw} to be rejected`);
  } catch (error) {
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).code).toBe("ENDPOINT_INVALID");
    if (detail) expect((error as AppError).detail ?? "").toMatch(detail);
  }
}

describe("endpoint validation", () => {
  it("accepts and normalizes a public HTTPS endpoint", async () => {
    const result = await validateEndpoint("  https://Example.COM:443/v1///  ", PUBLIC);
    expect(result).toEqual({
      url: "https://example.com/v1",
      hostname: "example.com",
      port: 443,
      isLoopback: false,
    });
  });

  it("permits a root path", async () => {
    const result = await validateEndpoint("https://api.example.com", PUBLIC);
    expect(result.url).toBe("https://api.example.com");
  });

  it("rejects malformed, empty and overlong values", async () => {
    await expectEndpointError("not a url");
    await expectEndpointError("");
    await expectEndpointError(`https://example.com/${"a".repeat(400)}`);
  });

  it("rejects non-http schemes", async () => {
    await expectEndpointError("ftp://example.com/v1");
    await expectEndpointError("file:///etc/passwd");
    await expectEndpointError("javascript:alert(1)");
  });

  it("rejects credentials, query strings and fragments", async () => {
    await expectEndpointError("https://user:pass@example.com/v1", PUBLIC, /credentials/);
    await expectEndpointError("https://example.com/v1?key=secret", PUBLIC, /query/);
    await expectEndpointError("https://example.com/v1#frag", PUBLIC, /fragment/);
  });

  it("rejects non-default ports for public hosts", async () => {
    await expectEndpointError("https://example.com:8443/v1", PUBLIC, /default HTTPS port/);
    await expectEndpointError("https://example.com:80/v1", PUBLIC, /default HTTPS port/);
  });

  it("rejects private network literals and metadata hosts", async () => {
    await expectEndpointError("https://10.0.0.5/v1");
    await expectEndpointError("https://192.168.1.2/v1");
    await expectEndpointError("https://172.16.0.1/v1");
    await expectEndpointError("https://169.254.169.254/latest/meta-data");
    await expectEndpointError("https://metadata.google.internal");
    await expectEndpointError("https://metadata");
    await expectEndpointError("https://service.internal");
    await expectEndpointError("https://printer.local");
    await expectEndpointError("https://[fe80::1]/v1");
    await expectEndpointError("https://[fd00::1]/v1");
    await expectEndpointError("https://intranet"); // not a fully qualified name
  });

  it("rejects HTTP unless local development is explicitly enabled", async () => {
    await expectEndpointError("http://127.0.0.1:11434/v1", PUBLIC);
    await expectEndpointError("http://127.0.0.1:11434/v1", { allowLocal: true });
    await expectEndpointError("http://127.0.0.1:11434/v1", { allowLocal: true, allowHttp: false });
  });

  it("permits a loopback endpoint only when local access is explicitly authorized", async () => {
    await expectEndpointError("http://127.0.0.1:11434/v1", PUBLIC, /loopback/);

    const result = await validateEndpoint("http://127.0.0.1:11434/v1", {
      allowLocal: true,
      allowHttp: true,
    });
    expect(result).toEqual({
      url: "http://127.0.0.1:11434/v1",
      hostname: "127.0.0.1",
      port: 11434,
      isLoopback: true,
    });

    const localhost = await validateEndpoint("https://localhost:8443/v1", { allowLocal: true });
    expect(localhost.isLoopback).toBe(true);

    const ipv6 = await validateEndpoint("http://[::1]:11434/v1", {
      allowLocal: true,
      allowHttp: true,
    });
    expect(ipv6.isLoopback).toBe(true);
  });

  it("requires an explicit, non-privileged port for loopback", async () => {
    await expectEndpointError("https://localhost/v1", { allowLocal: true }, /explicit port/);
    await expectEndpointError("https://127.0.0.1:443/v1", { allowLocal: true }, /explicit port/);
    await expectEndpointError("https://127.0.0.1:444/v1", { allowLocal: true }, /privileged/);
    await expectEndpointError("http://127.0.0.1:80/v1", { allowLocal: true, allowHttp: true }, /explicit port/);
    await expectEndpointError("http://127.0.0.1:1023/v1", { allowLocal: true, allowHttp: true }, /privileged/);
  });

  it("rejects non-loopback private hosts even when local access is allowed", async () => {
    await expectEndpointError("http://192.168.1.5:11434/v1", {
      allowLocal: true,
      allowHttp: true,
    });
    await expectEndpointError("https://10.0.0.5:8443/v1", { allowLocal: true });
  });

  it("checks every resolved address to defend against DNS rebinding", async () => {
    await expectEndpointError(
      "https://example.com/v1",
      { allowLocal: false, resolver: async () => ["93.184.216.34", "127.0.0.1"] },
      /loopback/,
    );
    await expectEndpointError(
      "https://example.com/v1",
      { allowLocal: false, resolver: async () => ["10.1.2.3"] },
      /private/,
    );
    await expectEndpointError(
      "https://example.com/v1",
      { allowLocal: false, resolver: async () => [] },
      /resolve/,
    );
    await expectEndpointError("https://example.com/v1", {
      allowLocal: false,
      resolver: async () => {
        throw new Error("ENOTFOUND");
      },
    });

    const allowed = await validateEndpoint("https://example.com/v1", {
      allowLocal: false,
      resolver: async () => ["93.184.216.34", "2606:2800:220:1:248:1893:25c8:1946"],
    });
    expect(allowed.url).toBe("https://example.com/v1");
  });

  it("never follows redirects and never caches endpoint checks", () => {
    expect(ENDPOINT_FETCH_OPTIONS).toEqual({ redirect: "error", cache: "no-store" });
  });

  it("requires a fresh DNS check before dispatch to stop rebinding", async () => {
    // No resolver configured: fail closed even if the URL looks public.
    await expect(
      revalidateEndpointForDispatch("https://example.com/v1", { allowLocal: false }),
    ).rejects.toMatchObject({ code: "ENDPOINT_INVALID" });

    // The same hostname that was public at save time now resolves to loopback.
    await expect(
      revalidateEndpointForDispatch("https://rebind.example.com/v1", {
        allowLocal: false,
        resolver: async () => ["127.0.0.1"],
      }),
    ).rejects.toMatchObject({ code: "ENDPOINT_INVALID" });

    await expect(
      revalidateEndpointForDispatch("https://rebind.example.com/v1", {
        allowLocal: false,
        resolver: async () => ["10.0.0.8"],
      }),
    ).rejects.toMatchObject({ code: "ENDPOINT_INVALID" });

    const ok = await revalidateEndpointForDispatch("https://api.example.com/v1", {
      allowLocal: false,
      resolver: async () => ["93.184.216.34"],
    });
    expect(ok.url).toBe("https://api.example.com/v1");
  });

  it("derives local policy from environment and refuses it in production", () => {
    expect(endpointPolicyFromEnv({ NODE_ENV: "development" }).allowLocal).toBe(false);
    expect(
      endpointPolicyFromEnv({ NODE_ENV: "development", TALIB_ALLOW_LOCAL_ENDPOINTS: "yes" })
        .allowLocal,
    ).toBe(true);
    expect(
      endpointPolicyFromEnv({ NODE_ENV: "production", TALIB_ALLOW_LOCAL_ENDPOINTS: "yes" })
        .allowLocal,
    ).toBe(false);
  });

  it("classifies addresses", () => {
    expect(isLoopbackAddress("127.0.0.1")).toBe(true);
    expect(isLoopbackAddress("::1")).toBe(true);
    expect(isLoopbackAddress("[::1]")).toBe(true);
    expect(isLoopbackAddress("::ffff:127.0.0.1")).toBe(true);
    expect(isLoopbackAddress("8.8.8.8")).toBe(false);
    expect(isPrivateAddress("192.168.1.2")).toBe(true);
    expect(isPrivateAddress("fc00::1")).toBe(true);
    expect(isPrivateAddress("8.8.8.8")).toBe(false);
  });
});
