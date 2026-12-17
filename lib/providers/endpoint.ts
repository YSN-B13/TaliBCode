import { AppError } from "@/lib/domain/errors";

/**
 * Strict endpoint validation for user-supplied OpenAI-compatible base URLs.
 *
 * The goal is to stop the browser from turning the server into an SSRF proxy:
 * only HTTPS public endpoints are accepted by default, credentials in the URL
 * are rejected, non-standard ports are rejected, and loopback is available only
 * when the caller explicitly enables it outside production.
 *
 * DNS rebinding cannot be solved by parsing the URL alone. `validateEndpoint`
 * therefore accepts an injected resolver and checks every resolved address.
 * A live adapter MUST call it again immediately before each request and use
 * `redirect: "error"` so a redirect cannot move the request to another host.
 */

export interface EndpointPolicy {
  /** Explicitly authorized local development. Never enable in production. */
  allowLocal: boolean;
  /** HTTP is accepted only together with `allowLocal` and a loopback host. */
  allowHttp?: boolean;
  /** Injected DNS resolver. Returning an empty list is a failure. */
  resolver?: (hostname: string) => Promise<string[]>;
}

export interface ValidatedEndpoint {
  /** Normalized URL without trailing slash, credentials, query or hash. */
  url: string;
  hostname: string;
  port: number;
  isLoopback: boolean;
}

export const ENDPOINT_FETCH_OPTIONS = {
  redirect: "error",
  cache: "no-store",
} as const;

const BLOCKED_HOSTNAMES = new Set([
  "metadata",
  "metadata.google.internal",
  "metadata.goog",
  "instance-data",
  "metadata.azure.internal",
]);

const BLOCKED_SUFFIXES = [".local", ".internal", ".lan", ".home.arpa", ".localhost"];

const LOOPBACK_V4 = /^127\./;
const PRIVATE_V4 = [
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^169\.254\./,
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./,
  /^198\.(1[89])\./,
  /^0\./,
];

function fail(detail: string): never {
  throw new AppError("ENDPOINT_INVALID", { detail });
}

function stripBrackets(hostname: string): string {
  return hostname.startsWith("[") && hostname.endsWith("]") ? hostname.slice(1, -1) : hostname;
}

export function isLoopbackAddress(address: string): boolean {
  const value = stripBrackets(address).toLowerCase();
  if (value === "::1" || value === "0:0:0:0:0:0:0:1") return true;
  if (LOOPBACK_V4.test(value)) return true;
  if (value.startsWith("::ffff:127.")) return true;
  return false;
}

export function isPrivateAddress(address: string): boolean {
  const value = stripBrackets(address).toLowerCase();
  if (isLoopbackAddress(value)) return true;
  if (PRIVATE_V4.some((pattern) => pattern.test(value))) return true;
  if (value === "::" || value === "0.0.0.0") return true;
  if (value.startsWith("fc") || value.startsWith("fd")) return true;
  if (value.startsWith("fe8") || value.startsWith("fe9") || value.startsWith("fea") || value.startsWith("feb")) {
    return true;
  }
  if (value.startsWith("ff")) return true;
  return false;
}

function isIpLiteral(hostname: string): boolean {
  if (hostname.includes(":")) return true;
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname);
}

function isBlockedHostname(hostname: string): boolean {
  const value = hostname.toLowerCase();
  if (BLOCKED_HOSTNAMES.has(value)) return true;
  return BLOCKED_SUFFIXES.some((suffix) => value.endsWith(suffix));
}

function normalizeUrl(url: URL): string {
  const path = url.pathname.replace(/\/+$/, "");
  return `${url.origin}${path}`;
}

/**
 * Validates and normalizes one endpoint. Throws `ENDPOINT_INVALID` for every
 * rejection; the detail is content-free and never includes a credential.
 */
