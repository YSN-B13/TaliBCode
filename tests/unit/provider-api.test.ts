import { beforeEach, describe, expect, it } from "vitest";
import { GET as getCatalogue } from "@/app/api/provider/catalogue/route";
import {
  GET as getConnections,
  POST as createConnection,
} from "@/app/api/provider/connections/route";
import {
  DELETE as deleteConnection,
  PATCH as patchConnection,
} from "@/app/api/provider/connections/[id]/route";
import { POST as postAction } from "@/app/api/provider/connections/[id]/actions/route";
import { PATCH as patchConfiguration } from "@/app/api/provider/config/route";

const ORIGIN = "http://localhost:3000";

function runtimeGlobal(): { __talibPrototypeRuntime?: unknown } {
  return globalThis as unknown as { __talibPrototypeRuntime?: unknown };
}

function request(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    rawBody?: string;
    cookie?: string;
    origin?: string | null;
    contentType?: string | null;
  } = {},
): Request {
  const headers = new Headers();
  if (options.contentType !== null) {
    headers.set("content-type", options.contentType ?? "application/json");
  }
  if (options.cookie) headers.set("cookie", options.cookie);
  if (options.origin !== null) headers.set("origin", options.origin ?? ORIGIN);
  const payload =
    options.rawBody !== undefined
      ? options.rawBody
      : options.body !== undefined
        ? JSON.stringify(options.body)
        : undefined;
  return new Request(`${ORIGIN}${path}`, {
    method: options.method ?? "GET",
    headers,
    ...(payload !== undefined ? { body: payload } : {}),
  });
}

function cookieOf(response: Response): string {
  const raw = response.headers.get("set-cookie");
  if (!raw) throw new Error("Expected a guest cookie");
  return raw.split(";")[0];
}

function params(id: string) {
  return { params: Promise.resolve({ id }) };
}

async function json(response: Response): Promise<Record<string, unknown>> {
  return (await response.json()) as Record<string, unknown>;
}

beforeEach(() => {
  runtimeGlobal().__talibPrototypeRuntime = undefined;
});

