import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/domain/errors";
import { createCredentialCipher } from "@/lib/providers/crypto";
import { ProviderManager } from "@/lib/providers/service";
import { MemoryProviderRepository } from "@/lib/providers/store";
import { createTestManager } from "./helpers/provider";

async function expectAppError(
  action: () => unknown | Promise<unknown>,
  code: string,
): Promise<AppError> {
  try {
    await action();
    throw new Error(`Expected ${code}`);
  } catch (error) {
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).code).toBe(code);
    return error as AppError;
  }
}

async function connectMock(manager: ProviderManager, owner = "o") {
  const created = await manager.createConnection(owner, {
    providerId: "mock",
    label: "Mock connection",
    fields: {},
    credential: { label: "Primary", secret: "" },
  });
  const tested = await manager.testConnection(owner, created.id);
  expect(tested.status).toBe("mock-verified");
  const discovered = await manager.discoverModels(owner, created.id);
  return discovered;
}

async function connectOpenAi(manager: ProviderManager, owner = "o", secret = "sk-test-1234567890") {
  const created = await manager.createConnection(owner, {
    providerId: "openai",
    label: "OpenAI",
    fields: {},
    credential: { label: "Primary", secret },
  });
  return manager.testConnection(owner, created.id);
}

describe("provider connections and credentials", () => {
  it("creates an unverified connection and never exposes the secret", async () => {
    const { manager, repository } = createTestManager();
    const secret = "sk-very-secret-value-987654321";
    const connection = await manager.createConnection("owner-a", {
      providerId: "openai",
      label: "Personal",
      fields: {},
      credential: { label: "Main key", secret },
    });
    expect(connection.status).toBe("unverified");
    expect(connection.activeCredentialId).toBeDefined();
    expect(connection.credentials).toHaveLength(1);
    expect(connection.credentials[0].maskedHint).toBe("••••4321");
    expect(connection.credentials[0].label).toBe("Main key");

    const serialized = JSON.stringify(manager.catalogue("owner-a"));
    expect(serialized).not.toContain(secret);
    const stored = repository.credentials.listForConnection("owner-a", connection.id);
    expect(stored).toHaveLength(1);
    expect(JSON.stringify(stored)).not.toContain(secret);
    expect(stored[0].ciphertext).not.toBe(secret);
  });

  it("isolates every owner's connections, credentials and config", async () => {
    const { manager } = createTestManager();
    const connection = await connectMock(manager, "owner-a");
    expect(manager.listConnections("owner-a")).toHaveLength(1);
    expect(manager.listConnections("owner-b")).toHaveLength(0);
    expect(manager.catalogue("owner-b").connections).toEqual([]);
    await expectAppError(() => manager.getConnection("owner-b", connection.id), "CONNECTION_NOT_FOUND");
    await expectAppError(
      () => manager.testConnection("owner-b", connection.id),
      "CONNECTION_NOT_FOUND",
    );
    await expectAppError(
      () => manager.deleteConnection("owner-b", connection.id),
      "CONNECTION_NOT_FOUND",
    );
    expect(manager.resolveAuthorizedModel("owner-b", connection.models[0].id)).toBeUndefined();
  });

  it("rejects unknown, locked and malformed create requests", async () => {
    const { manager } = createTestManager();
    await expectAppError(
      () =>
        manager.createConnection("o", {
          providerId: "unknown-provider",
          label: "x",
          fields: {},
          credential: { label: "k", secret: "sk-1234567890" },
        }),
      "PROVIDER_NOT_FOUND",
    );
    await expectAppError(
      () =>
        manager.createConnection("o", {
          providerId: "chatgpt-oauth",
          label: "x",
          fields: {},
          credential: { label: "k", secret: "" },
        }),
      "PROVIDER_CONFIG_LOCKED",
    );
    await expectAppError(
      () =>
        manager.createConnection("o", {
          providerId: "openai",
          label: "x",
          fields: { apiKey: "sk-1234567890" },
          credential: { label: "k", secret: "sk-1234567890" },
        }),
      "INVALID_REQUEST",
    );
    await expectAppError(
      () =>
        manager.createConnection("o", {
          providerId: "openai",
          label: "x",
          fields: {},
          credential: { label: "k", secret: "short" },
        }),
      "CREDENTIAL_INVALID",
    );
    await expectAppError(
      () =>
        manager.createConnection("o", {
          providerId: "openai",
          label: "x".repeat(200),
          fields: {},
          credential: { label: "k", secret: "sk-1234567890" },
        }),
      "INVALID_REQUEST",
    );
    await expectAppError(
      () =>
        manager.createConnection("o", {
          providerId: "openai",
          label: "x",
          fields: { region: "us-east-1" },
          credential: { label: "k", secret: "sk-1234567890" },
        }),
      "INVALID_REQUEST",
    );
    await expectAppError(
      () =>
        manager.createConnection("o", {
          providerId: "mock",
          label: "x",
          fields: {},
          credential: { label: "k", secret: "should-not-be-sent" },
        }),
      "INVALID_REQUEST",
    );
  });

  it("refuses credential writes in production when the encryption key is ephemeral", async () => {
    const repository = new MemoryProviderRepository();
    const manager = new ProviderManager({
      clock: { now: () => 1 },
      connections: repository.connections,
      credentials: repository.credentials,
      configs: repository.configs,
      cipherFactory: createCredentialCipher({}),
      endpointPolicy: { allowLocal: false },
      requireConfiguredKey: true,
    });
    await expectAppError(
      () =>
        manager.createConnection("owner-a", {
          providerId: "openai",
          label: "x",
          fields: {},
          credential: { label: "k", secret: "sk-1234567890" },
        }),
      "ENCRYPTION_UNAVAILABLE",
    );
  });

  it("tests the mock adapter honestly and records the outcome", async () => {
    const { manager, advance } = createTestManager();
    const ok = await manager.createConnection("o", {
      providerId: "openai",
      label: "ok",
      fields: {},
      credential: { label: "k", secret: "sk-valid-key-123456" },
    });
    advance(50);
    const verified = await manager.testConnection("o", ok.id);
    expect(verified.status).toBe("mock-verified");
    expect(verified.verifiedAt).toBe(1_050);
    expect(verified.lastErrorCode).toBeUndefined();

    const invalid = await manager.createConnection("o", {
      providerId: "openai",
      label: "invalid",
      fields: {},
      credential: { label: "k", secret: "sk-invalid-key-123456" },
    });
    const invalidResult = await manager.testConnection("o", invalid.id);
    expect(invalidResult.status).toBe("invalid");
    expect(invalidResult.lastErrorCode).toBe("CREDENTIAL_INVALID");

    const rate = await manager.createConnection("o", {
      providerId: "openai",
      label: "rate",
      fields: {},
      credential: { label: "k", secret: "sk-ratelimit-key-123456" },
    });
    const rateResult = await manager.testConnection("o", rate.id);
    expect(rateResult.status).toBe("rate-limited");
    expect(rateResult.lastErrorCode).toBe("RATE_LIMITED");

    const down = await manager.createConnection("o", {
      providerId: "openai",
      label: "down",
      fields: {},
      credential: { label: "k", secret: "sk-fail-key-123456" },
    });
    const downResult = await manager.testConnection("o", down.id);
    expect(downResult.status).toBe("unavailable");
    expect(downResult.lastErrorCode).toBe("PROVIDER_UNAVAILABLE");
  });

  it("manages multiple credentials with active selection, replacement and deletion", async () => {
    const { manager, repository } = createTestManager();
    const connection = await connectOpenAi(manager, "owner-a");
    const firstId = connection.activeCredentialId as string;

    const added = manager.addCredential("owner-a", connection.id, {
      label: "Backup",
      secret: "sk-backup-key-123456",
    });
    expect(added.credentials).toHaveLength(2);
    expect(added.activeCredentialId).toBe(firstId);
    const secondId = added.credentials.find((credential) => credential.label === "Backup")?.id;
    expect(secondId).toBeDefined();

    const selected = manager.selectCredential("owner-a", connection.id, secondId as string);
    expect(selected.activeCredentialId).toBe(secondId);
    expect(selected.status).toBe("unverified");
    await expectAppError(
      () => Promise.resolve(manager.selectCredential("owner-a", connection.id, "cred-missing")),
      "CREDENTIAL_NOT_FOUND",
    );

    // Verify again, then replace the active credential in one step.
    await manager.testConnection("owner-a", connection.id);
    const replaced = manager.addCredential("owner-a", connection.id, {
      label: "Replacement",
      secret: "sk-replacement-key-9999",
      replaceActive: true,
    });
    expect(replaced.credentials).toHaveLength(2);
    expect(replaced.credentials.some((credential) => credential.id === secondId)).toBe(false);
    expect(replaced.activeCredentialId).not.toBe(secondId);
    expect(repository.credentials.get("owner-a", secondId as string)).toBeUndefined();
    expect(replaced.status).toBe("unverified");

    const removed = manager.deleteCredential(
      "owner-a",
      connection.id,
      replaced.activeCredentialId as string,
    );
    expect(removed.credentials).toHaveLength(1);
    expect(removed.activeCredentialId).toBe(removed.credentials[0].id);
    const lastRemoved = manager.deleteCredential(
      "owner-a",
      connection.id,
      removed.credentials[0].id,
    );
    expect(lastRemoved.credentials).toHaveLength(0);
    expect(lastRemoved.activeCredentialId).toBeUndefined();
    expect(lastRemoved.status).toBe("disconnected");

    const serialized = JSON.stringify(manager.catalogue("owner-a"));
    for (const secret of [
      "sk-test-1234567890",
      "sk-backup-key-123456",
      "sk-replacement-key-9999",
    ]) {
      expect(serialized).not.toContain(secret);
    }
  });

  it("enforces credential and connection limits", async () => {
    const { manager } = createTestManager();
    const connection = await connectOpenAi(manager);
    for (let index = 0; index < 9; index += 1) {
      manager.addCredential("o", connection.id, {
        label: `Key ${index + 2}`,
        secret: `sk-limit-key-${index}-123456`,
      });
    }
    expect(manager.getConnection("o", connection.id).credentials).toHaveLength(10);
    await expectAppError(
      () =>
        Promise.resolve(
          manager.addCredential("o", connection.id, {
            label: "Extra",
            secret: "sk-extra-key-123456",
          }),
        ),
      "LIMIT_EXCEEDED",
    );
    for (let index = 1; index < 20; index += 1) {
      await manager.createConnection("o", {
        providerId: "mock",
        label: `Mock ${index}`,
        fields: {},
        credential: { label: "k", secret: "" },
      });
    }
    await expectAppError(
      () =>
        manager.createConnection("o", {
          providerId: "mock",
          label: "Mock extra",
          fields: {},
          credential: { label: "k", secret: "" },
        }),
      "LIMIT_EXCEEDED",
    );
  });

  it("updates fields and only resets verification when fields actually change", async () => {
    const { manager } = createTestManager();
    const created = await manager.createConnection("o", {
      providerId: "custom-openai-compatible",
      label: "Custom",
      fields: { baseUrl: "https://api.example.com/v1" },
      credential: { label: "k", secret: "sk-custom-key-123456" },
    });
    expect(created.fields.baseUrl).toBe("https://api.example.com/v1");
    const verified = await manager.testConnection("o", created.id);
    expect(verified.status).toBe("mock-verified");

    const relabeled = await manager.updateConnection("o", created.id, {
      label: "Renamed",
      fields: { baseUrl: "https://api.example.com/v1/" },
    });
    expect(relabeled.label).toBe("Renamed");
    expect(relabeled.status).toBe("mock-verified");
    expect(relabeled.fields.baseUrl).toBe("https://api.example.com/v1");

    const changed = await manager.updateConnection("o", created.id, {
      fields: { baseUrl: "https://api2.example.com/v1" },
    });
    expect(changed.status).toBe("unverified");
    expect(changed.verifiedAt).toBeUndefined();
  });

  it("validates custom and local endpoints strictly", async () => {
    const { manager } = createTestManager();
    for (const baseUrl of [
      "http://api.example.com/v1",
      "https://user:pass@api.example.com/v1",
      "https://10.0.0.5/v1",
      "https://metadata.google.internal/v1",
      "https://api.example.com:8443/v1",
    ]) {
      await expectAppError(
        () =>
          manager.createConnection("o", {
            providerId: "custom-openai-compatible",
            label: "Custom",
            fields: { baseUrl },
            credential: { label: "k", secret: "sk-custom-key-123456" },
          }),
        "ENDPOINT_INVALID",
      );
    }
    await expectAppError(
      () =>
        manager.createConnection("o", {
          providerId: "custom-openai-compatible",
          label: "Custom",
          fields: {},
          credential: { label: "k", secret: "sk-custom-key-123456" },
        }),
      "ENDPOINT_INVALID",
    );
    await expectAppError(
      () =>
        manager.createConnection("o", {
          providerId: "ollama",
          label: "Local",
          fields: { baseUrl: "http://127.0.0.1:11434/v1" },
          credential: { label: "k", secret: "" },
        }),
      "ENDPOINT_INVALID",
    );

    const local = createTestManager({
      endpointPolicy: { allowLocal: true, allowHttp: true },
    });
    const localConnection = await local.manager.createConnection("o", {
      providerId: "ollama",
      label: "Local",
      fields: { baseUrl: "http://127.0.0.1:11434/v1/" },
      credential: { label: "k", secret: "" },
    });
    expect(localConnection.fields.baseUrl).toBe("http://127.0.0.1:11434/v1");
  });

  it("exposes an honest connection lifecycle and never claims live verification", async () => {
    const { manager } = createTestManager();
    const created = await manager.createConnection("o", {
      providerId: "openai",
      label: "OpenAI",
      fields: {},
      credential: { label: "k", secret: "sk-invalid-key-123456" },
    });
    expect(created.lifecycle).toBe("configured");

    const invalid = await manager.testConnection("o", created.id);
    expect(invalid.status).toBe("invalid");
    expect(invalid.lifecycle).toBe("connection-error");

    const ok = await manager.createConnection("o", {
      providerId: "openai",
      label: "OpenAI ok",
      fields: {},
      credential: { label: "k", secret: "sk-valid-key-123456" },
    });
    const verified = await manager.testConnection("o", ok.id);
    expect(verified.status).toBe("mock-verified");
    expect(verified.lifecycle).toBe("mock-verified");
    expect(verified.models.every((model) => model.verified === false)).toBe(true);

    const disconnected = manager.deleteCredential(
      "o",
      ok.id,
      verified.activeCredentialId as string,
    );
    expect(disconnected.lifecycle).toBe("disconnected");
  });

  it("deletes a connection together with its credentials and config references", async () => {
    const { manager, repository } = createTestManager();
    const connection = await connectMock(manager);
    const modelId = connection.models[0].id;
    manager.updateConfiguration("o", { defaultModelId: modelId });
    expect(manager.getConfiguration("o").defaultModelId).toBe(modelId);
    manager.deleteConnection("o", connection.id);
    await expectAppError(() => manager.getConnection("o", connection.id), "CONNECTION_NOT_FOUND");
    expect(repository.credentials.listForConnection("o", connection.id)).toHaveLength(0);
    expect(manager.getConfiguration("o").defaultModelId).toBeUndefined();
  });
});

