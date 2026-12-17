import type { ChatModelGateway } from "@/lib/application/ports";

/**
 * Provider-management domain types.
 *
 * `ProviderDefinition` is static, public metadata. Connections, credentials and
 * model configurations are owner-scoped runtime state. A secret is never part
 * of any type that crosses the server boundary: the encrypted value lives in a
 * separate credential vault and the browser only ever receives a masked hint.
 */

export type ProviderCategory = "cloud" | "oauth" | "local" | "custom";

/**
 * Integration status in this repository, not a claim that a live account has
 * been exercised. `available` means the OpenAI-compatible adapter path is
 * implemented; execution still depends on the Phase 5A activation gates.
 */
export type ImplementationStatus = "available" | "experimental" | "planned" | "unavailable";

export type AuthMethod = "api-key" | "oauth" | "none";

export type ProviderProtocol = "openai-compatible" | "native" | "none";

export type CostClass = "free" | "paid" | "unknown";

export type ConnectionStatus =
  | "unverified"
  | "mock-verified"
  | "invalid"
  | "rate-limited"
  | "unavailable"
  | "disconnected";

/**
 * Coarse lifecycle shown in the UI. `live-verified` is reserved for a future
 * approved live check; this build can only reach `configured`,
 * `mock-verified`, `connection-error` and `disconnected`.
 */
export type ConnectionLifecycle =
  | "configured"
  | "mock-verified"
  | "live-verified"
  | "connection-error"
  | "disconnected";

export type ProviderFieldKey =
  | "apiKey"
  | "accountId"
  | "projectId"
  | "region"
  | "baseUrl"
  | "deploymentName"
  | "organizationId"
  | "workspaceId"
  | "apiVersion";

export interface ProviderField {
  key: ProviderFieldKey;
  type: "text" | "secret" | "url";
  required: boolean;
  placeholder?: string;
  maxLength: number;
}

export type ProviderSummaryKey =
  | "openaiCompatibleCloud"
  | "nativeCloud"
  | "oauthPlanned"
  | "localInference"
  | "customEndpoint"
  | "mockProvider";

export interface ProviderDefinition {
  id: string;
  name: string;
  summaryKey: ProviderSummaryKey;
  category: ProviderCategory;
  website: string | null;
  docsUrl: string | null;
  credentialsUrl: string | null;
  authMethods: readonly AuthMethod[];
  fields: readonly ProviderField[];
  protocol: ProviderProtocol;
  defaultBaseUrl: string | null;
  supportsModelDiscovery: boolean;
  supportsStreaming: boolean;
  supportsUsage: boolean;
  pricing: "published" | "partial" | "unknown";
  status: ImplementationStatus;
  /** ISO date of the last official-documentation check, or null when unverified. */
  verificationDate: string | null;
  limitations: readonly string[];
  /** True only for the deterministic in-repo mock. It never contacts a provider. */
  mockOnly: boolean;
  /** True when the user must supply the endpoint. */
  customEndpoint: boolean;
  /** Hard cap on stored models for one connection. */
  modelLimit: number;
}

export interface ProviderCredentialSummary {
  id: string;
  label: string;
  /** Masked hint such as `••••abcd`. Never the secret. */
  maskedHint: string;
  createdAt: number;
}

/**
 * Encrypted credential at rest. `ciphertext`, `iv` and `tag` are base64.
 * `keyVersion` allows a future key rotation without re-reading plaintext.
 */
export interface StoredCredential {
  id: string;
  ownerHash: string;
  connectionId: string;
  label: string;
  maskedHint: string;
  ciphertext: string;
  iv: string;
  tag: string;
  keyVersion: number;
  createdAt: number;
}

export interface ModelDescriptor {
  /** Server-issued opaque id. This is the only id accepted from the browser. */
  id: string;
  connectionId: string;
  providerId: string;
  /** Exact upstream identifier. It may contain slashes; it is never a chat input. */
  upstreamId: string;
  displayName: string;
  /** Human-readable reference such as `groq/llama-3.3-70b`. */
  reference: string;
  costClass: CostClass;
  source: "discovered" | "manual";
  /** True only after a live compatibility check. */
  verified: boolean;
  /** True after the deterministic mock check. Never a live claim. */
  mockVerified: boolean;
  contextWindow?: number;
  maxOutputTokens?: number;
}

