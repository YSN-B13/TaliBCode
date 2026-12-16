import type { ProviderAction, UpdateConfigurationRequest } from "@/lib/contracts/provider";
import { AppError } from "@/lib/domain/errors";
import type {
  AddCredentialInput,
  CostClass,
  CreateConnectionInput,
  ManualModelInput,
  ModelConfigurationInput,
  ProviderFieldKey,
  UpdateConnectionInput,
} from "@/lib/providers/types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function assertAllowedKeys(value: Record<string, unknown>, allowed: readonly string[]): void {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) {
      throw new AppError("INVALID_REQUEST", { detail: "unexpected field" });
    }
  }
}

function optionalString(value: unknown, field: string, max = 300): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") {
    throw new AppError("INVALID_REQUEST", { detail: `${field} must be a string` });
  }
  if (value.length > max) {
    throw new AppError("INVALID_REQUEST", { detail: `${field} is too long` });
  }
  return value;
}

function requiredString(value: unknown, field: string, max = 300): string {
  if (value === undefined || value === null) {
    throw new AppError("INVALID_REQUEST", { detail: `${field} is required` });
  }
  return optionalString(value, field, max) as string;
}

function parseFields(value: unknown): Record<string, string> {
  if (value === undefined || value === null) return {};
  if (!isRecord(value)) {
    throw new AppError("INVALID_REQUEST", { detail: "fields must be an object" });
  }
  const result: Record<string, string> = {};
  for (const [key, fieldValue] of Object.entries(value)) {
    if (typeof fieldValue !== "string") {
      throw new AppError("INVALID_REQUEST", { detail: "field values must be strings" });
    }
    if (fieldValue.length > 1024) {
      throw new AppError("INVALID_REQUEST", { detail: "field value is too long" });
    }
    result[key] = fieldValue;
  }
  return result;
}

export function parseCreateConnection(body: Record<string, unknown>): CreateConnectionInput {
  assertAllowedKeys(body, ["providerId", "label", "fields", "credential"]);
  const providerId = requiredString(body.providerId, "providerId", 80);
  const label = optionalString(body.label, "label", 200) ?? "";
  const fields = parseFields(body.fields);

  let credential: CreateConnectionInput["credential"] = { label: "Primary", secret: "" };
  if (body.credential !== undefined && body.credential !== null) {
    if (!isRecord(body.credential)) {
      throw new AppError("INVALID_REQUEST", { detail: "credential must be an object" });
    }
    assertAllowedKeys(body.credential, ["label", "secret"]);
    credential = {
      label: optionalString(body.credential.label, "credential.label", 120) ?? "Primary",
      secret: optionalString(body.credential.secret, "credential.secret", 1024) ?? "",
    };
  }
  return { providerId, label, fields, credential };
}

export function parseUpdateConnection(body: Record<string, unknown>): UpdateConnectionInput {
  assertAllowedKeys(body, ["label", "fields"]);
  const result: UpdateConnectionInput = {};
  if ("label" in body) {
    const label = optionalString(body.label, "label", 200);
    if (label === undefined) throw new AppError("INVALID_REQUEST", { detail: "label must be a string" });
    result.label = label;
  }
  if ("fields" in body) {
    result.fields = parseFields(body.fields);
  }
  return result;
}

function parseCostClass(value: unknown): CostClass {
  if (value === "free" || value === "paid" || value === "unknown") return value;
  throw new AppError("INVALID_REQUEST", { detail: "costClass must be free, paid or unknown" });
}

function optionalPositiveInt(value: unknown, field: string): number | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
    throw new AppError("INVALID_REQUEST", { detail: `${field} must be a positive integer` });
  }
  return value;
}

