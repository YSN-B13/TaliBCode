import { describe, expect, it } from "vitest";
import {
  PROVIDERS,
  PROVIDER_BY_ID,
  PROVIDER_CATALOGUE_VERSION,
  getProvider,
  isConfigurable,
} from "@/lib/providers/registry";

describe("provider registry", () => {
  it("has unique ids and a resolvable lookup for every provider", () => {
    const ids = PROVIDERS.map((provider) => provider.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(PROVIDER_BY_ID.size).toBe(PROVIDERS.length);
    for (const provider of PROVIDERS) {
      expect(getProvider(provider.id)).toBe(provider);
    }
    expect(getProvider("does-not-exist")).toBeUndefined();
  });

  it("classifies every provider honestly with a review date and limitations", () => {
    const statuses = new Set(["available", "experimental", "planned", "unavailable"]);
    for (const provider of PROVIDERS) {
      expect(statuses.has(provider.status)).toBe(true);
      expect(provider.verificationDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(provider.limitations.length).toBeGreaterThan(0);
      expect(provider.modelLimit).toBeGreaterThan(0);
    }
    expect(PROVIDER_CATALOGUE_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}\.\d+$/);
  });

  it("documents official sources for every available or experimental provider", () => {
    for (const provider of PROVIDERS) {
      if (
        !provider.mockOnly &&
        provider.category !== "custom" &&
        (provider.status === "available" || provider.status === "experimental")
      ) {
        expect(provider.docsUrl, provider.id).toMatch(/^https:\/\//);
        if (!provider.customEndpoint) {
          expect(provider.defaultBaseUrl, provider.id).toMatch(/^https:\/\//);
        }
      }
    }
  });

  it("keeps OAuth providers planned and never claims an implemented OAuth flow", () => {
    const oauth = PROVIDERS.filter((provider) =>
      provider.authMethods.includes("oauth"),
    );
    expect(oauth.map((provider) => provider.id).sort()).toEqual([
      "chatgpt-oauth",
      "github-copilot",
    ]);
    for (const provider of oauth) {
      expect(provider.status).toBe("planned");
      expect(provider.protocol).toBe("none");
      expect(isConfigurable(provider)).toBe(false);
      expect(provider.limitations.join(" ").toLowerCase()).toMatch(/oauth|cookie|token/);
    }
  });

  it("keeps the deterministic mock clearly marked and network-free", () => {
    const mock = getProvider("mock");
    expect(mock).toBeDefined();
    expect(mock?.mockOnly).toBe(true);
    expect(mock?.fields).toEqual([]);
    expect(mock?.authMethods).toEqual(["none"]);
    const nonMock = PROVIDERS.filter((provider) => provider.mockOnly);
    expect(nonMock.map((provider) => provider.id)).toEqual(["mock"]);
  });

  it("allows custom endpoints only for providers that need one", () => {
    for (const provider of PROVIDERS) {
      if (
        !provider.mockOnly &&
        (provider.category === "custom" || provider.category === "local")
      ) {
        expect(provider.customEndpoint).toBe(true);
      }
      if (provider.customEndpoint) {
        expect(provider.fields.some((field) => field.key === "baseUrl")).toBe(true);
      }
    }
  });

  it("requires an API key for cloud providers that are configurable", () => {
    for (const provider of PROVIDERS) {
      if (provider.category === "cloud" && isConfigurable(provider)) {
        expect(provider.authMethods).toContain("api-key");
        expect(provider.fields.some((field) => field.key === "apiKey")).toBe(true);
      }
    }
  });

  it("keeps native providers planned until a dedicated adapter exists", () => {
    const native = PROVIDERS.filter((provider) => provider.protocol === "native");
    expect(native.map((provider) => provider.id).sort()).toEqual([
      "aws-bedrock",
      "azure-openai",
    ]);
    for (const provider of native) {
      expect(provider.status).toBe("planned");
      expect(isConfigurable(provider)).toBe(false);
    }
  });

  it("uses valid field constraints", () => {
    for (const provider of PROVIDERS) {
      for (const field of provider.fields) {
        expect(field.maxLength).toBeGreaterThan(0);
        expect(["text", "secret", "url"]).toContain(field.type);
      }
    }
  });
});
