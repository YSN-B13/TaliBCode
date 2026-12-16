import type { ChatModelGateway, Clock } from "@/lib/application/ports";
import { AppError } from "@/lib/domain/errors";
import {
  credentialAad,
  maskSecret,
  type CipherFactory,
} from "./crypto";
import { validateEndpoint, type EndpointPolicy } from "./endpoint";
import { MAX_FALLBACKS, validateFallbackChain } from "./fallback";
import { createMockProviderAdapter, MockProviderChatGateway } from "./mock-adapters";
import { getProvider, isConfigurable, PROVIDERS, PROVIDER_CATALOGUE_VERSION } from "./registry";
import type {
  AddCredentialInput,
  AuthorizedModel,
  ChatModelView,
  CostClass,
  CreateConnectionInput,
  ManualModelInput,
  ModelConfiguration,
  ModelConfigurationInput,
  ModelConfigurationView,
  ModelDescriptor,
  ProviderAdapter,
  ProviderCatalogueResponse,
  ProviderConnectionView,
  ProviderDefinition,
  StoredCredential,
  StoredProviderConnection,
} from "./types";
import {
  toConnectionView,
  type ConnectionStore,
  type CredentialVault,
  type ModelConfigStore,
} from "./store";

export const PROVIDER_LIMITS = {
  maxConnectionsPerOwner: 20,
  maxCredentialsPerConnection: 10,
  maxLabelLength: 80,
  maxCredentialLabelLength: 60,
  minSecretLength: 8,
  maxSecretLength: 512,
  maxReferenceLength: 180,
  maxDisplayNameLength: 120,
  minOutputTokens: 64,
  maxOutputTokens: 8192,
  minTemperature: 0,
  maxTemperature: 2,
  defaultTemperature: 0.3,
  defaultMaxOutputTokens: 900,
  maxContextWindow: 10_000_000,
} as const;

const REFERENCE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:/@#-]*$/;
const REGION_PATTERN = /^[a-z0-9-]{2,32}$/;
const CLOUDFLARE_ACCOUNT_PATTERN = /^[a-f0-9]{32}$/;
const API_VERSION_PATTERN = /^[A-Za-z0-9._-]{1,20}$/;
const COST_CLASSES: readonly CostClass[] = ["free", "paid", "unknown"];

function nowPlus(clock: Clock): number {
  return clock.now();
}

function isCostClass(value: unknown): value is CostClass {
  return typeof value === "string" && (COST_CLASSES as readonly string[]).includes(value);
}

function publicDefinition(definition: ProviderDefinition): ProviderDefinition {
  return {
    ...definition,
    authMethods: [...definition.authMethods],
    fields: definition.fields.map((field) => ({ ...field })),
    limitations: [...definition.limitations],
  };
}

function defaultConfig(ownerHash: string): ModelConfiguration {
  return {
    ownerHash,
    fallbackModelIds: [],
    fallbackEnabled: false,
    temperature: PROVIDER_LIMITS.defaultTemperature,
    maxOutputTokens: PROVIDER_LIMITS.defaultMaxOutputTokens,
    updatedAt: 0,
  };
}

function configView(config: ModelConfiguration): ModelConfigurationView {
  return {
    ...(config.defaultModelId ? { defaultModelId: config.defaultModelId } : {}),
    fallbackModelIds: [...config.fallbackModelIds],
    fallbackEnabled: config.fallbackEnabled,
    temperature: config.temperature,
    maxOutputTokens: config.maxOutputTokens,
    updatedAt: config.updatedAt,
  };
}

export interface ProviderManagerOptions {
  clock: Clock;
  connections: ConnectionStore;
  credentials: CredentialVault;
  configs: ModelConfigStore;
  cipherFactory: CipherFactory;
  endpointPolicy: EndpointPolicy;
  /** In production, refuse credential writes when no env key is configured. */
  requireConfiguredKey?: boolean;
  randomId?: () => string;
  adapterFor?: (definition: ProviderDefinition) => ProviderAdapter;
  gatewayFor?: (input: {
    definition: ProviderDefinition;
    connection: StoredProviderConnection;
    model: ModelDescriptor;
    credentialSecret: string;
  }) => ChatModelGateway;
}

/**
 * Provider manager: owner-scoped connections, credentials, discovery, manual
 * models, configuration and chat-model resolution.
 *
 * Every method takes the owner hash and re-checks ownership. Secrets are
 * decrypted only inside this module and only for the active credential; they
 * never appear in a view, error message or log.
 */
