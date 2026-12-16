import type { Clock, GuestRecord, GuestStore, RateLimiter, RateLimitResult, ReservationState, SpendLedger } from "@/lib/application/ports";
import type { Conversation, ConversationStore } from "@/lib/application/ports";

export const systemClock: Clock = { now: () => Date.now() };

export class MemoryGuestStore implements GuestStore {
  private readonly guests = new Map<string, GuestRecord>();

  get(id: string): GuestRecord | undefined {
    const record = this.guests.get(id);
    if (!record) return undefined;
    if (record.expiresAt <= Date.now()) {
      this.guests.delete(id);
      return undefined;
    }
    return record;
  }

  put(record: GuestRecord): void {
    this.guests.set(record.id, record);
  }
}

export class MemoryConversationStore implements ConversationStore {
  private readonly byId = new Map<string, Conversation>();
  private readonly byGuest = new Map<string, string>();

  constructor(private readonly clock: Clock = systemClock) {}

  getForGuest(guestHash: string): Conversation | undefined {
    const id = this.byGuest.get(guestHash);
    if (!id) return undefined;
    const conversation = this.byId.get(id);
    if (!conversation) {
      this.byGuest.delete(guestHash);
      return undefined;
    }
    if (conversation.expiresAt <= this.clock.now()) {
      this.remove(conversation.id);
      return undefined;
    }
    return conversation;
  }

  save(conversation: Conversation): void {
    this.byId.set(conversation.id, conversation);
    this.byGuest.set(conversation.guestHash, conversation.id);
  }

  remove(conversationId: string): void {
    const conversation = this.byId.get(conversationId);
    if (!conversation) return;
    this.byId.delete(conversationId);
    if (this.byGuest.get(conversation.guestHash) === conversationId) {
      this.byGuest.delete(conversation.guestHash);
    }
  }

  clearForGuest(guestHash: string): boolean {
    const id = this.byGuest.get(guestHash);
    if (!id) return false;
    this.remove(id);
    return true;
  }
}

interface LedgerBucket {
  limit: number;
  reserved: number;
  spent: number;
}

/**
 * Local, in-memory ledger with the same reserve/settle/release shape the
 * durable adapter will implement. It is explicitly not safe for a hosted
 * deployment: state is lost on restart and is not shared across processes.
 */
export class MemorySpendLedger implements SpendLedger {
  private readonly buckets = new Map<string, LedgerBucket>();
  private readonly holds = new Map<string, { amount: number; state: ReservationState }>();

  constructor(
    private readonly limits: { globalFree: number; guest: number } = {
      globalFree: 400_000,
      guest: 60_000,
    },
  ) {}

  private bucket(scope: string): LedgerBucket {
    let bucket = this.buckets.get(scope);
    if (!bucket) {
      bucket = {
        limit: scope.startsWith("global:") ? this.limits.globalFree : this.limits.guest,
        reserved: 0,
        spent: 0,
      };
      this.buckets.set(scope, bucket);
    }
    return bucket;
  }

  private key(scope: string, requestId: string): string {
    return `${scope}\u0000${requestId}`;
  }

  reserve(scope: string, amount: number): boolean {
    const bucket = this.bucket(scope);
    if (amount <= 0) return true;
    if (bucket.reserved + bucket.spent + amount > bucket.limit) return false;
    bucket.reserved += amount;
    return true;
  }

  release(scope: string, amount: number): void {
    const bucket = this.bucket(scope);
    bucket.reserved = Math.max(0, bucket.reserved - Math.max(0, amount));
  }

  settle(scope: string, reservedAmount: number, spentAmount: number): void {
    const bucket = this.bucket(scope);
    bucket.reserved = Math.max(0, bucket.reserved - Math.max(0, reservedAmount));
    bucket.spent = Math.min(bucket.limit, bucket.spent + Math.max(0, spentAmount));
  }

  remaining(scope: string): number {
    const bucket = this.bucket(scope);
    return Math.max(0, bucket.limit - bucket.spent - bucket.reserved);
  }

  exhaust(scope: string): void {
    const bucket = this.bucket(scope);
    bucket.spent = bucket.limit;
  }

  hold(scope: string, requestId: string, amount: number): boolean {
    const key = this.key(scope, requestId);
    if (this.holds.has(key)) return false;
    if (!this.reserve(scope, amount)) return false;
    this.holds.set(key, { amount, state: "reserved" });
    return true;
  }

  markDispatched(scope: string, requestId: string): void {
    const held = this.holds.get(this.key(scope, requestId));
    if (held?.state === "reserved") held.state = "dispatched";
  }

  settleRequest(scope: string, requestId: string, spentAmount: number): void {
    const key = this.key(scope, requestId);
    const held = this.holds.get(key);
    if (!held || held.state === "settled" || held.state === "released" || held.state === "unknown") {
      return;
    }
    this.settle(scope, held.amount, spentAmount);
    held.state = "settled";
  }

  markUnknown(scope: string, requestId: string): void {
    const key = this.key(scope, requestId);
    const held = this.holds.get(key);
    if (!held || held.state === "settled" || held.state === "released") return;
    if (held.state === "unknown") return;
    // Move the hold into spend so no later caller can release it. Unknown
    // billing is always kept counted.
    const bucket = this.bucket(scope);
    bucket.reserved = Math.max(0, bucket.reserved - held.amount);
    bucket.spent = Math.min(bucket.limit, bucket.spent + held.amount);
    held.state = "unknown";
  }

  releaseHold(scope: string, requestId: string): void {
    const key = this.key(scope, requestId);
    const held = this.holds.get(key);
    if (!held || held.state !== "reserved") return;
    this.release(scope, held.amount);
    held.state = "released";
  }

  reservationState(scope: string, requestId: string): ReservationState | undefined {
    return this.holds.get(this.key(scope, requestId))?.state;
  }
}

export class MemoryRateLimiter implements RateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(private readonly clock: Clock = systemClock) {}

  take(key: string, limit: number, windowMs: number): RateLimitResult {
    const now = this.clock.now();
    const recent = (this.hits.get(key) ?? []).filter((timestamp) => now - timestamp < windowMs);
    if (recent.length >= limit) {
      this.hits.set(key, recent);
      const oldest = recent[0] ?? now;
      const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
      return { allowed: false, retryAfterSeconds };
    }
    recent.push(now);
    this.hits.set(key, recent);
    return { allowed: true };
  }
}
