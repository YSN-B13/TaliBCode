import { describe, expect, it } from "vitest";
import { ERROR_STATUS } from "@/lib/domain/errors";
import {
  DEFAULT_LANGUAGE,
  catalogues,
  flattenKeys,
  formatMessage,
  getMessages,
  parseLanguage,
  translateError,
} from "@/lib/i18n";

function values(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (typeof value !== "object" || value === null) return [];
  return Object.values(value).flatMap(values);
}

describe("message catalogues", () => {
  it("has exactly the same keys in every locale", () => {
    const english = flattenKeys(catalogues.en).sort();
    const french = flattenKeys(catalogues.fr).sort();
    expect(french).toEqual(english);
  });

  it("contains no empty strings", () => {
    for (const [language, catalogue] of Object.entries(catalogues)) {
      for (const value of values(catalogue)) {
        expect(value.trim(), language).not.toBe("");
      }
    }
  });

  it("covers every stable error code and nothing unknown", () => {
    const codes = Object.keys(ERROR_STATUS).sort();
    expect(flattenKeys(catalogues.en.errors).sort()).toEqual(codes);
    expect(flattenKeys(catalogues.fr.errors).sort()).toEqual(codes);
  });

  it("falls back to English for an unknown locale", () => {
    expect(parseLanguage("ar")).toBe(DEFAULT_LANGUAGE);
    expect(parseLanguage(undefined)).toBe("en");
    expect(parseLanguage("fr")).toBe("fr");
  });

  it("returns the requested catalogue", () => {
    expect(getMessages("fr").chat.send).toBe("Envoyer");
    expect(getMessages("en").chat.send).toBe("Send");
  });

  it("does not expose internal decision identifiers in student-facing copy", () => {
    for (const [language, catalogue] of Object.entries(catalogues)) {
      for (const value of values(catalogue)) {
        expect(value, language).not.toMatch(/\bD-\d{2}\b/);
      }
    }
  });
});

describe("message formatting", () => {
  it("interpolates known placeholders", () => {
    expect(formatMessage("Try again in {seconds}s.", { seconds: 30 })).toBe("Try again in 30s.");
  });

  it("leaves unknown placeholders visible instead of printing undefined", () => {
    expect(formatMessage("Hello {name}", {})).toBe("Hello {name}");
  });

  it("localizes a known error code", () => {
    expect(translateError("fr", "RATE_LIMITED", { seconds: 12 })).toBe(
      "Trop de requêtes. Réessaie dans 12 s.",
    );
  });

  it("uses the generic message for an unknown code", () => {
    expect(translateError("en", "NOT_A_CODE")).toBe(getMessages("en").errors.INTERNAL_ERROR);
  });
});
