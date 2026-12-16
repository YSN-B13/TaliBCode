import type { ErrorCode } from "@/lib/domain/errors";
import type { ProviderCatalogueResponse } from "@/lib/providers/types";

export class ProviderApiError extends Error {
  readonly code: string;
  readonly retryAfterSeconds?: number;

  constructor(code: string, retryAfterSeconds?: number) {
    super(code);
    this.name = "ProviderApiError";
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface ProviderMutationResponse {
  catalogue: ProviderCatalogueResponse;
  connection?: ProviderCatalogueResponse["connections"][number];
  config?: ProviderCatalogueResponse["config"];
}

export async function providerFetch<T>(
  url: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    cache: "no-store",
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers ?? {}),
    },
  });
  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }
  if (!response.ok) {
    const envelope = payload as
      | { error?: { code?: string; retryAfterSeconds?: number } }
      | null;
    throw new ProviderApiError(
      envelope?.error?.code ?? "INTERNAL_ERROR",
      envelope?.error?.retryAfterSeconds,
    );
  }
  return payload as T;
}

export async function getProviderCatalogue(): Promise<ProviderCatalogueResponse> {
  return providerFetch<ProviderCatalogueResponse>("/api/provider/catalogue");
}

export async function providerMutation(
  url: string,
  method: "POST" | "PATCH" | "DELETE",
  body?: unknown,
): Promise<ProviderMutationResponse> {
  return providerFetch<ProviderMutationResponse>(url, {
    method,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

export function isProviderApiError(error: unknown): error is ProviderApiError {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { name?: unknown }).name === "ProviderApiError" &&
    typeof (error as { code?: unknown }).code === "string"
  );
}

export function errorCodeOf(error: unknown): string {
  if (isProviderApiError(error)) return error.code;
  return "INTERNAL_ERROR";
}

export type { ErrorCode };