export class ProviderManager {
  private readonly clock: Clock;
  private readonly connections: ConnectionStore;
  private readonly credentials: CredentialVault;
  private readonly configs: ModelConfigStore;
  private readonly cipherFactory: CipherFactory;
  private readonly endpointPolicy: EndpointPolicy;
  private readonly requireConfiguredKey: boolean;
  private readonly randomId: () => string;
  private readonly adapterFor: (definition: ProviderDefinition) => ProviderAdapter;
  private readonly gatewayFor: NonNullable<ProviderManagerOptions["gatewayFor"]>;

  constructor(options: ProviderManagerOptions) {
    this.clock = options.clock;
    this.connections = options.connections;
    this.credentials = options.credentials;
    this.configs = options.configs;
    this.cipherFactory = options.cipherFactory;
    this.endpointPolicy = options.endpointPolicy;
    this.requireConfiguredKey = options.requireConfiguredKey ?? false;
    this.randomId = options.randomId ?? (() => crypto.randomUUID().replace(/-/g, "").slice(0, 16));
    this.adapterFor = options.adapterFor ?? createMockProviderAdapter;
    this.gatewayFor =
      options.gatewayFor ??
      (({ definition, model }) => new MockProviderChatGateway({ definition, model }));
  }

  // ---- catalogue ---------------------------------------------------------

  catalogue(ownerHash: string | null): ProviderCatalogueResponse {
    const config = ownerHash ? this.getOrCreateConfig(ownerHash) : defaultConfig("");
    return {
      providers: PROVIDERS.map(publicDefinition),
      connections: ownerHash ? this.listConnections(ownerHash) : [],
      config: configView(config),
      chatModels: ownerHash ? this.listChatModels(ownerHash) : [],
      diagnostics: {
        credentialEncryption: this.cipherFactory.source,
        storage: "memory",
        liveInference: "disabled",
        verification: "mock",
      },
      catalogueVersion: PROVIDER_CATALOGUE_VERSION,
    };
  }

  listConnections(ownerHash: string): ProviderConnectionView[] {
    return this.connections.list(ownerHash).map(toConnectionView);
  }

  getConnection(ownerHash: string, connectionId: string): ProviderConnectionView {
    return toConnectionView(this.requireConnection(ownerHash, connectionId));
  }

  // ---- connections -------------------------------------------------------

  async createConnection(
    ownerHash: string,
    input: CreateConnectionInput,
  ): Promise<ProviderConnectionView> {
    const definition = this.requireDefinition(input.providerId);
    this.assertConfigurable(definition);
    this.assertEncryptionReady();

    if (this.connections.list(ownerHash).length >= PROVIDER_LIMITS.maxConnectionsPerOwner) {
      throw new AppError("LIMIT_EXCEEDED", { detail: "connection limit reached" });
    }

    const label = this.validateLabel(input.label, definition.name);
    const fields = await this.normalizeFields(definition, input.fields ?? {});
    const requiresSecret = this.requiresSecret(definition);
    const secret = typeof input.credential?.secret === "string" ? input.credential.secret : "";
    if (requiresSecret) {
      this.validateSecret(secret);
    } else if (secret.length > 0) {
      throw new AppError("INVALID_REQUEST", { detail: "this provider does not use an API key" });
    }

    const now = nowPlus(this.clock);
    const connectionId = `pc-${this.randomId()}`;
    const credentialId = `cred-${this.randomId()}`;
    const credentialLabel = this.validateCredentialLabel(
      input.credential?.label,
      requiresSecret ? "Primary" : "Local session",
    );
    const encrypted = this.cipherFactory.cipher.encrypt(
      secret,
      credentialAad(ownerHash, connectionId, credentialId),
    );
    const maskedHint = maskSecret(secret);
    const storedCredential: StoredCredential = {
      id: credentialId,
      ownerHash,
      connectionId,
      label: credentialLabel,
      maskedHint,
      ...encrypted,
      createdAt: now,
    };
    this.credentials.put(storedCredential);

    const connection: StoredProviderConnection = {
      id: connectionId,
      ownerHash,
      providerId: definition.id,
      label,
      fields,
      credentials: [{ id: credentialId, label: credentialLabel, maskedHint, createdAt: now }],
      activeCredentialId: credentialId,
      models: [],
      status: "unverified",
      createdAt: now,
      updatedAt: now,
    };
    this.connections.save(connection);
    return toConnectionView(connection);
  }

