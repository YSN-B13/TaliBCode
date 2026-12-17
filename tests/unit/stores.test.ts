import { describe, expect, it } from "vitest";
import type { Conversation } from "@/lib/application/ports";
import {
  MemoryConversationStore,
  MemoryRateLimiter,
  MemorySpendLedger,
} from "@/lib/infrastructure/memory/stores";

function fakeClock(start = 0) {
  let now = start;
  return {
    clock: { now: () => now },
    advance(ms: number) {
      now += ms;
    },
  };
}

describe("spend ledger", () => {
  const ledger = () => new MemorySpendLedger({ globalFree: 100, guest: 50 });

  it("holds funds and refuses more than the scope can afford", () => {
    const instance = ledger();
    expect(instance.reserve("guest:a", 40)).toBe(true);
    expect(instance.reserve("guest:a", 20)).toBe(false);
    expect(instance.remaining("guest:a")).toBe(10);
  });

  it("keeps scopes independent", () => {
    const instance = ledger();
    expect(instance.reserve("global:free", 80)).toBe(true);
    expect(instance.reserve("guest:a", 40)).toBe(true);
    expect(instance.remaining("global:free")).toBe(20);
    expect(instance.remaining("guest:a")).toBe(10);
  });

  it("releases a hold that was never spent", () => {
    const instance = ledger();
    instance.reserve("guest:a", 30);
    instance.release("guest:a", 30);
    expect(instance.remaining("guest:a")).toBe(50);
  });

  it("converts a hold into the actual spend", () => {
    const instance = ledger();
    instance.reserve("guest:a", 40);
    instance.settle("guest:a", 40, 12);
    expect(instance.remaining("guest:a")).toBe(38);
  });

  it("never settles beyond the limit", () => {
    const instance = ledger();
    instance.reserve("guest:a", 40);
    instance.settle("guest:a", 40, 500);
    expect(instance.remaining("guest:a")).toBe(0);
  });

  it("can be exhausted to exercise a denial path", () => {
    const instance = ledger();
    instance.exhaust("guest:a");
    expect(instance.reserve("guest:a", 1)).toBe(false);
    expect(instance.remaining("guest:a")).toBe(0);
  });

  it("holds a request idempotently and tracks the reserved state", () => {
    const instance = ledger();
    expect(instance.hold("guest:a", "req_1", 20)).toBe(true);
    expect(instance.hold("guest:a", "req_1", 20)).toBe(false);
    expect(instance.reservationState("guest:a", "req_1")).toBe("reserved");
    expect(instance.remaining("guest:a")).toBe(30);
  });

  it("never releases a hold after dispatch", () => {
    const instance = ledger();
    instance.hold("guest:a", "req_1", 20);
    instance.markDispatched("guest:a", "req_1");
    expect(instance.reservationState("guest:a", "req_1")).toBe("dispatched");
    instance.releaseHold("guest:a", "req_1");
    expect(instance.reservationState("guest:a", "req_1")).toBe("dispatched");
    expect(instance.remaining("guest:a")).toBe(30);
  });

  it("settles a request with the actual spend", () => {
    const instance = ledger();
    instance.hold("guest:a", "req_1", 20);
    instance.markDispatched("guest:a", "req_1");
    instance.settleRequest("guest:a", "req_1", 7);
    expect(instance.reservationState("guest:a", "req_1")).toBe("settled");
    expect(instance.remaining("guest:a")).toBe(43);
  });

  it("keeps unknown billing counted and refuses a later release or settle", () => {
    const instance = ledger();
    instance.hold("guest:a", "req_1", 20);
    instance.markDispatched("guest:a", "req_1");
    instance.markUnknown("guest:a", "req_1");
    expect(instance.reservationState("guest:a", "req_1")).toBe("unknown");
    expect(instance.remaining("guest:a")).toBe(30);

    instance.releaseHold("guest:a", "req_1");
    instance.settleRequest("guest:a", "req_1", 1);
    expect(instance.reservationState("guest:a", "req_1")).toBe("unknown");
    expect(instance.remaining("guest:a")).toBe(30);
  });

  it("releases a hold that is still provably undispatched", () => {
    const instance = ledger();
    instance.hold("guest:a", "req_1", 20);
    instance.releaseHold("guest:a", "req_1");
    expect(instance.reservationState("guest:a", "req_1")).toBe("released");
    expect(instance.remaining("guest:a")).toBe(50);
  });

  it("cannot double-reserve the same request id", () => {
    const instance = ledger();
    expect(instance.hold("guest:a", "req_1", 20)).toBe(true);
    expect(instance.hold("guest:a", "req_1", 20)).toBe(false);
    expect(instance.remaining("guest:a")).toBe(30);
    // Even after settlement the request id stays consumed, so a replayed turn
    // can never be re-held under the same id.
    instance.settleRequest("guest:a", "req_1", 5);
    expect(instance.hold("guest:a", "req_1", 20)).toBe(false);
  });

  it("admits only one of several concurrent holds when funds are tight", async () => {
    const instance = ledger();
    // Guest limit is 50; two 40-token holds cannot both succeed.
    const results = await Promise.all([
      Promise.resolve().then(() => instance.hold("guest:a", "req_a", 40)),
      Promise.resolve().then(() => instance.hold("guest:a", "req_b", 40)),
      Promise.resolve().then(() => instance.hold("guest:a", "req_c", 40)),
    ]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(instance.remaining("guest:a")).toBe(10);
  });

  it("loses all reservation state on restart and cannot reconcile unknown holds", () => {
    const instance = ledger();
    instance.hold("guest:a", "req_1", 20);
    instance.markDispatched("guest:a", "req_1");
    instance.markUnknown("guest:a", "req_1");
    expect(instance.remaining("guest:a")).toBe(30);

    // Documented limitation: the memory ledger is process-local. A new
    // instance starts with a full allowance and no memory of the unknown hold,
    // so reconciliation requires the durable adapter proposed in ADR-016.
    const restarted = ledger();
    expect(restarted.remaining("guest:a")).toBe(50);
    expect(restarted.reservationState("guest:a", "req_1")).toBeUndefined();
  });
});

describe("rate limiter", () => {
  it("allows the limit and reports when the next attempt is possible", () => {
    const { clock, advance } = fakeClock();
    const limiter = new MemoryRateLimiter(clock);

    expect(limiter.take("guest:a", 2, 1_000)).toEqual({ allowed: true });
    expect(limiter.take("guest:a", 2, 1_000)).toEqual({ allowed: true });
    const denied = limiter.take("guest:a", 2, 1_000);
    expect(denied.allowed).toBe(false);
    expect(denied.retryAfterSeconds).toBe(1);

    advance(1_000);
    expect(limiter.take("guest:a", 2, 1_000)).toEqual({ allowed: true });
  });

  it("separates keys", () => {
    const { clock } = fakeClock();
    const limiter = new MemoryRateLimiter(clock);
    limiter.take("guest:a", 1, 1_000);
    expect(limiter.take("guest:b", 1, 1_000)).toEqual({ allowed: true });
  });
});

describe("conversation store", () => {
  function conversation(overrides: Partial<Conversation> = {}): Conversation {
    return {
      id: "c1",
      guestHash: "hash-1",
      createdAt: 0,
      lastSeenAt: 0,
      expiresAt: 1_000,
      language: "en",
      mode: "learning",
      modelId: "sim-free-fast",
      turns: [],
      ...overrides,
    };
  }

  it("finds a conversation by guest hash", () => {
    const { clock } = fakeClock();
    const store = new MemoryConversationStore(clock);
    store.save(conversation());
    expect(store.getForGuest("hash-1")?.id).toBe("c1");
    expect(store.getForGuest("hash-2")).toBeUndefined();
  });

  it("treats an expired conversation as absent and removes it", () => {
    const { clock, advance } = fakeClock();
    const store = new MemoryConversationStore(clock);
    store.save(conversation());
    advance(1_001);
    expect(store.getForGuest("hash-1")).toBeUndefined();
    expect(store.getForGuest("hash-1")).toBeUndefined();
  });

  it("clears only the guest's conversation and reports whether one existed", () => {
    const { clock } = fakeClock();
    const store = new MemoryConversationStore(clock);
    store.save(conversation());
    expect(store.clearForGuest("hash-1")).toBe(true);
    expect(store.clearForGuest("hash-1")).toBe(false);
    expect(store.getForGuest("hash-1")).toBeUndefined();
  });
});
