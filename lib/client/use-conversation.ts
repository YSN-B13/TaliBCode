"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ConversationView, TurnMeta } from "@/lib/contracts/chat";
import type { GuardrailCode } from "@/lib/learning/guardrails";
import type { AssistanceMode, Language } from "@/lib/learning/types";
import { readUIStream } from "./ui-stream";

export type MessageStatus = "streaming" | "complete" | "incomplete" | "cancelled" | "error";

export interface ChatMessageView {
  id: string;
  role: "user" | "assistant";
  text: string;
  status: MessageStatus;
  meta?: TurnMeta;
  guardrail?: GuardrailCode;
  errorCode?: string;
  retryAfterSeconds?: number;
}

export interface ConversationError {
  code: string;
  retryAfterSeconds?: number;
}

export type ConversationNotice = "restored" | "cleared" | null;

export interface UseConversationOptions {
  mode: AssistanceMode;
  language: Language;
  modelId: string;
  exerciseId?: string;
}

export interface UseConversationResult {
  messages: ChatMessageView[];
  busy: boolean;
  error: ConversationError | null;
  notice: ConversationNotice;
  send: (text: string) => Promise<void>;
  stop: () => void;
  retry: () => void;
  clear: () => Promise<void>;
  dismissError: () => void;
}

function errorFrom(payload: unknown): ConversationError {
  const candidate = payload as { error?: { code?: string; retryAfterSeconds?: number } } | null;
  return {
    code: candidate?.error?.code ?? "INTERNAL_ERROR",
    ...(candidate?.error?.retryAfterSeconds !== undefined
      ? { retryAfterSeconds: candidate.error.retryAfterSeconds }
      : {}),
  };
}

/**
 * Client state for one ephemeral conversation: transcript, streaming, cancel,
 * retry and clear. The server owns history; this hook only mirrors it.
 */
export function useConversation(options: UseConversationOptions): UseConversationResult {
  const { mode, language, modelId, exerciseId } = options;
  const [messages, setMessages] = useState<ChatMessageView[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ConversationError | null>(null);
  const [notice, setNotice] = useState<ConversationNotice>(null);
  const abortRef = useRef<AbortController | null>(null);
  const busyRef = useRef(false);

  const patch = useCallback((id: string, update: (message: ChatMessageView) => ChatMessageView) => {
    setMessages((previous) => previous.map((message) => (message.id === id ? update(message) : message)));
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch("/api/chat/conversation", {
          headers: { Accept: "application/json" },
        });
        if (cancelled || response.status === 204 || !response.ok) return;
        const view = (await response.json()) as ConversationView;
        if (cancelled) return;
        const restored: ChatMessageView[] = [];
        for (const turn of view.turns) {
          restored.push({ id: `u_${turn.id}`, role: "user", text: turn.userText, status: "complete" });
          if (turn.assistantText.trim().length > 0) {
            restored.push({
              id: `a_${turn.id}`,
              role: "assistant",
              text: turn.assistantText,
              status: turn.status === "incomplete" ? "incomplete" : "complete",
              ...(turn.guardrail ? { guardrail: turn.guardrail } : {}),
            });
          }
        }
        setMessages((previous) => (previous.length > 0 ? previous : restored));
        if (restored.length > 0) setNotice("restored");
      } catch {
        // A missing conversation is a normal state, not an error to surface.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const send = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (text.length === 0 || busyRef.current) return;

      busyRef.current = true;
      setBusy(true);
      setError(null);
      setNotice(null);

      const requestId = crypto.randomUUID();
      const controller = new AbortController();
      abortRef.current = controller;
      const assistantId = `a_${requestId}`;

      setMessages((previous) => [
        ...previous,
        { id: `u_${requestId}`, role: "user", text, status: "complete" },
        { id: assistantId, role: "assistant", text: "", status: "streaming" },
      ]);

      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
          body: JSON.stringify({
            requestId,
            message: text,
            mode,
            language,
            modelId,
            ...(exerciseId ? { exerciseId } : {}),
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          const failure = errorFrom(await response.json().catch(() => null));
          patch(assistantId, (message) => ({
            ...message,
            status: "error",
            errorCode: failure.code,
            ...(failure.retryAfterSeconds !== undefined
              ? { retryAfterSeconds: failure.retryAfterSeconds }
              : {}),
          }));
          setError(failure);
          return;
        }

        if (!response.body) {
          patch(assistantId, (message) => ({ ...message, status: "error", errorCode: "INTERNAL_ERROR" }));
          setError({ code: "INTERNAL_ERROR" });
          return;
        }

        let meta: TurnMeta | undefined;
        let guardrail: GuardrailCode | undefined;
        let streamError: ConversationError | null = null;
        let finishReason: "stop" | "length" | null = null;
        let streamed = "";

        for await (const chunk of readUIStream(response.body)) {
          switch (chunk.type) {
            case "data-meta":
              meta = chunk.data;
              break;
            case "text-delta":
              streamed += chunk.delta;
              patch(assistantId, (message) => ({ ...message, text: message.text + chunk.delta }));
              break;
            case "data-guardrail":
              guardrail = chunk.data.code;
              break;
            case "finish":
              finishReason = chunk.finishReason;
              break;
            case "error":
              streamError = {
                code: chunk.data.code,
                ...(chunk.data.retryAfterSeconds !== undefined
                  ? { retryAfterSeconds: chunk.data.retryAfterSeconds }
                  : {}),
              };
              break;
            default:
              break;
          }
        }

        if (streamError) {
          patch(assistantId, (message) => ({
            ...message,
            status: "error",
            errorCode: streamError.code,
            ...(streamError.retryAfterSeconds !== undefined
              ? { retryAfterSeconds: streamError.retryAfterSeconds }
              : {}),
          }));
          setError(streamError);
          return;
        }

        patch(assistantId, (message) => ({
          ...message,
          text: message.text || streamed,
          status: finishReason === "length" ? "incomplete" : "complete",
          ...(meta ? { meta } : {}),
          ...(guardrail ? { guardrail } : {}),
        }));
      } catch (caught) {
        if (controller.signal.aborted) {
          patch(assistantId, (message) => ({ ...message, status: "cancelled" }));
          return;
        }
        void caught;
        patch(assistantId, (message) => ({ ...message, status: "error", errorCode: "INTERNAL_ERROR" }));
        setError({ code: "INTERNAL_ERROR" });
      } finally {
        busyRef.current = false;
        setBusy(false);
        abortRef.current = null;
      }
    },
    [exerciseId, language, mode, modelId, patch],
  );

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const retry = useCallback(() => {
    if (busyRef.current) return;
    const lastUser = [...messages].reverse().find((message) => message.role === "user");
    if (!lastUser) return;
    setMessages((previous) => {
      const index = previous.findIndex((message) => message.id === lastUser.id);
      return index >= 0 ? previous.slice(0, index + 1) : previous;
    });
    void send(lastUser.text);
  }, [messages, send]);

  const clear = useCallback(async () => {
    abortRef.current?.abort();
    try {
      await fetch("/api/chat/conversation", { method: "DELETE" });
    } catch {
      // Clearing locally is still correct if the request fails.
    }
    setMessages([]);
    setError(null);
    setNotice("cleared");
  }, []);

  const dismissError = useCallback(() => setError(null), []);

  return { messages, busy, error, notice, send, stop, retry, clear, dismissError };
}
