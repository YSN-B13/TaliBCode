# ADR-016 - Durable storage for sessions, credentials, spending and provider attempts

| Document information | Value |
|---|---|
| Status | **Proposed** - Phase 5C.1 deliverable for founder review. Not approved. |
| Date | 17 December 2026 |
| Phase | 5C.1 - live-provider readiness; no durable adapter implemented |
| Companion documents | [Live provider readiness spec](../specs/LIVE_PROVIDER_READINESS.md), [Founder decisions](./FOUNDER_DECISIONS_REQUIRED.md), [Provider management spec](../specs/PROVIDER_MANAGEMENT.md), [ADR-015](./ADR-015-PROVIDER_MANAGEMENT.md), [ADR-014](./PHASE_02_ARCHITECTURE_DECISIONS.md), [Technical design](../TECHNICAL_DESIGN.md) |
| Related decisions | D-14 (accounts/history/hosting/data handling), D-11 (credentials/funding) |

**How to read.** This ADR compares storage options for the data the application already has in process memory. It recommends the simplest option that can enforce transactional spending and decrypt credentials correctly. It does **not** authorize implementing a database, adding a dependency, persisting real credentials, hosting a pilot or changing D-14.

---

## Context

Phase 5B/5C.1 keeps all state in process memory (`lib/infrastructure/memory/stores.ts`, `lib/providers/store.ts`):

- guest records and the guest conversation (TTL);
- provider connections, encrypted credential envelopes and model configuration;
- spend allowances and per-request reservations/holds;
- provider attempts (in-memory inside `FallbackChatGateway`, not persisted at all today).

This is acceptable for a local simulated prototype but not for live provider inference:

1. **Budget enforcement (C-06):** atomic reserve → dispatch → settle/unknown requires shared transaction boundaries. In-memory maps are single-process only and vanish on restart. A crash after dispatch erases both the hold and the spent amount, resetting the allowance.
2. **Credentials:** saving a real API key into a process that forgets it on restart or loses it across instances is unusable; production also refuses credential writes without `TALIB_CREDENTIAL_KEY` (`ENCRYPTION_UNAVAILABLE`).
3. **Idempotency:** `requestId` duplicate prevention (`CONVERSATION_BUSY`, hold-ownership) currently relies on one process memory; concurrent requests across workers or a restart can double-dispatch.
4. **Provider attempts:** reconciliation and audit of `hold → dispatch → settle / unknown / release` needs durable rows; the current attempt records are not persisted.
5. **Hosting:** `assertLocalPrototype()` refuses `TALIB_DEPLOYMENT=hosted` until durable guest, conversation and ledger adapters exist (ADR-014). Serverless platforms with per-invocation memory cannot be the authority.

### Data inventory

| Entity | Shape / access pattern | Consistency need | Candidate retention (proposal) |
|---|---|---|---|
| Guest session | hashed guest id, signed cookie identity, expiry | Per-guest writes; must not be minted on read | Session TTL; no account required |
| Conversation | one active conversation per guest, messages/turns, expiry | Read/write during a turn; clear must win over late completion | Short TTL (proposal: 24h; D-08/D-14 decide) |
| Provider connection | owner hash, provider id, fields, status/lifecycle, timestamps | Owner-scoped CRUD | Until user deletes/disconnects |
| Credential envelope | owner hash, connection id, credential id, ciphertext/iv/tag/keyVersion, masked hint | Must match owner/connection on read; delete on disconnect | Until rotated/deleted |
| Model configuration | owner hash, default/fallback ids, temperature/max tokens | Owner-scoped update | Until user resets/deletes |
| Spending allowance | scope (`global:free`, `guest:<hash>`), limit, reserved, spent | **Atomic** check-and-reserve under concurrency | Rolling window/allowance period per D-11 |
| Reservation / hold | scope, requestId, amount, state (`reserved|dispatched|settled|unknown|released`), timestamps, expiry | **Atomic** create, state transition, idempotency on `(scope, requestId)`, startup sweep | Amounts only; proposal 30 days after terminal state |
| Provider attempt | requestId, owner hash, modelId, providerId, outcome, error code, duration, timestamps, provider request id | Append-only; used for reconciliation/audit | Metadata only; proposal 30 days; no prompt/code content |

