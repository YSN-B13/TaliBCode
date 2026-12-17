import type {
  ConnectionLifecycle,
  ModelConfiguration,
  ProviderConnectionView,
  StoredCredential,
  StoredProviderConnection,
} from "./types";
import { getProvider } from "./registry";

/**
 * Owner-scoped persistence ports for provider state.
 *
 * The Phase 5B implementation is an in-memory fake: it is intentionally
 * process-local and lost on restart. Durable credential storage remains
 * blocked on the founder decision about the storage mechanism and key
 * management, so no database adapter is introduced here.
 */

export interface ConnectionStore {
  list(ownerHash: string): StoredProviderConnection[];
  get(ownerHash: string, connectionId: string): StoredProviderConnection | undefined;
  save(connection: StoredProviderConnection): void;
  delete(ownerHash: string, connectionId: string): boolean;
}

export interface CredentialVault {
  put(credential: StoredCredential): void;
  get(ownerHash: string, credentialId: string): StoredCredential | undefined;
  delete(ownerHash: string, credentialId: string): boolean;
  listForConnection(ownerHash: string, connectionId: string): StoredCredential[];
  deleteForConnection(ownerHash: string, connectionId: string): void;
}

export interface ModelConfigStore {
  get(ownerHash: string): ModelConfiguration | undefined;
  save(config: ModelConfiguration): void;
  delete(ownerHash: string): void;
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

export class MemoryConnectionStore implements ConnectionStore {
  private readonly connections = new Map<string, StoredProviderConnection>();

  private key(ownerHash: string, connectionId: string): string {
    return `${ownerHash}\u0000${connectionId}`;
  }

  list(ownerHash: string): StoredProviderConnection[] {
    return [...this.connections.values()]
      .filter((connection) => connection.ownerHash === ownerHash)
      .map(clone);
  }

  get(ownerHash: string, connectionId: string): StoredProviderConnection | undefined {
    const connection = this.connections.get(this.key(ownerHash, connectionId));
    return connection ? clone(connection) : undefined;
  }

  save(connection: StoredProviderConnection): void {
    this.connections.set(this.key(connection.ownerHash, connection.id), clone(connection));
  }

  delete(ownerHash: string, connectionId: string): boolean {
    return this.connections.delete(this.key(ownerHash, connectionId));
  }
}

export class MemoryCredentialVault implements CredentialVault {
  private readonly credentials = new Map<string, StoredCredential>();

  private key(ownerHash: string, credentialId: string): string {
    return `${ownerHash}\u0000${credentialId}`;
  }

  put(credential: StoredCredential): void {
    this.credentials.set(this.key(credential.ownerHash, credential.id), clone(credential));
  }

  get(ownerHash: string, credentialId: string): StoredCredential | undefined {
    const credential = this.credentials.get(this.key(ownerHash, credentialId));
    return credential ? clone(credential) : undefined;
  }

  delete(ownerHash: string, credentialId: string): boolean {
    return this.credentials.delete(this.key(ownerHash, credentialId));
  }

  listForConnection(ownerHash: string, connectionId: string): StoredCredential[] {
    return [...this.credentials.values()]
      .filter(
        (credential) =>
          credential.ownerHash === ownerHash && credential.connectionId === connectionId,
      )
      .map(clone);
  }

  deleteForConnection(ownerHash: string, connectionId: string): void {
    for (const [key, credential] of this.credentials) {
      if (credential.ownerHash === ownerHash && credential.connectionId === connectionId) {
        this.credentials.delete(key);
      }
    }
  }
}

export class MemoryModelConfigStore implements ModelConfigStore {
  private readonly configs = new Map<string, ModelConfiguration>();

  get(ownerHash: string): ModelConfiguration | undefined {
    const config = this.configs.get(ownerHash);
    return config ? clone(config) : undefined;
  }

  save(config: ModelConfiguration): void {
    this.configs.set(config.ownerHash, clone(config));
  }

  delete(ownerHash: string): void {
    this.configs.delete(ownerHash);
  }
}

/** Convenience bundle used by the runtime and tests. */
export class MemoryProviderRepository {
  readonly connections = new MemoryConnectionStore();
  readonly credentials = new MemoryCredentialVault();
  readonly configs = new MemoryModelConfigStore();

  deleteConnection(ownerHash: string, connectionId: string): boolean {
    this.credentials.deleteForConnection(ownerHash, connectionId);
    return this.connections.delete(ownerHash, connectionId);
  }
}

function lifecycleOf(connection: StoredProviderConnection): ConnectionLifecycle {
  if (connection.credentials.length === 0) return "disconnected";
  if (connection.status === "mock-verified") return "mock-verified";
  if (
    connection.status === "invalid" ||
    connection.status === "rate-limited" ||
    connection.status === "unavailable"
  ) {
    return "connection-error";
  }
  return "configured";
}

export function toConnectionView(connection: StoredProviderConnection): ProviderConnectionView {
  const definition = getProvider(connection.providerId);
  return {
    id: connection.id,
    providerId: connection.providerId,
    providerName: definition?.name ?? connection.providerId,
    providerStatus: definition?.status ?? "unavailable",
    mockOnly: definition?.mockOnly ?? false,
    label: connection.label,
    fields: { ...connection.fields },
    credentials: connection.credentials.map((credential) => ({ ...credential })),
    ...(connection.activeCredentialId ? { activeCredentialId: connection.activeCredentialId } : {}),
    models: connection.models.map((model) => ({ ...model })),
    status: connection.status,
    lifecycle: lifecycleOf(connection),
    ...(connection.verifiedAt !== undefined ? { verifiedAt: connection.verifiedAt } : {}),
    ...(connection.lastErrorCode ? { lastErrorCode: connection.lastErrorCode } : {}),
    createdAt: connection.createdAt,
    updatedAt: connection.updatedAt,
  };
}