  async updateConnection(
    ownerHash: string,
    connectionId: string,
    input: { label?: string; fields?: Record<string, string> },
  ): Promise<ProviderConnectionView> {
    const connection = this.requireConnection(ownerHash, connectionId);
    const definition = this.requireDefinition(connection.providerId);
    this.assertConfigurable(definition);
    const now = nowPlus(this.clock);

    if (input.label !== undefined) {
      connection.label = this.validateLabel(input.label, definition.name);
    }
    if (input.fields !== undefined) {
      const nextFields = await this.normalizeFields(definition, input.fields);
      const changed = JSON.stringify(nextFields) !== JSON.stringify(connection.fields);
      connection.fields = nextFields;
      if (changed) {
        connection.status = "unverified";
        connection.verifiedAt = undefined;
        connection.lastErrorCode = undefined;
      }
    }
    connection.updatedAt = now;
    this.connections.save(connection);
    return toConnectionView(connection);
  }

  deleteConnection(ownerHash: string, connectionId: string): void {
    const connection = this.requireConnection(ownerHash, connectionId);
    const removedModelIds = new Set(connection.models.map((model) => model.id));
    this.credentials.deleteForConnection(ownerHash, connectionId);
    this.connections.delete(ownerHash, connectionId);
    this.pruneConfig(ownerHash, removedModelIds);
  }

  // ---- credentials -------------------------------------------------------

  addCredential(
    ownerHash: string,
    connectionId: string,
    input: AddCredentialInput,
  ): ProviderConnectionView {
    const connection = this.requireConnection(ownerHash, connectionId);
    const definition = this.requireDefinition(connection.providerId);
    if (!this.requiresSecret(definition)) {
      throw new AppError("PROVIDER_NOT_SUPPORTED", { detail: "provider has no API key" });
    }
    this.assertEncryptionReady();
    if (connection.credentials.length >= PROVIDER_LIMITS.maxCredentialsPerConnection) {
      throw new AppError("LIMIT_EXCEEDED", { detail: "credential limit reached" });
    }

    const secret = typeof input.secret === "string" ? input.secret : "";
    this.validateSecret(secret);
    const label = this.validateCredentialLabel(
      input.label,
      `Credential ${connection.credentials.length + 1}`,
    );
    const now = nowPlus(this.clock);
    const credentialId = `cred-${this.randomId()}`;
    const encrypted = this.cipherFactory.cipher.encrypt(
      secret,
      credentialAad(ownerHash, connectionId, credentialId),
    );
    const maskedHint = maskSecret(secret);
    this.credentials.put({
      id: credentialId,
      ownerHash,
      connectionId,
      label,
      maskedHint,
      ...encrypted,
      createdAt: now,
    });
    connection.credentials.push({ id: credentialId, label, maskedHint, createdAt: now });

    if (input.replaceActive && connection.activeCredentialId) {
      const previousId = connection.activeCredentialId;
      this.credentials.delete(ownerHash, previousId);
      connection.credentials = connection.credentials.filter((item) => item.id !== previousId);
    }
    if (!connection.activeCredentialId || input.replaceActive) {
      connection.activeCredentialId = credentialId;
    }
    connection.status = "unverified";
    connection.verifiedAt = undefined;
    connection.lastErrorCode = undefined;
    connection.updatedAt = now;
    this.connections.save(connection);
    return toConnectionView(connection);
  }

  selectCredential(
    ownerHash: string,
    connectionId: string,
    credentialId: string,
  ): ProviderConnectionView {
    const connection = this.requireConnection(ownerHash, connectionId);
    if (!connection.credentials.some((credential) => credential.id === credentialId)) {
      throw new AppError("CREDENTIAL_NOT_FOUND");
    }
    if (connection.activeCredentialId !== credentialId) {
      connection.activeCredentialId = credentialId;
      connection.status = "unverified";
      connection.verifiedAt = undefined;
      connection.lastErrorCode = undefined;
      connection.updatedAt = nowPlus(this.clock);
      this.connections.save(connection);
    }
    return toConnectionView(connection);
  }

  deleteCredential(
    ownerHash: string,
    connectionId: string,
    credentialId: string,
  ): ProviderConnectionView {
    const connection = this.requireConnection(ownerHash, connectionId);
    if (!connection.credentials.some((credential) => credential.id === credentialId)) {
      throw new AppError("CREDENTIAL_NOT_FOUND");
    }
    this.credentials.delete(ownerHash, credentialId);
    connection.credentials = connection.credentials.filter((item) => item.id !== credentialId);
    if (connection.activeCredentialId === credentialId) {
      connection.activeCredentialId = connection.credentials[0]?.id;
    }
    connection.status = connection.credentials.length === 0 ? "disconnected" : "unverified";
    connection.verifiedAt = undefined;
    connection.lastErrorCode = undefined;
    connection.updatedAt = nowPlus(this.clock);
    this.connections.save(connection);
    return toConnectionView(connection);
  }

  // ---- verification and discovery ---------------------------------------