export interface StoredProviderConnection {
  id: string;
  ownerHash: string;
  providerId: string;
  label: string;
  fields: Record<string, string>;
  credentials: ProviderCredentialSummary[];
  activeCredentialId?: string;
  models: ModelDescriptor[];
  status: ConnectionStatus;
  verifiedAt?: number;
  lastErrorCode?: string;
  createdAt: number;
  updatedAt: number;
}

export interface ProviderConnectionView {
  id: string;
  providerId: string;
  providerName: string;
  providerStatus: ImplementationStatus;
  mockOnly: boolean;
  label: string;
  fields: Record<string, string>;
  credentials: ProviderCredentialSummary[];
  activeCredentialId?: string;
  models: ModelDescriptor[];
  status: ConnectionStatus;
  lifecycle: ConnectionLifecycle;
  verifiedAt?: number;
  lastErrorCode?: string;
  createdAt: number;
  updatedAt: number;
}

export interface ModelConfiguration {
  ownerHash: string;
  defaultModelId?: string;
  fallbackModelIds: string[];
  fallbackEnabled: boolean;
  temperature: number;
  maxOutputTokens: number;
  updatedAt: number;
}

export interface ModelConfigurationView {
  defaultModelId?: string;
  fallbackModelIds: string[];
  fallbackEnabled: boolean;
  temperature: number;
  maxOutputTokens: number;
  updatedAt: number;
}

export interface ChatModelView {
  id: string;
  label: string;
  providerName: string;
  costClass: CostClass;
  source: "discovered" | "manual";
  verified: boolean;
  mockVerified: boolean;
}

export interface ProviderDiagnostics {
  /** `env` when TALIB_CREDENTIAL_KEY supplied a key; `ephemeral` otherwise. */
  credentialEncryption: "env" | "ephemeral";
  storage: "memory";
  /** Live provider inference is always disabled in Phase 5B. */
  liveInference: "disabled";
  /** Connection tests and discovery are deterministic in-repo mocks. */
  verification: "mock";
}

export interface ProviderCatalogueResponse {
  providers: ProviderDefinition[];
  connections: ProviderConnectionView[];
  config: ModelConfigurationView;
  chatModels: ChatModelView[];
  diagnostics: ProviderDiagnostics;
  catalogueVersion: string;
}

/** Server-side resolution used by the chat turn. Never serialized to the client. */
export interface AuthorizedModel {
  id: string;
  label: string;
  lane: "free" | "paid";
  costClass: CostClass;
  providerId?: string;
  providerName?: string;
  mock: boolean;
  gateway: ChatModelGateway;
  temperature: number;
  maxOutputTokens: number;
  maxAssumedInputTokens: number;
  maxAssumedOutputTokens: number;
  /** Ordered, already-validated fallbacks. Empty unless explicitly enabled. */
  fallbacks: AuthorizedModel[];
}

export interface AuthorizedModelResolver {
  resolve(ownerHash: string, modelId: string): AuthorizedModel | undefined;
  list(ownerHash: string): ModelDescriptor[];
}

export interface ProviderAdapter {
  testConnection(input: {
    definition: ProviderDefinition;
    fields: Record<string, string>;
    credentialSecret: string;
  }): Promise<{ ok: true; accountLabel: string } | { ok: false; code: string }>;
  discoverModels(input: {
    definition: ProviderDefinition;
    fields: Record<string, string>;
    credentialSecret: string;
  }): Promise<NormalizedModel[]>;
}

export interface NormalizedModel {
  upstreamId: string;
  displayName: string;
  costClass: CostClass;
  contextWindow?: number;
  maxOutputTokens?: number;
}

export interface CreateConnectionInput {
  providerId: string;
  label: string;
  fields: Record<string, string>;
  credential: { label: string; secret: string };
}

export interface UpdateConnectionInput {
  label?: string;
  fields?: Record<string, string>;
}

export interface AddCredentialInput {
  label: string;
  secret: string;
  /** Replace the currently active credential after the new one is stored. */
  replaceActive?: boolean;
}

export interface ManualModelInput {
  reference: string;
  displayName: string;
  costClass: CostClass;
  contextWindow?: number;
  maxOutputTokens?: number;
}

export interface ModelConfigurationInput {
  defaultModelId?: string | null;
  fallbackModelIds?: string[];
  fallbackEnabled?: boolean;
  temperature?: number;
  maxOutputTokens?: number;
}