export async function validateEndpoint(
  raw: string,
  policy: EndpointPolicy,
): Promise<ValidatedEndpoint> {
  if (typeof raw !== "string") fail("endpoint must be a string");
  const value = raw.trim();
  if (value.length === 0 || value.length > 300) fail("endpoint length is invalid");

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    fail("endpoint is not a valid URL");
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    fail("only http and https endpoints are supported");
  }
  if (url.username.length > 0 || url.password.length > 0) {
    fail("endpoint must not contain credentials");
  }
  if (url.search.length > 0 || url.hash.length > 0) {
    fail("endpoint must not contain a query string or fragment");
  }

  const hostname = stripBrackets(url.hostname).toLowerCase();
  if (hostname.length === 0) fail("endpoint has no host");

  if (isBlockedHostname(hostname)) fail("endpoint host is not allowed");

  const isLoopback =
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    (isIpLiteral(hostname) && isLoopbackAddress(hostname));

  if (isLoopback && !policy.allowLocal) {
    fail("loopback endpoints are not allowed in this environment");
  }

  if (url.protocol === "http:") {
    if (!policy.allowLocal || !policy.allowHttp) fail("http is only allowed for local development");
    if (!isLoopback) fail("http is only allowed for a loopback host");
  }

  const explicitPort = url.port.length > 0;
  const port = explicitPort ? Number(url.port) : url.protocol === "https:" ? 443 : 80;
  if (!Number.isInteger(port) || port <= 0 || port > 65_535) fail("endpoint port is invalid");

  if (isLoopback) {
    if (!explicitPort) fail("loopback endpoints must include an explicit port");
    if (port < 1024) fail("loopback endpoints must not use a privileged port");
  } else {
    if (explicitPort && port !== 443) fail("only the default HTTPS port is allowed");
    if (port !== 443) fail("only the default HTTPS port is allowed");
  }

  if (isIpLiteral(hostname)) {
    if (isPrivateAddress(hostname) && !isLoopback) fail("private network addresses are not allowed");
    if (isLoopback && !policy.allowLocal) fail("loopback endpoints are not allowed");
  } else if (!isLoopback) {
    if (!hostname.includes(".")) fail("endpoint host must be a fully qualified domain name");
    if (isPrivateAddress(hostname)) fail("private network addresses are not allowed");
  }

  if (policy.resolver) {
    let addresses: string[];
    try {
      addresses = await policy.resolver(hostname);
    } catch {
      fail("endpoint host could not be resolved");
    }
    if (addresses.length === 0) fail("endpoint host could not be resolved");
    for (const address of addresses) {
      if (isLoopbackAddress(address)) {
        if (!policy.allowLocal) fail("endpoint resolves to a loopback address");
        continue;
      }
      if (isPrivateAddress(address)) fail("endpoint resolves to a private address");
    }
  }

  return {
    url: normalizeUrl(url),
    hostname,
    port,
    isLoopback,
  };
}

/** Convenience wrapper for provider fields that carry an endpoint. */
export function endpointPolicyFromEnv(
  env: Record<string, string | undefined>,
): EndpointPolicy {
  const allowLocal = env.NODE_ENV !== "production" && env.TALIB_ALLOW_LOCAL_ENDPOINTS === "yes";
  return { allowLocal, allowHttp: allowLocal };
}

/**
 * Re-validates a stored endpoint immediately before a dispatch.
 *
 * `validateEndpoint` at save time cannot stop DNS rebinding: a hostname can
 * resolve to a public address now and a private one later. A live adapter must
 * call this function (with a DNS resolver in the policy) on every request and
 * connect only to the validated destination, with `ENDPOINT_FETCH_OPTIONS`.
 * This build never calls it from a network path because live custom endpoints
 * remain disabled pending network-security review. It is tested so a future
 * adapter has a small, hard-to-bypass entry point.
 */
export async function revalidateEndpointForDispatch(
  raw: string,
  policy: EndpointPolicy,
): Promise<ValidatedEndpoint> {
  if (!policy.resolver) {
    throw new AppError("ENDPOINT_INVALID", {
      detail: "connection-time DNS resolution is required before dispatch",
    });
  }
  return validateEndpoint(raw, policy);
}