  async testConnection(ownerHash: string, connectionId: string): Promise<ProviderConnectionView> {
    const connection = this.requireConnection(ownerHash, connectionId);
    const definition = this.requireDefinition(connection.providerId);
    this.assertConfigurable(definition);
    const secret = this.activeSecret(connection);
    const adapter = this.adapterFor(definition);
    const result = await adapter.testConnection({
      definition,
      fields: { ...connection.fields },
      credentialSecret: secret,
    });

    const now = nowPlus(this.clock);
    if (result.ok) {
      connection.status = "mock-verified";
      connection.verifiedAt = now;
      connection.lastErrorCode = undefined;
    } else {
      connection.status =
        result.code === "CREDENTIAL_INVALID"
          ? "invalid"
          : result.code === "RATE_LIMITED"
            ? "rate-limited"
            : result.code === "INVALID_REQUEST"
              ? "invalid"
              : "unavailable";
      connection.lastErrorCode = result.code;
      connection.verifiedAt = undefined;
    }
    connection.updatedAt = now;
    this.connections.save(connection);
    return toConnectionView(connection);
  }

  async discoverModels(ownerHash: string, connectionId: string): Promise<ProviderConnectionView> {
    const connection = this.requireConnection(ownerHash, connectionId);
    const definition = this.requireDefinition(connection.providerId);
    this.assertConfigurable(definition);
    if (!definition.supportsModelDiscovery) {
      throw new AppError("PROVIDER_NOT_SUPPORTED", { detail: "discovery is not implemented" });
    }
    const secret = this.activeSecret(connection);
    const adapter = this.adapterFor(definition);
    const discovered = await adapter.discoverModels({
      definition,
      fields: { ...connection.fields },
      credentialSecret: secret,
    });

    const now = nowPlus(this.clock);
    const existing = new Set(connection.models.map((model) => model.upstreamId));
    for (const candidate of discovered) {
      if (connection.models.length >= definition.modelLimit) break;
      if (!this.isValidReference(candidate.upstreamId)) continue;
      if (existing.has(candidate.upstreamId)) continue;
      existing.add(candidate.upstreamId);
      connection.models.push(
        this.buildModel(connection, definition, {
          upstreamId: candidate.upstreamId,
          displayName: candidate.displayName || candidate.upstreamId,
          costClass: candidate.costClass,
          source: "discovered",
          mockVerified: true,
          ...(candidate.contextWindow !== undefined
            ? { contextWindow: candidate.contextWindow }
            : {}),
          ...(candidate.maxOutputTokens !== undefined
            ? { maxOutputTokens: candidate.maxOutputTokens }
            : {}),
        }),
      );
    }
    connection.updatedAt = now;
    this.connections.save(connection);
    return toConnectionView(connection);
  }

  addManualModel(
    ownerHash: string,
    connectionId: string,
    input: ManualModelInput,
  ): ProviderConnectionView {
    const connection = this.requireConnection(ownerHash, connectionId);
    const definition = this.requireDefinition(connection.providerId);
    this.assertConfigurable(definition);
    this.assertModelCapacity(connection, definition);

    const reference = this.validateReference(input.reference);
    if (
      connection.models.some(
        (model) => model.upstreamId === reference || model.reference === reference,
      )
    ) {
      throw new AppError("MODEL_DUPLICATE");
    }
    if (!isCostClass(input.costClass)) {
      throw new AppError("INVALID_REQUEST", { detail: "invalid cost class" });
    }
    const displayName = this.validateDisplayName(input.displayName, reference);
    const contextWindow = this.validateOptionalPositiveInt(
      input.contextWindow,
      "contextWindow",
      PROVIDER_LIMITS.maxContextWindow,
    );
    const maxOutputTokens = this.validateOptionalPositiveInt(
      input.maxOutputTokens,
      "maxOutputTokens",
      PROVIDER_LIMITS.maxOutputTokens,
    );

    const model = this.buildModel(connection, definition, {
      upstreamId: reference,
      displayName,
      costClass: input.costClass,
      source: "manual",
      mockVerified: false,
      ...(contextWindow !== undefined ? { contextWindow } : {}),
      ...(maxOutputTokens !== undefined ? { maxOutputTokens } : {}),
    });
    connection.models.push(model);
    connection.updatedAt = nowPlus(this.clock);
    this.connections.save(connection);
    return toConnectionView(connection);
  }

  removeModel(ownerHash: string, connectionId: string, modelId: string): ProviderConnectionView {
    const connection = this.requireConnection(ownerHash, connectionId);
    const index = connection.models.findIndex((model) => model.id === modelId);
    if (index < 0) throw new AppError("MODEL_NOT_FOUND");
    connection.models.splice(index, 1);
    connection.updatedAt = nowPlus(this.clock);
    this.connections.save(connection);
    this.pruneConfig(ownerHash, new Set([modelId]));
    return toConnectionView(connection);
  }