describe("provider models and discovery", () => {
  it("discovers mock models on demand and keeps model ids opaque", async () => {
    const { manager } = createTestManager();
    const connection = await connectMock(manager);
    expect(connection.models.length).toBeGreaterThan(0);
    for (const model of connection.models) {
      expect(model.id).toMatch(/^pm-[a-z0-9]+$/);
      expect(model.id).not.toBe(model.upstreamId);
      expect(model.mockVerified).toBe(true);
      expect(model.verified).toBe(false);
      expect(model.connectionId).toBe(connection.id);
    }
    const again = await manager.discoverModels("o", connection.id);
    expect(again.models).toHaveLength(connection.models.length);
  });

  it("supports upstream ids with multiple slashes and rejects duplicates", async () => {
    const { manager } = createTestManager();
    const created = await manager.createConnection("o", {
      providerId: "openrouter",
      label: "OpenRouter",
      fields: {},
      credential: { label: "k", secret: "sk-or-key-1234567890" },
    });
    await manager.testConnection("o", created.id);
    const discovered = await manager.discoverModels("o", created.id);
    const free = discovered.models.find(
      (model) => model.upstreamId === "meta-llama/llama-3.3-70b-instruct:free",
    );
    expect(free).toBeDefined();
    expect(free?.reference).toBe(
      "openrouter/meta-llama/llama-3.3-70b-instruct:free",
    );
    // Unknown-cost models are stored but not offered for chat.
    expect(manager.listChatModels("o").map((model) => model.id)).toEqual([free?.id]);

    await expectAppError(
      () =>
        Promise.resolve(
          manager.addManualModel("o", created.id, {
            reference: "meta-llama/llama-3.3-70b-instruct:free",
            displayName: "Duplicate",
            costClass: "free",
          }),
        ),
      "MODEL_DUPLICATE",
    );
    const manual = manager.addManualModel("o", created.id, {
      reference: "vendor/family/model:v1",
      displayName: "Manual model",
      costClass: "paid",
      contextWindow: 32_000,
      maxOutputTokens: 4_000,
    });
    const added = manual.models.find((model) => model.reference === "openrouter/vendor/family/model:v1");
    expect(added?.source).toBe("manual");
    expect(added?.mockVerified).toBe(false);
    expect(added?.contextWindow).toBe(32_000);

    for (const bad of ["../secret", "bad model", "x".repeat(200), ""]) {
      await expectAppError(
        () =>
          Promise.resolve(
            manager.addManualModel("o", created.id, {
              reference: bad,
              displayName: "Bad",
              costClass: "free",
            }),
          ),
        "INVALID_REQUEST",
      );
    }
    await expectAppError(
      () =>
        Promise.resolve(
          manager.addManualModel("o", created.id, {
            reference: "vendor/other",
            displayName: "Bad cost",
            costClass: "expensive" as never,
          }),
        ),
      "INVALID_REQUEST",
    );
  });

  it("rejects discovery for providers without discovery support", async () => {
    const { manager } = createTestManager();
    const created = await manager.createConnection("o", {
      providerId: "anthropic",
      label: "Anthropic",
      fields: {},
      credential: { label: "k", secret: "sk-ant-key-123456" },
    });
    await expectAppError(() => manager.discoverModels("o", created.id), "PROVIDER_NOT_SUPPORTED");
  });

  it("does not offer models from unverified connections", async () => {
    const { manager } = createTestManager();
    const created = await manager.createConnection("o", {
      providerId: "mock",
      label: "Mock",
      fields: {},
      credential: { label: "k", secret: "" },
    });
    expect(manager.listChatModels("o")).toEqual([]);
    manager.addManualModel("o", created.id, {
      reference: "manual/model",
      displayName: "Manual",
      costClass: "free",
    });
    expect(manager.listChatModels("o")).toEqual([]);
    const modelId = manager.getConnection("o", created.id).models[0].id;
    expect(manager.resolveAuthorizedModel("o", modelId)).toBeUndefined();
    await expectAppError(
      () => Promise.resolve(manager.updateConfiguration("o", { defaultModelId: modelId })),
      "MODEL_NOT_FOUND",
    );

    await manager.testConnection("o", created.id);
    expect(manager.listChatModels("o")).toHaveLength(1);
    expect(manager.resolveAuthorizedModel("o", modelId)).toBeDefined();
  });

  it("removes models and prunes configuration references", async () => {
    const { manager } = createTestManager();
    const connection = await connectMock(manager);
    const [first, second] = connection.models;
    manager.updateConfiguration("o", {
      defaultModelId: first.id,
      fallbackEnabled: true,
      fallbackModelIds: [second.id],
    });
    manager.removeModel("o", connection.id, first.id);
    let config = manager.getConfiguration("o");
    expect(config.defaultModelId).toBeUndefined();
    expect(config.fallbackModelIds).toEqual([second.id]);
    manager.removeModel("o", connection.id, second.id);
    config = manager.getConfiguration("o");
    expect(config.fallbackModelIds).toEqual([]);
    await expectAppError(
      () => Promise.resolve(manager.removeModel("o", connection.id, first.id)),
      "MODEL_NOT_FOUND",
    );
  });
});

