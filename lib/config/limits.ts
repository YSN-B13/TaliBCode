/**
 * Prototype limits. Illustrative values, not approved founder limits (D-09,
 * D-11). They are configuration rather than scattered constants, but they are
 * deliberately in-memory and local-only (see ADR-014).
 */
export const LIMITS = {
  /** Per guest, per rolling window. */
  guestRequestsPerWindow: 20,
  rateWindowMs: 10 * 60_000,
  /** Tokens reserved but not yet settled, per guest, per day. */
  guestTokenAllowance: 60_000,
  /** Shared free-lane token allowance for the whole local process. */
  globalFreeTokenAllowance: 400_000,
  /** Conversation TTLs. */
  conversationIdleMs: 2 * 60 * 60_000,
  conversationAbsoluteMs: 8 * 60 * 60_000,
  guestIdleMs: 30 * 24 * 60 * 60_000,
  /** Request body cap in bytes. */
  maxRequestBytes: 32_768,
  /** Provider-management mutations, per guest, per rolling window. */
  providerWritesPerWindow: 60,
  providerWriteWindowMs: 10 * 60_000,
} as const;

export type Limits = typeof LIMITS;
