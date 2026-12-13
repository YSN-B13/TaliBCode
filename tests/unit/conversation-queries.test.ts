import { describe, expect, it } from "vitest";
import type { Conversation } from "@/lib/application/ports";
import { clearConversation, getConversationView } from "@/lib/application/conversation-queries";
import { MemoryConversationStore } from "@/lib/infrastructure/memory/stores";

const clock = { now: () => 10_000 };

function conversation(): Conversation {
  return {
    id: "c1",
    guestHash: "hash-1",
    createdAt: 1_000,
    lastSeenAt: 9_000,
    expiresAt: 100_000,
    language: "fr",
    mode: "execution",
    modelId: "sim-free-balanced",
    turns: [
      {
        id: "t1",
        requestId: "r1",
        userText: "question",
        assistantText: "committed answer",
        status: "complete",
        createdAt: 2_000,
      },
      {
        id: "t2",
        requestId: "r2",
        userText: "another",
        assistantText: "partial answer",
        status: "incomplete",
        guardrail: "INCOMPLETE",
        createdAt: 3_000,
      },
      {
        id: "t3",
        requestId: "r3",
        userText: "stuck",
        assistantText: "uncommitted text",
        status: "streaming",
        createdAt: 4_000,
      },
      {
        id: "t4",
        requestId: "r4",
        userText: "broken",
        assistantText: "should not leak",
        status: "error",
        errorCode: "PROVIDER_UNAVAILABLE",
        createdAt: 5_000,
      },
    ],
  };
}

describe("conversation read model", () => {
  it("returns nothing when the guest has no live conversation", () => {
    expect(getConversationView("hash-1", new MemoryConversationStore(clock))).toBeUndefined();
  });

  it("returns only committed assistant text and maps an interrupted turn to cancelled", () => {
    const store = new MemoryConversationStore(clock);
    store.save(conversation());

    const view = getConversationView("hash-1", store);
    expect(view).toMatchObject({
      conversationId: "c1",
      mode: "execution",
      language: "fr",
      modelId: "sim-free-balanced",
      expiresAt: new Date(100_000).toISOString(),
    });

    expect(view?.turns.map((turn) => turn.status)).toEqual([
      "complete",
      "incomplete",
      "cancelled",
      "error",
    ]);
    expect(view?.turns[0].assistantText).toBe("committed answer");
    expect(view?.turns[1]).toMatchObject({ assistantText: "partial answer", guardrail: "INCOMPLETE" });
    expect(view?.turns[2].assistantText).toBe("");
    expect(view?.turns[3]).toMatchObject({ assistantText: "", errorCode: "PROVIDER_UNAVAILABLE" });
    expect(view?.turns[0].createdAt).toBe(new Date(2_000).toISOString());
  });

  it("never returns another guest's conversation", () => {
    const store = new MemoryConversationStore(clock);
    store.save(conversation());
    expect(getConversationView("hash-2", store)).toBeUndefined();
  });

  it("clears content without touching guest identity or allowance", () => {
    const store = new MemoryConversationStore(clock);
    store.save(conversation());
    expect(clearConversation("hash-1", store)).toBe(true);
    expect(getConversationView("hash-1", store)).toBeUndefined();
    expect(clearConversation("hash-1", store)).toBe(false);
  });
});
