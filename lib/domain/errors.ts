/**
 * Stable failure taxonomy. Every user-facing failure maps to one code, one HTTP
 * status (before streaming) and one localized catalogue message.
 *
 * Codes are returned instead of prose so the API stays language-neutral and the
 * client localizes.
 */
export const ERROR_STATUS = {
  INVALID_REQUEST: 400,
  GUEST_INVALID: 401,
  ORIGIN_REJECTED: 403,
  MODEL_NOT_AVAILABLE: 404,
  EXERCISE_NOT_FOUND: 404,
  CONVERSATION_NOT_FOUND: 404,
  PROVIDER_NOT_FOUND: 404,
  CONNECTION_NOT_FOUND: 404,
  CREDENTIAL_NOT_FOUND: 404,
  MODEL_NOT_FOUND: 404,
  REQUEST_CONFLICT: 409,
  CONVERSATION_BUSY: 409,
  MODEL_DUPLICATE: 409,
  PROVIDER_CONFIG_LOCKED: 409,
  LIMIT_EXCEEDED: 409,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  RATE_LIMITED: 429,
  BUDGET_EXHAUSTED: 402,
  FREE_LANE_UNAVAILABLE: 503,
  ACCOUNTING_UNAVAILABLE: 503,
  PROVIDER_UNAVAILABLE: 503,
  STORAGE_UNAVAILABLE: 503,
  ENCRYPTION_UNAVAILABLE: 503,
  EMPTY_COMPLETION: 502,
  PROVIDER_TEST_FAILED: 502,
  INTERNAL_ERROR: 500,
  PROVIDER_NOT_SUPPORTED: 400,
  ENDPOINT_INVALID: 400,
  CREDENTIAL_INVALID: 400,
  FALLBACK_INVALID: 400,
} as const;

export type ErrorCode = keyof typeof ERROR_STATUS;

/**
 * Content-free classification of a provider failure. It refines
 * `PROVIDER_UNAVAILABLE` without changing the stable public error code, so a
 * fallback policy can refuse to retry an authentication, rate-limit or safety
 * failure even though the client still sees one provider error code.
 */
export type ProviderFailureKind =
  | "auth"
  | "rate-limit"
  | "network"
  | "timeout"
  | "stream"
  | "server"
  | "validation";

export interface AppErrorOptions {
  retryAfterSeconds?: number;
  /** Safe, content-free detail for server logs. Never sent to the client. */
  detail?: string;
  providerFailureKind?: ProviderFailureKind;
}

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly retryAfterSeconds?: number;
  readonly detail?: string;
  readonly providerFailureKind?: ProviderFailureKind;

  constructor(code: ErrorCode, options: AppErrorOptions = {}) {
    super(code);
    this.name = "AppError";
    this.code = code;
    this.status = ERROR_STATUS[code];
    this.retryAfterSeconds = options.retryAfterSeconds;
    this.detail = options.detail;
    this.providerFailureKind = options.providerFailureKind;
  }
}

export function isAppError(value: unknown): value is AppError {
  if (value instanceof AppError) return true;

  // Production bundlers may duplicate this module across chunks, which breaks
  // `instanceof` for an error thrown from another chunk. Accept only an object
  // that carries the exact AppError name and a known stable code.
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as { name?: unknown; code?: unknown };
  return (
    candidate.name === "AppError" &&
    typeof candidate.code === "string" &&
    Object.prototype.hasOwnProperty.call(ERROR_STATUS, candidate.code)
  );
}

export function toAppError(value: unknown): AppError {
  if (isAppError(value)) return value;
  return new AppError("INTERNAL_ERROR");
}

export interface ErrorEnvelope {
  error: {
    code: ErrorCode;
    retryAfterSeconds?: number;
  };
}

export function toErrorEnvelope(error: AppError): ErrorEnvelope {
  return {
    error: {
      code: error.code,
      ...(error.retryAfterSeconds !== undefined ? { retryAfterSeconds: error.retryAfterSeconds } : {}),
    },
  };
}
