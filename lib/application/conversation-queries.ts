import type { ConversationView } from "@/lib/contracts/chat";
import type { ConversationStore } from "./ports";

/**
 * Read model for `GET /api/chat/conversation`.
 *
 * Turns are returned with their committed text only. A turn that is still
 * streaming, failed or was cancelled is reported without assistant text so a
 * reload can never present a partial answer as complete.
 */
export function getConversationView(
  guestHash: string,
  conversations: ConversationStore,
): ConversationView | undefined {
  const conversation = conversations.getForGuest(guestHash);
  if (!conversation) return undefined;

  return {
    conversationId: conversation.id,
    expiresAt: new Date(conversation.expiresAt).toISOString(),
    mode: conversation.mode,
    language: conversation.language,
    modelId: conversation.modelId,
    turns: conversation.turns.map((turn) => {
      const status = turn.status === "streaming" ? "cancelled" : turn.status;
      return {
        id: turn.id,
        userText: turn.userText,
        assistantText:
          status === "complete" || status === "incomplete" ? turn.assistantText : "",
        status,
        ...(turn.errorCode ? { errorCode: turn.errorCode } : {}),
        ...(turn.guardrail ? { guardrail: turn.guardrail } : {}),
        createdAt: new Date(turn.createdAt).toISOString(),
      };
    }),
  };
}

/** Deletes the guest's conversation. Allowance and rate state are untouched. */
export function clearConversation(guestHash: string, conversations: ConversationStore): boolean {
  return conversations.clearForGuest(guestHash);
}
