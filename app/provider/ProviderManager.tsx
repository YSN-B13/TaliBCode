"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Messages } from "@/lib/i18n";
import { LOCALE_COOKIE, formatMessage, getMessages, translateError } from "@/lib/i18n";
import type { Language } from "@/lib/learning/types";
import { errorCodeOf, getProviderCatalogue } from "@/lib/client/provider-api";
import type {
  ProviderCatalogueResponse,
  ProviderCategory,
} from "@/lib/providers/types";
import ProviderDialog, {
  PROVIDER_SUMMARY_KEYS as SUMMARY_KEYS,
  categoryLabel,
  connectionLifecycleLabel,
  statusLabel,
} from "./ProviderDialog";
import ModelConfigSection from "./ModelConfigSection";

type CategoryFilter = "all" | ProviderCategory;

const CATEGORY_FILTERS: CategoryFilter[] = ["all", "cloud", "oauth", "local", "custom"];

function filterLabel(t: Messages, category: CategoryFilter): string {
  switch (category) {
    case "cloud":
      return t.provider.filterCloud;
    case "oauth":
      return t.provider.filterOauth;
    case "local":
      return t.provider.filterLocal;
    case "custom":
      return t.provider.filterCustom;
    default:
      return t.provider.filterAll;
  }
}

export default function ProviderManager({ initialLanguage }: { initialLanguage: Language }) {
  const [language, setLanguage] = useState<Language>(initialLanguage);
  const [catalogue, setCatalogue] = useState<ProviderCatalogueResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadErrorCode, setLoadErrorCode] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [activeProviderId, setActiveProviderId] = useState<string | null>(null);

  const t = getMessages(language);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    document.cookie = `${LOCALE_COOKIE}=${language}; Path=/; Max-Age=31536000; SameSite=Lax`;
  }, [language]);

  useEffect(() => {
    let cancelled = false;
    getProviderCatalogue()
      .then((result) => {
        if (!cancelled) {
          setCatalogue(result);
          setLoading(false);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoadErrorCode(errorCodeOf(error));
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    if (!catalogue) return [];
    const needle = query.trim().toLowerCase();
    return catalogue.providers.filter((provider) => {
      if (category !== "all" && provider.category !== category) return false;
      if (!needle) return true;
      const summary = t.provider[SUMMARY_KEYS[provider.summaryKey]];
      const haystack = [
        provider.name,
        provider.id,
        provider.category,
        summary,
        statusLabel(t, provider.status),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [catalogue, query, category, t]);

  const activeProvider = catalogue?.providers.find(
    (provider) => provider.id === activeProviderId,
  );

  return (
    <div className="wrap provider-page">
      <header className="provider-page-head">
        <div>
          <p className="eyebrow">{t.app.studio}</p>
          <h1>{t.provider.title}</h1>
          <p className="provider-lead">{t.provider.intro}</p>
        </div>
        <div className="provider-page-actions">
          <label className="provider-field provider-language">
            {t.provider.languageLabel}
            <select
              value={language}
              onChange={(event) => setLanguage(event.target.value === "fr" ? "fr" : "en")}
            >
              <option value="en">{t.chat.languageEn}</option>
              <option value="fr">{t.chat.languageFr}</option>
            </select>
          </label>
          <Link href="/chat">{t.provider.back}</Link>
        </div>
      </header>

      {catalogue && (
        <section className="provider-diagnostics" aria-label={t.provider.diagnosticsTitle}>
          <h2>{t.provider.diagnosticsTitle}</h2>
          <ul className="provider-diagnostics-essential">
            <li>
              {t.provider.diagnosticsLive.replace("{value}", t.provider.valueDisabled)}
            </li>
            <li>
              {t.provider.diagnosticsVerification.replace("{value}", t.provider.valueMock)}
            </li>
          </ul>
          <p className="provider-note">{t.provider.mockNotice}</p>
          <details className="provider-disclosure">
            <summary>{t.provider.diagnosticsDetails}</summary>
            <ul>
              <li>
                {t.provider.diagnosticsStorage.replace("{value}", t.provider.valueMemory)}
              </li>
              <li>
                {t.provider.diagnosticsEncryption.replace(
                  "{value}",
                  catalogue.diagnostics.credentialEncryption === "env"
                    ? t.provider.valueEnv
                    : t.provider.valueEphemeral,
                )}
              </li>
              <li>
                {formatMessage(t.provider.diagnosticsCatalogue, {
                  version: catalogue.catalogueVersion,
                })}
              </li>
            </ul>
          </details>
        </section>
      )}

      {catalogue && (
        <section className="provider-connected" aria-label={t.provider.connectedTitle}>
          <h2>{t.provider.connectedTitle}</h2>
          {catalogue.connections.length === 0 ? (
            <p className="provider-note">{t.provider.connectedEmpty}</p>
          ) : (
            <ul className="provider-connected-list">
              {catalogue.connections.map((connection) => (
                <li key={connection.id} className="provider-connected-row">
                  <div className="provider-connected-info">
                    <strong>{connection.providerName}</strong>{" "}
                    <span className="provider-muted">{connection.label}</span>
                    <p className="provider-meta">
                      <span
                        className={`provider-status provider-status-${connection.lifecycle}`}
                      >
                        {connectionLifecycleLabel(t, connection.lifecycle)}
                      </span>
                      <span className="provider-tag">
                        {formatMessage(t.provider.connectedModels, {
                          count: String(connection.models.length),
                        })}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveProviderId(connection.providerId)}
                  >
                    {t.provider.connectedManage}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="provider-catalogue" aria-label={t.provider.title}>
        <div className="provider-filters">
          <label className="provider-field">
            {t.provider.searchLabel}
            <input
              type="search"
              value={query}
              placeholder={t.provider.searchPlaceholder}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <div className="provider-filter-row" role="group" aria-label={t.provider.filterLabel}>
            {CATEGORY_FILTERS.map((filter) => (
              <button
                key={filter}
                type="button"
                aria-pressed={category === filter}
                className={category === filter ? "provider-filter-active" : undefined}
                onClick={() => setCategory(filter)}
              >
                {filterLabel(t, filter)}
              </button>
            ))}
          </div>
        </div>

        {loading && <p className="provider-note">{t.provider.loading}</p>}
        {loadErrorCode && (
          <div className="provider-error" role="alert">
            <p>
              {t.provider.loadFailed} {translateError(language, loadErrorCode)}
            </p>
            <button type="button" onClick={() => window.location.reload()}>
              {t.chat.retry}
            </button>
          </div>
        )}

        {!loading && catalogue && filtered.length === 0 && (
          <p className="provider-note">{t.provider.noProviders}</p>
        )}

        {!loading && catalogue && filtered.length > 0 && (
          <div className="provider-grid">
            {filtered.map((provider) => {
              const connections = catalogue.connections.filter(
                (connection) => connection.providerId === provider.id,
              );
              const configurable =
                provider.status !== "planned" &&
                provider.status !== "unavailable" &&
                provider.protocol !== "none";
              const summary = t.provider[SUMMARY_KEYS[provider.summaryKey]];
              return (
                <article key={provider.id} className="provider-card">
                  <header className="provider-card-head">
                    <h3>{provider.name}</h3>
                    <span className={`provider-status provider-status-${provider.status}`}>
                      {statusLabel(t, provider.status)}
                    </span>
                  </header>
                  <p className="provider-meta">
                    <span className="provider-tag">{categoryLabel(t, provider.category)}</span>
                    {provider.mockOnly && (
                      <span className="provider-tag">{t.provider.mockOnly}</span>
                    )}
                    {connections.length > 0 && (
                      <span className="provider-tag">
                        {t.provider.savedConnections.replace(
                          "{count}",
                          String(connections.length),
                        )}
                      </span>
                    )}
                  </p>
                  <p className="provider-muted">{summary}</p>
                  <div className="provider-actions">
                    <button
                      type="button"
                      className={configurable ? "primary" : undefined}
                      disabled={!configurable}
                      onClick={() => setActiveProviderId(provider.id)}
                    >
                      {configurable
                        ? connections.length > 0
                          ? t.provider.manage
                          : t.provider.connect
                        : t.provider.locked}
                    </button>
                    {provider.docsUrl && (
                      <a href={provider.docsUrl} target="_blank" rel="noreferrer noopener">
                        {t.provider.docs}
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {catalogue && (
        <ModelConfigSection
          catalogue={catalogue}
          language={language}
          t={t}
          onCatalogueChange={setCatalogue}
        />
      )}

      {activeProvider && catalogue && (
        <ProviderDialog
          key={activeProvider.id}
          provider={activeProvider}
          catalogue={catalogue}
          language={language}
          t={t}
          onClose={() => setActiveProviderId(null)}
          onCatalogueChange={setCatalogue}
        />
      )}
    </div>
  );
}