  // ---- configuration -----------------------------------------------------

  getConfiguration(ownerHash: string): ModelConfigurationView {
    return configView(this.getOrCreateConfig(ownerHash));
  }

  updateConfiguration(
    ownerHash: string,
    input: ModelConfigurationInput,
  ): ModelConfigurationView {
    const current = this.getOrCreateConfig(ownerHash);
    // Only models from verified connections with a known cost class can be
    // selected for chat or fallbacks.
    const models = this.listAvailableModels(ownerHash);
    const modelById = new Map(models.map((model) => [model.id, model]));

    const next: ModelConfiguration = {
      ...current,
      fallbackModelIds: [...current.fallbackModelIds],
      updatedAt: nowPlus(this.clock),
    };

    if (input.defaultModelId !== undefined) {
      if (input.defaultModelId === null || input.defaultModelId === "") {
        next.defaultModelId = undefined;
      } else {
        if (typeof input.defaultModelId !== "string") {
          throw new AppError("INVALID_REQUEST", { detail: "defaultModelId must be a string" });
        }
        if (!modelById.has(input.defaultModelId)) {
          throw new AppError("MODEL_NOT_FOUND");
        }
        next.defaultModelId = input.defaultModelId;
      }
    }

    if (input.fallbackEnabled !== undefined) {
      if (typeof input.fallbackEnabled !== "boolean") {
        throw new AppError("INVALID_REQUEST", { detail: "fallbackEnabled must be boolean" });
      }
      next.fallbackEnabled = input.fallbackEnabled;
    }

    if (input.fallbackModelIds !== undefined) {
      if (!Array.isArray(input.fallbackModelIds)) {
        throw new AppError("INVALID_REQUEST", { detail: "fallbackModelIds must be an array" });
      }
      if (input.fallbackModelIds.length > MAX_FALLBACKS) {
        throw new AppError("FALLBACK_INVALID", { detail: "too many fallbacks" });
      }
      for (const id of input.fallbackModelIds) {
        if (typeof id !== "string" || !modelById.has(id)) {
          throw new AppError("FALLBACK_INVALID", { detail: "fallback model is not configured" });
        }
      }
      next.fallbackModelIds = [...input.fallbackModelIds];
    }

    if (input.temperature !== undefined) {
      if (
        typeof input.temperature !== "number" ||
        !Number.isFinite(input.temperature) ||
        input.temperature < PROVIDER_LIMITS.minTemperature ||
        input.temperature > PROVIDER_LIMITS.maxTemperature
      ) {
        throw new AppError("INVALID_REQUEST", { detail: "temperature is out of range" });
      }
      next.temperature = input.temperature;
    }

    if (input.maxOutputTokens !== undefined) {
      if (
        typeof input.maxOutputTokens !== "number" ||
        !Number.isInteger(input.maxOutputTokens) ||
        input.maxOutputTokens < PROVIDER_LIMITS.minOutputTokens ||
        input.maxOutputTokens > PROVIDER_LIMITS.maxOutputTokens
      ) {
        throw new AppError("INVALID_REQUEST", { detail: "maxOutputTokens is out of range" });
      }
      next.maxOutputTokens = input.maxOutputTokens;
    }

    if (next.fallbackEnabled && next.fallbackModelIds.length > 0) {
      if (!next.defaultModelId) {
        throw new AppError("FALLBACK_INVALID", { detail: "fallbacks require a default model" });
      }
      const primary = modelById.get(next.defaultModelId);
      if (!primary) throw new AppError("MODEL_NOT_FOUND");
      const fallbacks = next.fallbackModelIds
        .map((id) => modelById.get(id))
        .filter((model): model is ModelDescriptor => model !== undefined);
      const validation = validateFallbackChain({
        enabled: true,
        primary: { id: primary.id, costClass: primary.costClass },
        fallbacks: fallbacks.map((model) => ({ id: model.id, costClass: model.costClass })),
      });
      if (!validation.ok) {
        throw new AppError("FALLBACK_INVALID", { detail: validation.reason });
      }
    }

    this.configs.save(next);
    return configView(next);
  }

  // ---- chat resolution ---------------------------------------------------