export function parseProviderAction(body: Record<string, unknown>): ProviderAction {
  const action = body.action;
  switch (action) {
    case "test":
      assertAllowedKeys(body, ["action"]);
      return { action };
    case "discover":
      assertAllowedKeys(body, ["action"]);
      return { action };
    case "add-model": {
      assertAllowedKeys(body, [
        "action",
        "reference",
        "displayName",
        "costClass",
        "contextWindow",
        "maxOutputTokens",
      ]);
      const model: ManualModelInput = {
        reference: requiredString(body.reference, "reference", 180),
        displayName: optionalString(body.displayName, "displayName", 120) ?? "",
        costClass: parseCostClass(body.costClass),
      };
      const contextWindow = optionalPositiveInt(body.contextWindow, "contextWindow");
      const maxOutputTokens = optionalPositiveInt(body.maxOutputTokens, "maxOutputTokens");
      return {
        action,
        reference: model.reference,
        displayName: model.displayName,
        costClass: model.costClass,
        ...(contextWindow !== undefined ? { contextWindow } : {}),
        ...(maxOutputTokens !== undefined ? { maxOutputTokens } : {}),
      };
    }
    case "remove-model":
      assertAllowedKeys(body, ["action", "modelId"]);
      return { action, modelId: requiredString(body.modelId, "modelId", 80) };
    case "add-credential": {
      assertAllowedKeys(body, ["action", "label", "secret", "replaceActive"]);
      const credential: AddCredentialInput = {
        label: optionalString(body.label, "label", 120) ?? "",
        secret: requiredString(body.secret, "secret", 1024),
      };
      if (body.replaceActive !== undefined) {
        if (typeof body.replaceActive !== "boolean") {
          throw new AppError("INVALID_REQUEST", { detail: "replaceActive must be a boolean" });
        }
        credential.replaceActive = body.replaceActive;
      }
      return { action, ...credential };
    }
    case "select-credential":
      assertAllowedKeys(body, ["action", "credentialId"]);
      return { action, credentialId: requiredString(body.credentialId, "credentialId", 80) };
    case "delete-credential":
      assertAllowedKeys(body, ["action", "credentialId"]);
      return { action, credentialId: requiredString(body.credentialId, "credentialId", 80) };
    default:
      throw new AppError("INVALID_REQUEST", { detail: "unknown provider action" });
  }
}

export function parseConfigurationUpdate(
  body: Record<string, unknown>,
): ModelConfigurationInput {
  assertAllowedKeys(body, [
    "defaultModelId",
    "fallbackModelIds",
    "fallbackEnabled",
    "temperature",
    "maxOutputTokens",
  ]);
  const result: ModelConfigurationInput = {};
  if ("defaultModelId" in body) {
    if (body.defaultModelId === null || body.defaultModelId === "") {
      result.defaultModelId = null;
    } else if (typeof body.defaultModelId === "string") {
      result.defaultModelId = body.defaultModelId;
    } else {
      throw new AppError("INVALID_REQUEST", { detail: "defaultModelId must be a string or null" });
    }
  }
  if ("fallbackEnabled" in body) {
    if (typeof body.fallbackEnabled !== "boolean") {
      throw new AppError("INVALID_REQUEST", { detail: "fallbackEnabled must be a boolean" });
    }
    result.fallbackEnabled = body.fallbackEnabled;
  }
  if ("fallbackModelIds" in body) {
    if (
      !Array.isArray(body.fallbackModelIds) ||
      !body.fallbackModelIds.every((id): id is string => typeof id === "string")
    ) {
      throw new AppError("INVALID_REQUEST", { detail: "fallbackModelIds must be a string array" });
    }
    result.fallbackModelIds = body.fallbackModelIds;
  }
  if ("temperature" in body) {
    if (typeof body.temperature !== "number" || !Number.isFinite(body.temperature)) {
      throw new AppError("INVALID_REQUEST", { detail: "temperature must be a number" });
    }
    result.temperature = body.temperature;
  }
  if ("maxOutputTokens" in body) {
    if (typeof body.maxOutputTokens !== "number" || !Number.isInteger(body.maxOutputTokens)) {
      throw new AppError("INVALID_REQUEST", { detail: "maxOutputTokens must be an integer" });
    }
    result.maxOutputTokens = body.maxOutputTokens;
  }
  return result;
}

/** Compile-time guard that the config request type stays in sync. */
export type _ConfigRequestCheck = UpdateConfigurationRequest;
export type _FieldKeyCheck = ProviderFieldKey;
