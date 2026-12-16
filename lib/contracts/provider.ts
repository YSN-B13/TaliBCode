import type {
  CostClass,
  ModelConfigurationView,
  ProviderConnectionView,
  ProviderCatalogueResponse,
} from "@/lib/providers/types";

/**
 * Wire contracts for the provider-management API.
 *
 * The browser sends opaque connection, credential and model ids. It never sends
 * an upstream model string, a provider URL for a fixed provider, or a raw
 * credential in a response.
 */

export type ProviderAction =
  | { action: "test" }
  | { action: "discover" }
  | {
      action: "add-model";
      reference: string;
      displayName?: string;
      costClass: CostClass;
      contextWindow?: number;
      maxOutputTokens?: number;
    }
  | { action: "remove-model"; modelId: string }
  | {
      action: "add-credential";
      label?: string;
      secret: string;
      replaceActive?: boolean;
    }
  | { action: "select-credential"; credentialId: string }
  | { action: "delete-credential"; credentialId: string };

export interface CreateConnectionRequest {
  providerId: string;
  label?: string;
  fields?: Record<string, string>;
  credential?: { label?: string; secret?: string };
}

export interface UpdateConnectionRequest {
  label?: string;
  fields?: Record<string, string>;
}

export interface UpdateConfigurationRequest {
  defaultModelId?: string | null;
  fallbackModelIds?: string[];
  fallbackEnabled?: boolean;
  temperature?: number;
  maxOutputTokens?: number;
}

export interface ProviderApiResponse {
  catalogue: ProviderCatalogueResponse;
  connection?: ProviderConnectionView;
  config?: ModelConfigurationView;
}