  resolveAuthorizedModel(ownerHash: string, modelId: string): AuthorizedModel | undefined {
    const connection = this.connections
      .list(ownerHash)
      .find(
        (candidate) =>
          candidate.status === "mock-verified" &&
          candidate.models.some((model) => model.id === modelId),
      );
    if (!connection) return undefined;
    const model = connection.models.find((candidate) => candidate.id === modelId);
    if (!model) return undefined;
    if (model.costClass !== "free" && model.costClass !== "paid") return undefined;

    const definition = getProvider(connection.providerId);
    if (!definition || !isConfigurable(definition)) return undefined;

    const authorized = this.authorize(ownerHash, connection, definition, model);
    if (!authorized) return undefined;

    const config = this.getOrCreateConfig(ownerHash);
    if (!config.fallbackEnabled || config.fallbackModelIds.length === 0) {
      return authorized;
    }

    const fallbackModels = config.fallbackModelIds
      .map((id) => this.findAuthorizedModel(ownerHash, id))
      .filter(
        (candidate): candidate is { connection: StoredProviderConnection; definition: ProviderDefinition; model: ModelDescriptor } =>
          candidate !== undefined,
      );

    const validation = validateFallbackChain({
      enabled: true,
      primary: { id: model.id, costClass: model.costClass },
      fallbacks: fallbackModels.map((candidate) => ({
        id: candidate.model.id,
        costClass: candidate.model.costClass,
      })),
    });
    if (!validation.ok) return authorized;

    const fallbacks = fallbackModels
      .map((candidate) => this.authorize(ownerHash, candidate.connection, candidate.definition, candidate.model))
      .filter((candidate): candidate is AuthorizedModel => candidate !== undefined && candidate.id !== model.id);
    return { ...authorized, fallbacks };
  }

  listAvailableModels(ownerHash: string): ModelDescriptor[] {
    return this.connections
      .list(ownerHash)
      .filter((connection) => connection.status === "mock-verified")
      .flatMap((connection) => connection.models)
      .filter((model) => model.costClass === "free" || model.costClass === "paid")
      .map((model) => ({ ...model }));
  }

  listChatModels(ownerHash: string): ChatModelView[] {
    const result: ChatModelView[] = [];
    for (const connection of this.connections.list(ownerHash)) {
      if (connection.status !== "mock-verified") continue;
      const definition = getProvider(connection.providerId);
      if (!definition || !isConfigurable(definition)) continue;
      for (const model of connection.models) {
        if (model.costClass !== "free" && model.costClass !== "paid") continue;
        result.push({
          id: model.id,
          label: `${definition.name} · ${model.displayName}`,
          providerName: definition.name,
          costClass: model.costClass,
          source: model.source,
          verified: model.verified,
          mockVerified: model.mockVerified,
        });
      }
    }
    return result;
  }

  // ---- internals ---------------------------------------------------------

  private authorize(
    ownerHash: string,
    connection: StoredProviderConnection,
    definition: ProviderDefinition,
    model: ModelDescriptor,
  ): AuthorizedModel | undefined {
    if (model.costClass !== "free" && model.costClass !== "paid") return undefined;
    const secret = this.activeSecret(connection);
    const gateway = this.gatewayFor({
      definition,
      connection,
      model,
      credentialSecret: secret,
    });
    const config = this.getOrCreateConfig(ownerHash);
    const modelCap = model.maxOutputTokens ?? PROVIDER_LIMITS.maxOutputTokens;
    const maxOutputTokens = Math.min(
      PROVIDER_LIMITS.maxOutputTokens,
      Math.max(PROVIDER_LIMITS.minOutputTokens, Math.min(config.maxOutputTokens, modelCap)),
    );
    return {
      id: model.id,
      label: `${definition.name} · ${model.displayName}`,
      lane: model.costClass,
      costClass: model.costClass,
      providerId: definition.id,
      providerName: definition.name,
      mock: gateway.mock === true,
      gateway,
      temperature: config.temperature,
      maxOutputTokens,
      maxAssumedInputTokens: 6000,
      maxAssumedOutputTokens: maxOutputTokens,
      fallbacks: [],
    };
  }

  private findAuthorizedModel(
    ownerHash: string,
    modelId: string,
  ):
    | { connection: StoredProviderConnection; definition: ProviderDefinition; model: ModelDescriptor }
    | undefined {
    for (const connection of this.connections.list(ownerHash)) {
      if (connection.status !== "mock-verified") continue;
      const model = connection.models.find((candidate) => candidate.id === modelId);
      if (!model) continue;
      if (model.costClass !== "free" && model.costClass !== "paid") continue;
      const definition = getProvider(connection.providerId);
      if (!definition || !isConfigurable(definition)) continue;
      return { connection, definition, model };
    }
    return undefined;
  }

  private requireConnection(ownerHash: string, connectionId: string): StoredProviderConnection {
    const connection = this.connections.get(ownerHash, connectionId);
    if (!connection) throw new AppError("CONNECTION_NOT_FOUND");
    return connection;
  }

