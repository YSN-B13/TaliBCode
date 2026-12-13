import { AppError } from "@/lib/domain/errors";
import { CONTEXT_LIMITS } from "@/lib/learning/version";
import { ASSISTANCE_MODES, LANGUAGES, isAssistanceMode, isLanguage } from "@/lib/learning/types";
import type { AssistanceMode, Language } from "@/lib/learning/types";

/**
 * Strict request validation. Unknown fields are rejected rather than ignored,
 * so a client cannot smuggle a system prompt, a model string, a price or an
 * identity into the request.
 */
export interface ChatRequestBody {
  requestId: string;
  message: string;
  mode: AssistanceMode;
  language: Language;
  modelId: string;
  exerciseId?: string;
}

const ALLOWED_FIELDS = new Set([
  "requestId",
  "message",
  "mode",
  "language",
  "modelId",
  "exerciseId",
]);

const REQUEST_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;
const MODEL_ID_PATTERN = /^[a-z0-9-]{3,64}$/;
const EXERCISE_ID_PATTERN = /^[a-z0-9-]{1,64}$/;

export function validateChatRequest(input: unknown): ChatRequestBody {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new AppError("INVALID_REQUEST", { detail: "body is not an object" });
  }

  const record = input as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (!ALLOWED_FIELDS.has(key)) {
      throw new AppError("INVALID_REQUEST", { detail: `unsupported field: ${key}` });
    }
  }

  const { requestId, message, mode, language, modelId, exerciseId } = record;

  if (typeof requestId !== "string" || !REQUEST_ID_PATTERN.test(requestId)) {
    throw new AppError("INVALID_REQUEST", { detail: "requestId" });
  }

  if (typeof message !== "string") {
    throw new AppError("INVALID_REQUEST", { detail: "message type" });
  }
  const trimmed = message.trim();
  const codePoints = Array.from(trimmed).length;
  if (codePoints === 0) {
    throw new AppError("INVALID_REQUEST", { detail: "message empty" });
  }
  if (codePoints > CONTEXT_LIMITS.maxMessageChars) {
    throw new AppError("PAYLOAD_TOO_LARGE", { detail: "message code points" });
  }
  if (new TextEncoder().encode(trimmed).length > CONTEXT_LIMITS.maxMessageBytes) {
    throw new AppError("PAYLOAD_TOO_LARGE", { detail: "message bytes" });
  }

  if (!isAssistanceMode(mode)) {
    throw new AppError("INVALID_REQUEST", {
      detail: `mode must be one of ${ASSISTANCE_MODES.join(", ")}`,
    });
  }

  if (!isLanguage(language)) {
    throw new AppError("INVALID_REQUEST", {
      detail: `language must be one of ${LANGUAGES.join(", ")}`,
    });
  }

  if (typeof modelId !== "string" || !MODEL_ID_PATTERN.test(modelId)) {
    throw new AppError("INVALID_REQUEST", { detail: "modelId" });
  }

  if (exerciseId !== undefined) {
    if (typeof exerciseId !== "string" || !EXERCISE_ID_PATTERN.test(exerciseId)) {
      throw new AppError("INVALID_REQUEST", { detail: "exerciseId" });
    }
  }

  return {
    requestId,
    message: trimmed,
    mode,
    language,
    modelId,
    ...(exerciseId !== undefined ? { exerciseId } : {}),
  };
}
