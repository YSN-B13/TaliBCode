import type { Language } from "@/lib/learning/types";
import { isLanguage } from "@/lib/learning/types";
import { en, type Messages } from "./messages/en";
import { fr } from "./messages/fr";

export type { Messages };

export const LOCALE_COOKIE = "talib_lang";
export const DEFAULT_LANGUAGE: Language = "en";

export const catalogues: Record<Language, Messages> = { en, fr };

export function getMessages(language: Language): Messages {
  return catalogues[language] ?? catalogues[DEFAULT_LANGUAGE];
}

/** Reads the locale preference; anything unknown falls back to English. */
export function parseLanguage(value: unknown): Language {
  return isLanguage(value) ? value : DEFAULT_LANGUAGE;
}

/**
 * Minimal interpolation for catalogue strings. Unknown placeholders are left
 * untouched rather than rendered as `undefined`.
 */
export function formatMessage(template: string, values: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : match,
  );
}

export function translateError(
  language: Language,
  code: string,
  values: Record<string, string | number> = {},
): string {
  const errors = getMessages(language).errors as Record<string, string | undefined>;
  return formatMessage(errors[code] ?? getMessages(language).errors.INTERNAL_ERROR, values);
}

/** Flattened dotted keys, used by the catalogue parity test. */
export function flattenKeys(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, child]) =>
    flattenKeys(child, prefix ? `${prefix}.${key}` : key),
  );
}