  private requireDefinition(providerId: string): ProviderDefinition {
    const definition = getProvider(providerId);
    if (!definition) throw new AppError("PROVIDER_NOT_FOUND");
    return definition;
  }

  private assertConfigurable(definition: ProviderDefinition): void {
    if (!isConfigurable(definition)) {
      throw new AppError("PROVIDER_CONFIG_LOCKED", { detail: `provider ${definition.id} is not configurable` });
    }
  }

  private requiresSecret(definition: ProviderDefinition): boolean {
    return definition.authMethods.includes("api-key");
  }

  private assertEncryptionReady(): void {
    if (this.requireConfiguredKey && this.cipherFactory.source !== "env") {
      throw new AppError("ENCRYPTION_UNAVAILABLE", {
        detail: "TALIB_CREDENTIAL_KEY is required to store credentials in production",
      });
    }
  }

  private activeSecret(connection: StoredProviderConnection): string {
    if (!connection.activeCredentialId) {
      throw new AppError("CREDENTIAL_NOT_FOUND", { detail: "no active credential" });
    }
    const credential = this.credentials.get(connection.ownerHash, connection.activeCredentialId);
    if (!credential || credential.connectionId !== connection.id) {
      throw new AppError("CREDENTIAL_NOT_FOUND", { detail: "active credential is missing" });
    }
    return this.cipherFactory.cipher.decrypt(
      {
        ciphertext: credential.ciphertext,
        iv: credential.iv,
        tag: credential.tag,
        keyVersion: credential.keyVersion,
      },
      credentialAad(connection.ownerHash, connection.id, credential.id),
    );
  }

  private validateLabel(value: string, fallback: string): string {
    const label = (typeof value === "string" ? value.trim() : "") || fallback;
    if (label.length < 1 || label.length > PROVIDER_LIMITS.maxLabelLength) {
      throw new AppError("INVALID_REQUEST", { detail: "connection label length is invalid" });
    }
    return label;
  }

  private validateCredentialLabel(value: string | undefined, fallback: string): string {
    const label = (typeof value === "string" ? value.trim() : "") || fallback;
    if (label.length < 1 || label.length > PROVIDER_LIMITS.maxCredentialLabelLength) {
      throw new AppError("INVALID_REQUEST", { detail: "credential label length is invalid" });
    }
    return label;
  }

  private validateSecret(secret: string): void {
    const value = secret.trim();
    if (
      value.length < PROVIDER_LIMITS.minSecretLength ||
      value.length > PROVIDER_LIMITS.maxSecretLength
    ) {
      throw new AppError("CREDENTIAL_INVALID", { detail: "credential length is invalid" });
    }
  }

  private validateReference(value: string): string {
    const reference = typeof value === "string" ? value.trim() : "";
    if (
      reference.length < 1 ||
      reference.length > PROVIDER_LIMITS.maxReferenceLength ||
      !REFERENCE_PATTERN.test(reference) ||
      reference.includes("..")
    ) {
      throw new AppError("INVALID_REQUEST", { detail: "model reference is invalid" });
    }
    return reference;
  }

  private isValidReference(value: string): boolean {
    return (
      typeof value === "string" &&
      value.length >= 1 &&
      value.length <= PROVIDER_LIMITS.maxReferenceLength &&
      REFERENCE_PATTERN.test(value) &&
      !value.includes("..")
    );
  }

  private validateDisplayName(value: string | undefined, fallback: string): string {
    const name = (typeof value === "string" ? value.trim() : "") || fallback;
    if (name.length < 1 || name.length > PROVIDER_LIMITS.maxDisplayNameLength) {
      throw new AppError("INVALID_REQUEST", { detail: "model display name length is invalid" });
    }
    return name;
  }

  private validateOptionalPositiveInt(
    value: number | undefined,
    field: string,
    max: number,
  ): number | undefined {
    if (value === undefined) return undefined;
    if (typeof value !== "number" || !Number.isInteger(value) || value <= 0 || value > max) {
      throw new AppError("INVALID_REQUEST", { detail: `${field} is out of range` });
    }
    return value;
  }

  private assertModelCapacity(
    connection: StoredProviderConnection,
    definition: ProviderDefinition,
  ): void {
    if (connection.models.length >= definition.modelLimit) {
      throw new AppError("LIMIT_EXCEEDED", { detail: "model limit reached" });
    }
  }

