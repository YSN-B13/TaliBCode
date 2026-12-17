"use client";

import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import type { Messages } from "@/lib/i18n";
import { translateError } from "@/lib/i18n";
import type { Language } from "@/lib/learning/types";
import {
  errorCodeOf,
  providerMutation,
} from "@/lib/client/provider-api";
import type {
  ChatModelView,
  ProviderCatalogueResponse,
} from "@/lib/providers/types";

function modelLabel(t: Messages, model: ChatModelView): string {
  if (model.costClass === "free") return `${model.label} · ${t.provider.modelFree}`;
  if (model.costClass === "paid") return `${model.label} · ${t.provider.modelPaid}`;
  return `${model.label} · ${t.provider.modelUnknown}`;
}

function fallbackCandidateAllowed(primary: ChatModelView | undefined, candidate: ChatModelView): boolean {
  if (!primary) return false;
  if (candidate.id === primary.id) return false;
  if (primary.costClass === "unknown" || candidate.costClass === "unknown") return false;
  if (primary.costClass === "free" && candidate.costClass !== "free") return false;
  return true;
}

export default function ModelConfigSection({
  catalogue,
  language,
  t,
  onCatalogueChange,
}: {
  catalogue: ProviderCatalogueResponse;
  language: Language;
  t: Messages;
  onCatalogueChange: (catalogue: ProviderCatalogueResponse) => void;
}) {
  const models = catalogue.chatModels;
  const [defaultModelId, setDefaultModelId] = useState(catalogue.config.defaultModelId ?? "");
  const [fallbackEnabled, setFallbackEnabled] = useState(catalogue.config.fallbackEnabled);
  const [fallbackIds, setFallbackIds] = useState<string[]>(catalogue.config.fallbackModelIds);
  const [temperature, setTemperature] = useState(String(catalogue.config.temperature));
  const [maxOutputTokens, setMaxOutputTokens] = useState(String(catalogue.config.maxOutputTokens));
  const [busy, setBusy] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [syncedAt, setSyncedAt] = useState(catalogue.config.updatedAt);
  const [modelQuery, setModelQuery] = useState("");

  // Re-sync the form when a save returns a newer configuration. Adjusting
  // state during render is the React-recommended alternative to an effect.
  if (syncedAt !== catalogue.config.updatedAt) {
    setSyncedAt(catalogue.config.updatedAt);
    setDefaultModelId(catalogue.config.defaultModelId ?? "");
    setFallbackEnabled(catalogue.config.fallbackEnabled);
    setFallbackIds(catalogue.config.fallbackModelIds);
    setTemperature(String(catalogue.config.temperature));
    setMaxOutputTokens(String(catalogue.config.maxOutputTokens));
  }

  const modelById = useMemo(
    () => new Map(models.map((model) => [model.id, model])),
    [models],
  );
  const primary = defaultModelId ? modelById.get(defaultModelId) : undefined;

  const eligibleToAdd = models.filter(
    (model) =>
      !fallbackIds.includes(model.id) && fallbackCandidateAllowed(primary, model),
  );

  const normalisedQuery = modelQuery.trim().toLowerCase();
  const matchesQuery = (model: ChatModelView): boolean =>
    normalisedQuery.length === 0 ||
    `${model.label} ${model.providerName}`.toLowerCase().includes(normalisedQuery);
  // Always keep the current selection visible even when it does not match the
  // filter, so filtering never silently drops the configured default.
  const visibleModels = models.filter(
    (model) => matchesQuery(model) || model.id === defaultModelId,
  );
  const visibleEligibleToAdd = eligibleToAdd.filter(matchesQuery);

  const handleDefaultChange = (nextId: string) => {
    setDefaultModelId(nextId);
    const nextPrimary = nextId ? modelById.get(nextId) : undefined;
    // Drop fallbacks that are no longer valid for the new primary.
    setFallbackIds((current) =>
      current.filter((id) => {
        const candidate = modelById.get(id);
        return candidate ? fallbackCandidateAllowed(nextPrimary, candidate) : false;
      }),
    );
  };

  const move = (index: number, delta: number) => {
    setFallbackIds((current) => {
      const next = [...current];
      const target = index + delta;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setErrorCode(null);
    setSaved(false);
    try {
      const result = await providerMutation("/api/provider/config", "PATCH", {
        defaultModelId: defaultModelId || null,
        fallbackEnabled,
        fallbackModelIds: fallbackIds,
        temperature: Number(temperature),
        maxOutputTokens: Number(maxOutputTokens),
      });
      onCatalogueChange(result.catalogue);
      setSaved(true);
    } catch (error) {
      setErrorCode(errorCodeOf(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="provider-config" aria-label={t.provider.configTitle}>
      <h2>{t.provider.configTitle}</h2>
      <p className="provider-muted">{t.provider.configIntro}</p>
      <p className="provider-note">{t.provider.historyDisclosure}</p>

      {models.length === 0 ? (
        <p className="provider-note">{t.provider.noChatModels}</p>
      ) : (
        <form className="provider-form provider-config-form" onSubmit={submit} aria-busy={busy}>
          <label className="provider-field">
            {t.provider.modelSearchLabel}
            <input
              type="search"
              value={modelQuery}
              placeholder={t.provider.modelSearchPlaceholder}
              onChange={(event) => setModelQuery(event.target.value)}
            />
          </label>
          <label className="provider-field">
            {t.provider.defaultModel}
            <select
              value={defaultModelId}
              onChange={(event) => handleDefaultChange(event.target.value)}
            >
              <option value="">{t.provider.defaultModelNone}</option>
              {visibleModels.map((model) => (
                <option key={model.id} value={model.id}>
                  {modelLabel(t, model)}
                </option>
              ))}
            </select>
          </label>
          {visibleModels.length === 0 && (
            <p className="provider-note">{t.provider.modelSearchNoMatch}</p>
          )}

          <label className="provider-check">
            <input
              type="checkbox"
              checked={fallbackEnabled}
              onChange={(event) => setFallbackEnabled(event.target.checked)}
            />
            {t.provider.fallbackEnabled}
          </label>
          <p className="provider-hint">{t.provider.fallbackHint}</p>

          <div className="provider-fallback-box">
            <h3>{t.provider.fallbacksTitle}</h3>
            {fallbackIds.length === 0 ? (
              <p className="provider-note">{t.provider.fallbacksEmpty}</p>
            ) : (
              <ol className="provider-list provider-fallback-list">
                {fallbackIds.map((id, index) => (
                  <li key={id} className="provider-list-row">
                    <span>{modelById.get(id)?.label ?? id}</span>
                    <span className="provider-actions">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => move(index, -1)}
                      >
                        {t.provider.moveUp}
                      </button>
                      <button
                        type="button"
                        disabled={index === fallbackIds.length - 1}
                        onClick={() => move(index, 1)}
                      >
                        {t.provider.moveDown}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setFallbackIds((current) =>
                            current.filter((candidate) => candidate !== id),
                          )
                        }
                      >
                        {t.provider.removeFallback}
                      </button>
                    </span>
                  </li>
                ))}
              </ol>
            )}
            <label className="provider-field">
              {t.provider.fallbackSelectLabel}
              <select
                value=""
                disabled={visibleEligibleToAdd.length === 0 || fallbackIds.length >= 3}
                onChange={(event) => {
                  const value = event.target.value;
                  if (!value) return;
                  setFallbackIds((current) =>
                    current.includes(value) ? current : [...current, value],
                  );
                }}
              >
                <option value="">{t.provider.addFallback}</option>
                {visibleEligibleToAdd.map((model) => (
                  <option key={model.id} value={model.id}>
                    {modelLabel(t, model)}
                  </option>
                ))}
              </select>
            </label>
            {eligibleToAdd.length > 0 && visibleEligibleToAdd.length === 0 && (
              <p className="provider-hint">{t.provider.modelSearchNoMatch}</p>
            )}
          </div>

          <div className="provider-config-grid">
            <label className="provider-field">
              {t.provider.temperature}
              <input
                type="number"
                min={0}
                max={2}
                step={0.1}
                value={temperature}
                required
                onChange={(event) => setTemperature(event.target.value)}
              />
            </label>
            <label className="provider-field">
              {t.provider.maxOutputTokens}
              <input
                type="number"
                min={64}
                max={8192}
                step={1}
                value={maxOutputTokens}
                required
                onChange={(event) => setMaxOutputTokens(event.target.value)}
              />
            </label>
          </div>

          {errorCode && (
            <p className="provider-error" role="alert">
              {translateError(language, errorCode)}
            </p>
          )}
          {saved && <p className="provider-notice" role="status">{t.provider.configSaved}</p>}

          <div className="provider-actions">
            <button type="submit" className="primary" disabled={busy}>
              {busy ? t.provider.saving : t.provider.saveConfig}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