describe("provider model configuration and fallbacks", () => {
  it("validates fallback chains before saving", async () => {
    const { manager } = createTestManager();
    const mock = await connectMock(manager);
    const freeA = mock.models.find((model) => model.upstreamId === "mock/tutor-fast");
    const freeB = mock.models.find((model) => model.upstreamId === "mock/tutor-balanced");
    const freeC = mock.models.find((model) => model.upstreamId === "mock/outage");
    const freeD = mock.models.find((model) => model.upstreamId === "mock/auth-failure");
    const paid = mock.models.find((model) => model.upstreamId === "mock/paid-pro");
    expect([freeA, freeB, freeC, freeD, paid].every(Boolean)).toBe(true);

    await expectAppError(
      () =>
        Promise.resolve(
          manager.updateConfiguration("o", {
            defaultModelId: freeA!.id,
            fallbackEnabled: true,
            fallbackModelIds: [paid!.id],
          }),
        ),
      "FALLBACK_INVALID",
    );
    await expectAppError(
      () =>
        Promise.resolve(
          manager.updateConfiguration("o", {
            defaultModelId: freeA!.id,
            fallbackEnabled: true,
            fallbackModelIds: [freeA!.id],
          }),
        ),
      "FALLBACK_INVALID",
    );
    await expectAppError(
      () =>
        Promise.resolve(
          manager.updateConfiguration("o", {
            defaultModelId: freeA!.id,
            fallbackEnabled: true,
            fallbackModelIds: [freeB!.id, freeB!.id],
          }),
        ),
      "FALLBACK_INVALID",
    );
    await expectAppError(
      () =>
        Promise.resolve(
          manager.updateConfiguration("o", {
            defaultModelId: freeA!.id,
            fallbackEnabled: true,
            fallbackModelIds: [freeB!.id, freeC!.id, freeD!.id, freeA!.id],
          }),
        ),
      "FALLBACK_INVALID",
    );
    await expectAppError(
      () =>
        Promise.resolve(
          manager.updateConfiguration("o", {
            defaultModelId: paid!.id,
            fallbackEnabled: true,
            fallbackModelIds: [freeA!.id],
            temperature: 3,
          }),
        ),
      "INVALID_REQUEST",
    );

    const valid = manager.updateConfiguration("o", {
      defaultModelId: paid!.id,
      fallbackEnabled: true,
      fallbackModelIds: [freeA!.id, freeB!.id],
      temperature: 0.5,
      maxOutputTokens: 1_200,
    });
    expect(valid.defaultModelId).toBe(paid!.id);
    expect(valid.fallbackModelIds).toEqual([freeA!.id, freeB!.id]);
    expect(valid.temperature).toBe(0.5);
    expect(valid.maxOutputTokens).toBe(1_200);
  });

  it("resolves authorized models with ordered, opt-in fallbacks", async () => {
    const { manager } = createTestManager();
    const mock = await connectMock(manager);
    const fast = mock.models.find((model) => model.upstreamId === "mock/tutor-fast")!;
    const outage = mock.models.find((model) => model.upstreamId === "mock/outage")!;
    const balanced = mock.models.find((model) => model.upstreamId === "mock/tutor-balanced")!;

    // Without fallback configuration, no fallback is attached.
    const plain = manager.resolveAuthorizedModel("o", outage.id);
    expect(plain?.id).toBe(outage.id);
    expect(plain?.fallbacks).toEqual([]);
    expect(plain?.mock).toBe(true);
    expect(plain?.gateway.mock).toBe(true);
    expect(plain?.label).toContain("Mock provider");

    manager.updateConfiguration("o", {
      defaultModelId: outage.id,
      fallbackEnabled: false,
      fallbackModelIds: [fast.id, balanced.id],
    });
    expect(manager.resolveAuthorizedModel("o", outage.id)?.fallbacks).toEqual([]);

    manager.updateConfiguration("o", { fallbackEnabled: true });
    const withFallbacks = manager.resolveAuthorizedModel("o", outage.id);
    expect(withFallbacks?.fallbacks.map((model) => model.id)).toEqual([fast.id, balanced.id]);

    // Upstream model strings and unknown opaque ids are never accepted.
    expect(manager.resolveAuthorizedModel("o", "mock/tutor-fast")).toBeUndefined();
    expect(manager.resolveAuthorizedModel("o", "pm-does-not-exist")).toBeUndefined();
  });

  it("enforces generation limits in range", async () => {
    const { manager } = createTestManager();
    await connectMock(manager);
    for (const input of [
      { temperature: -0.1 },
      { temperature: 2.1 },
      { maxOutputTokens: 63 },
      { maxOutputTokens: 8193 },
      { maxOutputTokens: 100.5 },
    ]) {
      await expectAppError(
        () => Promise.resolve(manager.updateConfiguration("o", input)),
        "INVALID_REQUEST",
      );
    }
  });

  it("returns a public catalogue without private state for anonymous callers", () => {
    const { manager } = createTestManager();
    const anonymous = manager.catalogue(null);
    expect(anonymous.providers.length).toBeGreaterThan(0);
    expect(anonymous.connections).toEqual([]);
    expect(anonymous.chatModels).toEqual([]);
    expect(anonymous.diagnostics).toEqual({
      credentialEncryption: "env",
      storage: "memory",
      liveInference: "disabled",
      verification: "mock",
    });
  });
});