  private buildModel(
    connection: StoredProviderConnection,
    definition: ProviderDefinition,
    input: {
      upstreamId: string;
      displayName: string;
      costClass: CostClass;
      source: "discovered" | "manual";
      mockVerified: boolean;
      contextWindow?: number;
      maxOutputTokens?: number;
    },
  ): ModelDescriptor {
    const id = `pm-${this.randomId()}`;
    return {
      id,
      connectionId: connection.id,
      providerId: definition.id,
      upstreamId: input.upstreamId,
      displayName: input.displayName,
      reference: `${definition.id}/${input.upstreamId}`,
      costClass: input.costClass,
      source: input.source,
      verified: false,
      mockVerified: input.mockVerified,
      ...(input.contextWindow !== undefined ? { contextWindow: input.contextWindow } : {}),
      ...(input.maxOutputTokens !== undefined ? { maxOutputTokens: input.maxOutputTokens } : {}),
    };
  }

  private async normalizeFields(
    definition: ProviderDefinition,
    raw: Record<string, string>,
  ): Promise<Record<string, string>> {
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
      throw new AppError("INVALID_REQUEST", { detail: "fields must be an object" });
    }
    const allowed = new Map(definition.fields.map((field) => [field.key, field]));
    const result: Record<string, string> = {};

    for (const [key, value] of Object.entries(raw)) {
      if (key === "apiKey") {
        throw new AppError("INVALID_REQUEST", { detail: "apiKey must be sent as a credential" });
      }
      const field = allowed.get(key as ProviderDefinition["fields"][number]["key"]);
      if (!field) {
        throw new AppError("INVALID_REQUEST", { detail: "unknown provider field" });
      }
      if (typeof value !== "string") {
        throw new AppError("INVALID_REQUEST", { detail: "provider field must be a string" });
      }
      const trimmed = value.trim();
      if (trimmed.length > field.maxLength) {
        throw new AppError("INVALID_REQUEST", { detail: "provider field is too long" });
      }
      if (field.required && trimmed.length === 0) {
        throw new AppError("INVALID_REQUEST", { detail: `missing required field ${key}` });
      }
      if (trimmed.length > 0) result[key] = trimmed;
    }

    for (const field of definition.fields) {
      if (field.key === "apiKey") continue;
      if (field.required && !(field.key in result)) {
        if (field.key === "baseUrl") {
          if (definition.defaultBaseUrl) {
            result.baseUrl = definition.defaultBaseUrl;
          } else {
            throw new AppError("ENDPOINT_INVALID", { detail: "an endpoint is required" });
          }
        } else {
          throw new AppError("INVALID_REQUEST", { detail: `missing required field ${field.key}` });
        }
      }
    }

    if (result.accountId !== undefined && !CLOUDFLARE_ACCOUNT_PATTERN.test(result.accountId)) {
      throw new AppError("INVALID_REQUEST", { detail: "accountId is invalid" });
    }
    if (result.region !== undefined && !REGION_PATTERN.test(result.region)) {
      throw new AppError("INVALID_REQUEST", { detail: "region is invalid" });
    }
    if (result.apiVersion !== undefined && !API_VERSION_PATTERN.test(result.apiVersion)) {
      throw new AppError("INVALID_REQUEST", { detail: "apiVersion is invalid" });
    }
    if (result.deploymentName !== undefined && !this.isValidReference(result.deploymentName)) {
      throw new AppError("INVALID_REQUEST", { detail: "deploymentName is invalid" });
    }

    if (definition.customEndpoint || result.baseUrl !== undefined) {
      const rawUrl = result.baseUrl ?? definition.defaultBaseUrl ?? "";
      if (rawUrl.length === 0) {
        throw new AppError("ENDPOINT_INVALID", { detail: "an endpoint is required" });
      }
      const validated = await validateEndpoint(rawUrl, this.endpointPolicy);
      result.baseUrl = validated.url;
    }

    return result;
  }

  private getOrCreateConfig(ownerHash: string): ModelConfiguration {
    return this.configs.get(ownerHash) ?? defaultConfig(ownerHash);
  }

  private pruneConfig(ownerHash: string, removedModelIds: Set<string>): void {
    const existing = this.configs.get(ownerHash);
    if (!existing) return;
    let changed = false;
    let defaultModelId = existing.defaultModelId;
    if (defaultModelId && removedModelIds.has(defaultModelId)) {
      defaultModelId = undefined;
      changed = true;
    }
    const fallbackModelIds = existing.fallbackModelIds.filter((id) => !removedModelIds.has(id));
    if (fallbackModelIds.length !== existing.fallbackModelIds.length) changed = true;
    if (!changed) return;
    const next: ModelConfiguration = {
      ...existing,
      fallbackModelIds,
      updatedAt: nowPlus(this.clock),
    };
    if (defaultModelId) {
      next.defaultModelId = defaultModelId;
    } else {
      delete next.defaultModelId;
    }
    this.configs.save(next);
  }
}