---

## Options considered

### Option A - In-memory stores (current)

| Aspect | Assessment |
|---|---|
| Simplicity | Highest; zero setup, already implemented. |
| Budget safety | **Unacceptable for live inference.** No cross-process atomicity; restart resets allowances and erases `unknown` holds; cannot reconcile. |
| Credentials | Lost on restart; cannot be used by a hosted pilot. |
| Verdict | Keep only for local development, deterministic tests and the simulated prototype. |

### Option B - SQLite (single-node relational file)

| Aspect | Assessment |
|---|---|
| Simplicity | High for a single Node instance. One file on a persistent volume, no server/process to operate, SQL ACID transactions, `BEGIN IMMEDIATE` serializes writers, WAL for readers. Node 22.12+ ships `node:sqlite` (experimental on Node 22; verify stability on the chosen Node release) so no new runtime service is needed; a vetted driver can be chosen if experimental status is unacceptable. |
| Budget safety | Good: `CHECK (reserved + spent + amount <= limit)` style conditional `UPDATE ... RETURNING`, unique `(scope, request_id)` and `UPDATE ... WHERE state = ...` transitions give atomic holds, idempotency and no blind release after dispatch. |
| Multi-instance / serverless | **Not suitable** across multiple writers or ephemeral/serverless filesystems. Requires one long-lived Node process and a persistent disk. |
| Credentials | Encrypted envelopes stored in rows; encryption key must **not** be stored in the same file — use env/KMS. Key version column allows rotation. Backups must be encrypted and access-controlled. |
| Operations | Backups = consistent file copy / `VACUUM INTO`; migrations via versioned SQL; startup recovery can sweep expired `reserved` rows and move stale `dispatched` rows to `unknown`. |
| Verdict | **Recommended default for the first live pilot** if deployment is a single persistent Node instance (the current app runs as one Next.js Node server). |

### Option C - PostgreSQL

| Aspect | Assessment |
|---|---|
| Simplicity | Lower: requires a managed/serverless Postgres instance, connection pooling, migrations tooling and a driver dependency; ongoing backup/upgrade/credential operations. |
| Budget safety | Best: row-level locking/`SERIALIZABLE`, atomic conditional updates/`RETURNING`, partial unique indexes, advisory locks for sweeps; supports many app instances and serverless/edge deployments. |
| Multi-instance / serverless | Required for Vercel-style serverless or horizontal scaling. |
| Credentials | Same envelope storage; use managed encryption-at-rest in addition to application AES-256-GCM; key in KMS/env, never in the database. |
| Operations | Mature managed options, point-in-time recovery, but heavier than SQLite for a student project. |
| Verdict | Use when the founder chooses a serverless or multi-instance hosted platform, or when the pilot outgrows one instance. Do not start here if a single Node instance with a persistent disk is acceptable. |

### Option D - Redis

| Aspect | Assessment |
|---|---|
| Simplicity | Medium-high for caching/rate limits, but needs a server or managed service; persistence (AOF/RDB) is asynchronous by default and can lose recent writes on failure. |
| Budget safety | Weak as the system of record: single-threaded Lua/`MULTI` can make operations atomic, but durability against restart/crash, reconciliation queries and relational integrity are weaker than a SQL database. |
| Credentials | Not ideal as primary credential store without careful encryption/persistence review. |
| Verdict | Not recommended as the authoritative store. May later be added for short-lived rate limits/caches if scale justifies it; not in the first pilot. |

### Comparison summary

| Requirement | In-memory | SQLite | PostgreSQL | Redis |
|---|---|---|---|---|
| Atomic reserve/settle under concurrency | Single process only | Yes (serialized writer) | Yes (multi-instance) | Yes with Lua, limited durability |
| Survives restart / crash recovery | No | Yes | Yes | Depends on persistence config |
| Multi-instance/serverless | No | No | Yes | Yes |
| Operational cost | Lowest | Low | Medium | Medium |
| New dependency | None | None with Node built-in SQLite (experimental on Node 22) or approved driver | Driver + service | Client + service |
| Fits current single Next.js server | Yes (unsafe) | **Yes** | Overkill | Overkill |
| Credentials + ledger + attempts in one transactional store | No | Yes | Yes | Not ideal |