describe("provider API", () => {
  it("serves a public, no-store catalogue and never mints a guest on reads", async () => {
    const response = await getCatalogue(request("/api/provider/catalogue"));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("set-cookie")).toBeNull();
    const body = await json(response);
    expect(Array.isArray(body.providers)).toBe(true);
    expect((body.providers as unknown[]).length).toBeGreaterThan(10);
    expect(body.connections).toEqual([]);
    expect(body.chatModels).toEqual([]);
    expect(body.diagnostics).toEqual({
      credentialEncryption: "ephemeral",
      storage: "memory",
      liveInference: "disabled",
      verification: "mock",
    });

    const connections = await getConnections(request("/api/provider/connections"));
    expect(connections.status).toBe(200);
    expect(connections.headers.get("set-cookie")).toBeNull();
    expect(await json(connections)).toMatchObject({ connections: [] });
  });

  it("rejects cross-site writes, wrong media types, oversized bodies and malformed JSON", async () => {
    const crossSite = await createConnection(
      request("/api/provider/connections", {
        method: "POST",
        origin: "https://evil.example",
        body: { providerId: "mock", label: "x", fields: {} },
      }),
    );
    expect(crossSite.status).toBe(403);
    expect(crossSite.headers.get("set-cookie")).toBeNull();
    expect(await json(crossSite)).toEqual({ error: { code: "ORIGIN_REJECTED" } });

    const wrongType = await createConnection(
      request("/api/provider/connections", {
        method: "POST",
        contentType: "text/plain",
        rawBody: "{}",
      }),
    );
    expect(wrongType.status).toBe(415);
    expect(await json(wrongType)).toEqual({ error: { code: "UNSUPPORTED_MEDIA_TYPE" } });

    const malformed = await createConnection(
      request("/api/provider/connections", {
        method: "POST",
        rawBody: "{not json",
      }),
    );
    expect(malformed.status).toBe(400);
    expect(await json(malformed)).toEqual({ error: { code: "INVALID_REQUEST" } });

    const oversized = await createConnection(
      request("/api/provider/connections", {
        method: "POST",
        rawBody: JSON.stringify({ providerId: "x".repeat(17_000) }),
      }),
    );
    expect(oversized.status).toBe(413);
    expect(oversized.headers.get("cache-control")).toBe("no-store");
    expect(await json(oversized)).toEqual({ error: { code: "PAYLOAD_TOO_LARGE" } });
  });

  it("manages connections, credentials, discovery, models and configuration with redaction", async () => {
    const secret = "sk-test-secret-1234567890";
    const created = await createConnection(
      request("/api/provider/connections", {
        method: "POST",
        body: {
          providerId: "openai",
          label: "Personal",
          fields: {},
          credential: { label: "Main key", secret },
        },
      }),
    );
    expect(created.status).toBe(201);
    expect(created.headers.get("cache-control")).toBe("no-store");
    const createdText = await created.clone().text();
    expect(createdText).not.toContain(secret);
    expect(createdText).not.toContain("123456");
    const cookie = cookieOf(created);
    const createdBody = await created.json();
    const connection = createdBody.connection as {
      id: string;
      credentials: Array<{ id: string; maskedHint: string }>;
    };
    expect(connection.credentials[0].maskedHint).toBe("••••7890");

    const tested = await postAction(
      request(`/api/provider/connections/${connection.id}/actions`, {
        method: "POST",
        cookie,
        body: { action: "test" },
      }),
      params(connection.id),
    );
    expect(tested.status).toBe(200);
    const testedBody = await tested.json();
    expect(testedBody.connection).toMatchObject({ status: "mock-verified" });
    expect(JSON.stringify(testedBody)).not.toContain(secret);

    const discovered = await postAction(
      request(`/api/provider/connections/${connection.id}/actions`, {
        method: "POST",
        cookie,
        body: { action: "discover" },
      }),
      params(connection.id),
    );
    const discoveredBody = await discovered.json();
    const models = (discoveredBody.connection as { models: Array<{ id: string }> }).models;
    expect(models.length).toBeGreaterThan(0);
    for (const model of models) expect(model.id).toMatch(/^pm-[0-9a-f]{16}$/);

    const manual = await postAction(
      request(`/api/provider/connections/${connection.id}/actions`, {
        method: "POST",
        cookie,
        body: {
          action: "add-model",
          reference: "vendor/family/model:v1",
          displayName: "Manual",
          costClass: "paid",
          contextWindow: 32_000,
          maxOutputTokens: 2_000,
        },
      }),
      params(connection.id),
    );
    expect(manual.status).toBe(200);
    const manualBody = await manual.json();
    const updatedModels = (manualBody.connection as { models: Array<{ reference: string }> }).models;
    expect(updatedModels.some((model) => model.reference === "openai/vendor/family/model:v1")).toBe(
      true,
    );

    const secondSecret = "sk-second-secret-abcdefgh";
    const addedCredential = await postAction(
      request(`/api/provider/connections/${connection.id}/actions`, {
        method: "POST",
        cookie,
        body: { action: "add-credential", label: "Backup", secret: secondSecret },
      }),
      params(connection.id),
    );
    const addedText = await addedCredential.clone().text();
    expect(addedText).not.toContain(secondSecret);
    const afterAdd = (await addedCredential.json()).connection as {
      activeCredentialId: string;
      credentials: Array<{ id: string; label: string }>;
    };
    expect(afterAdd.credentials).toHaveLength(2);
    const backup = afterAdd.credentials.find((credential) => credential.label === "Backup");
    expect(backup).toBeDefined();
    expect(afterAdd.activeCredentialId).not.toBe(backup?.id);

    const selected = await postAction(
      request(`/api/provider/connections/${connection.id}/actions`, {
        method: "POST",
        cookie,
        body: { action: "select-credential", credentialId: backup?.id },
      }),
      params(connection.id),
    );
    expect(selected.status).toBe(200);
    expect((await selected.json()).connection).toMatchObject({
      activeCredentialId: backup?.id,
      status: "unverified",
    });

    const deletedCredential = await postAction(
      request(`/api/provider/connections/${connection.id}/actions`, {
        method: "POST",
        cookie,
        body: { action: "delete-credential", credentialId: connection.credentials[0].id },
      }),
      params(connection.id),
    );
    expect(deletedCredential.status).toBe(200);
    const afterDelete = (await deletedCredential.json()).connection as {
      credentials: unknown[];
      activeCredentialId: string;
    };
    expect(afterDelete.credentials).toHaveLength(1);
    expect(afterDelete.activeCredentialId).toBe(backup?.id);

    const unknownField = await postAction(
      request(`/api/provider/connections/${connection.id}/actions`, {
        method: "POST",
        cookie,
        body: { action: "test", unexpected: true },
      }),
      params(connection.id),
    );
    expect(unknownField.status).toBe(400);
    expect(await json(unknownField)).toEqual({ error: { code: "INVALID_REQUEST" } });

    const renamed = await patchConnection(
      request(`/api/provider/connections/${connection.id}`, {
        method: "PATCH",
        cookie,
        body: { label: "Renamed" },
      }),
      params(connection.id),
    );
    expect(renamed.status).toBe(200);
    expect((await renamed.json()).connection).toMatchObject({ label: "Renamed" });

    // A second connection provides a free model for fallback validation.
    const mockCreated = await createConnection(
      request("/api/provider/connections", {
        method: "POST",
        cookie,
        body: { providerId: "mock", label: "Mock", fields: {} },
      }),
    );
    expect(mockCreated.status).toBe(201);
    const mockId = ((await mockCreated.json()).connection as { id: string }).id;
    const mockTested = await postAction(
      request(`/api/provider/connections/${mockId}/actions`, {
        method: "POST",
        cookie,
        body: { action: "test" },
      }),
      params(mockId),
    );
    expect(mockTested.status).toBe(200);
    const mockDiscovered = await postAction(
      request(`/api/provider/connections/${mockId}/actions`, {
        method: "POST",
        cookie,
        body: { action: "discover" },
      }),
      params(mockId),
    );
    const mockModels = (
      (await mockDiscovered.json()).connection as {
        models: Array<{ id: string; costClass: string }>;
      }
    ).models;
    const freeModels = mockModels.filter((model) => model.costClass === "free");
    expect(freeModels.length).toBeGreaterThanOrEqual(2);
    const paidModel = models[0];

    const invalidFallback = await patchConfiguration(
      request("/api/provider/config", {
        method: "PATCH",
        cookie,
        body: {
          defaultModelId: freeModels[0].id,
          fallbackEnabled: true,
          fallbackModelIds: [paidModel.id],
        },
      }),
    );
    expect(invalidFallback.status).toBe(400);
    expect(await json(invalidFallback)).toEqual({ error: { code: "FALLBACK_INVALID" } });

    const saved = await patchConfiguration(
      request("/api/provider/config", {
        method: "PATCH",
        cookie,
        body: {
          defaultModelId: freeModels[0].id,
          fallbackEnabled: true,
          fallbackModelIds: [freeModels[1].id],
          temperature: 0.4,
          maxOutputTokens: 800,
        },
      }),
    );
    expect(saved.status).toBe(200);
    expect(saved.headers.get("cache-control")).toBe("no-store");
    expect((await saved.json()).config).toMatchObject({
      defaultModelId: freeModels[0].id,
      fallbackEnabled: true,
      fallbackModelIds: [freeModels[1].id],
      temperature: 0.4,
      maxOutputTokens: 800,
    });

    const catalogue = await getCatalogue(
      request("/api/provider/catalogue", { cookie }),
    );
    const catalogueBody = await json(catalogue);
    expect((catalogueBody.connections as unknown[]).length).toBe(2);
    expect((catalogueBody.chatModels as unknown[]).length).toBeGreaterThanOrEqual(3);
    expect(JSON.stringify(catalogueBody)).not.toContain(secret);
    expect(JSON.stringify(catalogueBody)).not.toContain(secondSecret);

    // Another guest cannot see or modify the first guest's connections.
    const otherCreated = await createConnection(
      request("/api/provider/connections", {
        method: "POST",
        body: { providerId: "mock", label: "Other", fields: {} },
      }),
    );
    const otherCookie = cookieOf(otherCreated);
    const otherCatalogue = await json(
      await getCatalogue(request("/api/provider/catalogue", { cookie: otherCookie })),
    );
    expect((otherCatalogue.connections as Array<{ id: string }>).map((item) => item.id)).not.toContain(
      connection.id,
    );
    const stolenRead = await patchConnection(
      request(`/api/provider/connections/${connection.id}`, {
        method: "PATCH",
        cookie: otherCookie,
        body: { label: "Stolen" },
      }),
      params(connection.id),
    );
    expect(stolenRead.status).toBe(404);
    expect(await json(stolenRead)).toEqual({ error: { code: "CONNECTION_NOT_FOUND" } });
    const stolenDelete = await deleteConnection(
      request(`/api/provider/connections/${connection.id}`, {
        method: "DELETE",
        cookie: otherCookie,
      }),
      params(connection.id),
    );
    expect(stolenDelete.status).toBe(404);

    const deleted = await deleteConnection(
      request(`/api/provider/connections/${connection.id}`, {
        method: "DELETE",
        cookie,
      }),
      params(connection.id),
    );
    expect(deleted.status).toBe(200);
    const afterDeleteCatalogue = await json(
      await getCatalogue(request("/api/provider/catalogue", { cookie })),
    );
    expect(
      (afterDeleteCatalogue.connections as Array<{ id: string }>).some(
        (item) => item.id === connection.id,
      ),
    ).toBe(false);
  });

  it("rate-limits provider writes per guest and reports Retry-After", async () => {
    let cookie: string | undefined;
    for (let index = 0; index < 60; index += 1) {
      const response = await createConnection(
        request("/api/provider/connections", {
          method: "POST",
          ...(cookie ? { cookie } : {}),
          body: { providerId: "does-not-exist", label: "x", fields: {} },
        }),
      );
      expect(response.status).toBe(404);
      if (!cookie) cookie = cookieOf(response);
    }
    const limited = await createConnection(
      request("/api/provider/connections", {
        method: "POST",
        cookie,
        body: { providerId: "mock", label: "x", fields: {} },
      }),
    );
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBeTruthy();
    expect(await json(limited)).toMatchObject({ error: { code: "RATE_LIMITED" } });
  });
});