---

## Decision (proposed)

**Adopt SQLite as the first durable adapter, behind the existing store ports, for a single-instance deployment with a persistent volume.** Keep PostgreSQL as the documented migration target if the founder selects a serverless/multi-instance host. Do not add Redis or a database dependency in Phase 5C.1.

Implementation constraints for Phase 5C.2 (if approved):

1. **Ports first.** Implement `GuestStore`, `ConversationStore`, `RateLimiter`, `SpendLedger` and the provider stores (`ConnectionStore`, `CredentialVault`, `ModelConfigStore`) as durable adapters; keep memory adapters for tests/local simulation.
2. **Schema and migrations.** Versioned SQL migrations checked into the repository; no destructive migration without approval (database-migrations rules). Tables for guests, conversations, provider connections, credentials, model configs, ledger buckets, reservations and provider attempts as inventoried above. Store hashes/opaque ids, not raw secrets or prompt text in ledger/attempt tables.
3. **Atomic spending.** A single transaction must (a) enforce `reserved + spent + amount <= limit` for all affected scopes, (b) insert a unique hold `(scope, request_id, amount, state='reserved')`, and reject duplicates. Dispatch flips `reserved → dispatched`; settlement/unknown/release are conditional updates from allowed states only. Never allow `released` after `dispatched`.
4. **Startup recovery / reconciliation.** At startup, release expired `reserved` holds that were never dispatched; move expired `dispatched` rows to `unknown` and keep them counted; reconcile `unknown` rows against provider records/operator decision before expiry. Expose an operator-visible count of unresolved holds.
5. **Key management.** `TALIB_CREDENTIAL_KEY` remains the server-only 32-byte base64 key in production (never in the DB/backups). Support a key-version ring for rotation (re-encrypt with new version) and document provisioning, rotation, backup and deletion. Losing the key makes credentials unrecoverable and must fail closed; do not fall back to plaintext. Startup must refuse hosted mode without a valid durable store and configured key.
6. **WAL, backup and file permissions.** Enable WAL, busy timeout and foreign keys; restrict database file permissions; document encrypted backup/restore and ensure backups are included in deletion/retention policy.
7. **Fail closed.** If the durable store is unavailable or a transaction cannot commit, return a stable error (e.g. `ACCOUNTING_UNAVAILABLE` or a provider-config error) and do not call the provider. No in-memory fallback outside explicit local development.
8. **Retention and deletion.** Connection deletion removes credentials/config references; guest/session TTL and conversation TTL are enforced by queries/sweeps; ledger/attempt retention is amounts/metadata only. Exact periods require D-14/D-08 approval.

## Consequences

**Positive**

- A single-instance pilot gets durable credentials, atomic budget enforcement, restart-safe holds and reconciliation with minimal operational overhead and no mandatory new service.
- Existing memory adapters and ports remain valid for deterministic tests.
- A clear path to PostgreSQL if hosting changes; no lock-in to an unapproved service.

**Negative / costs**

- SQLite is not safe on serverless or multiple concurrent app instances; choosing it constrains the hosting decision to one persistent Node instance.
- `node:sqlite` is marked experimental on Node 22; an approved driver or newer Node release may be needed to avoid experimental API risk.
- Adds schema migration, backup, key-rotation and operator reconciliation work that the current prototype does not have.
- The first pilot still needs real credentials stored somewhere; until approved and implemented, saving a key cannot survive a restart and hosted mode remains refused.

## Approval gate

This ADR is **proposed**. Before implementation the founder must confirm (see [FOUNDER_DECISIONS_REQUIRED.md](./FOUNDER_DECISIONS_REQUIRED.md)):

- D-14: hosting model (single Node instance vs serverless/multi-instance), durable storage choice (SQLite vs PostgreSQL), retention/deletion, and whether guest sessions/conversations persist.
- D-11: credential ownership, key provisioning/rotation/backup responsibility, and whether real BYOK credentials may be persisted before the first pilot.
- Explicit authorization to add the storage implementation/dependency and begin Phase 5C.2.

Until then, no database is added and all state remains process-local for simulated/mock flows only.
