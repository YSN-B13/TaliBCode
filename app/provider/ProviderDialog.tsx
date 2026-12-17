"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { Messages } from "@/lib/i18n";
import { formatMessage, translateError } from "@/lib/i18n";
import type { Language } from "@/lib/learning/types";
import {
  errorCodeOf,
  providerMutation,
  type ProviderMutationResponse,
} from "@/lib/client/provider-api";
import type {
  CostClass,
  ProviderCatalogueResponse,
  ProviderConnectionView,
  ProviderDefinition,
  ProviderField,
} from "@/lib/providers/types";

export interface ProviderDialogProps {
  provider: ProviderDefinition;
  catalogue: ProviderCatalogueResponse;
  language: Language;
  t: Messages;
  onClose: () => void;
  onCatalogueChange: (catalogue: ProviderCatalogueResponse) => void;
}

type ProviderSummaryMessageKey =
  | "summaryOpenaiCompatibleCloud"
  | "summaryNativeCloud"
  | "summaryOauthPlanned"
  | "summaryLocalInference"
  | "summaryCustomEndpoint"
  | "summaryMockProvider";

export const PROVIDER_SUMMARY_KEYS: Record<
  ProviderDefinition["summaryKey"],
  ProviderSummaryMessageKey
> = {
  openaiCompatibleCloud: "summaryOpenaiCompatibleCloud",
  nativeCloud: "summaryNativeCloud",
  oauthPlanned: "summaryOauthPlanned",
  localInference: "summaryLocalInference",
  customEndpoint: "summaryCustomEndpoint",
  mockProvider: "summaryMockProvider",
};

export function statusLabel(t: Messages, status: ProviderDefinition["status"]): string {
  switch (status) {
    case "available":
      return t.provider.statusAvailable;
    case "experimental":
      return t.provider.statusExperimental;
    case "planned":
      return t.provider.statusPlanned;
    default:
      return t.provider.statusUnavailable;
  }
}

export function connectionStatusLabel(
  t: Messages,
  status: ProviderConnectionView["status"],
): string {
  switch (status) {
    case "mock-verified":
      return t.provider.connectionMockVerified;
    case "invalid":
      return t.provider.connectionInvalid;
    case "rate-limited":
      return t.provider.connectionRateLimited;
    case "unavailable":
      return t.provider.connectionUnavailable;
    case "disconnected":
      return t.provider.connectionDisconnected;
    default:
      return t.provider.connectionUnverified;
  }
}

export function connectionLifecycleLabel(
  t: Messages,
  lifecycle: ProviderConnectionView["lifecycle"],
): string {
  switch (lifecycle) {
    case "mock-verified":
      return t.provider.lifecycleMockVerified;
    case "live-verified":
      return t.provider.lifecycleLiveVerified;
    case "connection-error":
      return t.provider.lifecycleConnectionError;
    case "disconnected":
      return t.provider.lifecycleDisconnected;
    default:
      return t.provider.lifecycleConfigured;
  }
}

export function categoryLabel(t: Messages, category: ProviderDefinition["category"]): string {
  switch (category) {
    case "cloud":
      return t.provider.categoryCloud;
    case "oauth":
      return t.provider.categoryOauth;
    case "local":
      return t.provider.categoryLocal;
    default:
      return t.provider.categoryCustom;
  }
}

export function costLabel(t: Messages, cost: CostClass): string {
  switch (cost) {
    case "free":
      return t.provider.modelFree;
    case "paid":
      return t.provider.modelPaid;
    default:
      return t.provider.modelUnknown;
  }
}

export function fieldLabel(t: Messages, field: ProviderField): string {
  const labels = t.provider.fieldLabels as Record<string, string | undefined>;
  return labels[field.key] ?? field.key;
}

function formatDate(timestamp: number, language: Language): string {
  return new Date(timestamp).toLocaleString(language === "fr" ? "fr-FR" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function requiresSecret(definition: ProviderDefinition): boolean {
  return definition.authMethods.includes("api-key");
}

export default function ProviderDialog({
  provider,
  catalogue,
  language,
  t,
  onClose,
  onCatalogueChange,
}: ProviderDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const connections = catalogue.connections.filter(
    (connection) => connection.providerId === provider.id,
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const close = () => {
    const dialog = dialogRef.current;
    if (dialog?.open) dialog.close();
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      className="provider-dialog"
      aria-labelledby={titleId}
      onClose={onClose}
    >
      <div className="provider-dialog-head">
        <div>
          <p className="eyebrow">{categoryLabel(t, provider.category)}</p>
          <h2 id={titleId}>
            {formatMessage(
              connections.length > 0 ? t.provider.modalTitleManage : t.provider.modalTitleNew,
              { name: provider.name },
            )}
          </h2>
        </div>
        <button type="button" onClick={close}>
          {t.provider.close}
        </button>
      </div>

      <p className="provider-muted">{t.provider[PROVIDER_SUMMARY_KEYS[provider.summaryKey]]}</p>

      <section className="provider-dialog-section" aria-label={t.provider.limitations}>
        <div className="provider-badges">
          <span className={`provider-status provider-status-${provider.status}`}>
            {statusLabel(t, provider.status)}
          </span>
          {provider.mockOnly && <span className="provider-tag">{t.provider.mockOnly}</span>}
          {provider.authMethods.includes("oauth") && (
            <span className="provider-tag">{t.provider.categoryOauth}</span>
          )}
        </div>
        {provider.authMethods.includes("oauth") && (
          <p className="provider-note">{t.provider.oauthPlanned}</p>
        )}
        <p className="provider-note">{t.provider.mockNotice}</p>
        <p className="provider-note">{t.provider.encryptedNotice}</p>
        <ul className="provider-limitations">
          {provider.limitations.map((limitation) => (
            <li key={limitation}>{limitation}</li>
          ))}
        </ul>
        <div className="provider-links">
          {provider.docsUrl && (
            <a href={provider.docsUrl} target="_blank" rel="noreferrer noopener">
              {t.provider.docs}
            </a>
          )}
          {provider.website && (
            <a href={provider.website} target="_blank" rel="noreferrer noopener">
              {provider.website.replace(/^https?:\/\//, "")}
            </a>
          )}
        </div>
      </section>

      {connections.length > 0 && (
        <section className="provider-dialog-section" aria-label={t.provider.existingConnections}>
          <h3>{t.provider.existingConnections}</h3>
          <div className="provider-connection-list">
            {connections.map((connection) => (
              <ConnectionCard
                key={`${connection.id}:${connection.updatedAt}`}
                connection={connection}
                provider={provider}
                language={language}
                t={t}
                onCatalogueChange={onCatalogueChange}
              />
            ))}
          </div>
        </section>
      )}

      <section className="provider-dialog-section">
        <h3>
          {connections.length === 0 ? t.provider.connect : t.provider.addAnotherConnection}
        </h3>
        {connections.length > 0 ? (
          <details className="provider-disclosure">
            <summary>{t.provider.addAnotherConnection}</summary>
            <ConnectionForm
              provider={provider}
              language={language}
              t={t}
              onCatalogueChange={onCatalogueChange}
            />
          </details>
        ) : (
          <ConnectionForm
            provider={provider}
            language={language}
            t={t}
            onCatalogueChange={onCatalogueChange}
          />
        )}
      </section>
    </dialog>
  );
}

function ConnectionForm({
  provider,
  language,
  t,
  onCatalogueChange,
}: {
  provider: ProviderDefinition;
  language: Language;
  t: Messages;
  onCatalogueChange: (catalogue: ProviderCatalogueResponse) => void;
}) {
  const [label, setLabel] = useState("");
  const [credentialLabel, setCredentialLabel] = useState("");
  const [secret, setSecret] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const secretRequired = requiresSecret(provider);
  const editableFields = provider.fields.filter((field) => field.key !== "apiKey");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setErrorCode(null);
    try {
      const result = await providerMutation("/api/provider/connections", "POST", {
        providerId: provider.id,
        label,
        fields,
        ...(secretRequired
          ? { credential: { label: credentialLabel || "Primary", secret } }
          : {}),
      });
      onCatalogueChange(result.catalogue);
      setLabel("");
      setCredentialLabel("");
      setSecret("");
      setFields({});
    } catch (error) {
      setErrorCode(errorCodeOf(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="provider-form" onSubmit={submit}>
      <p className="provider-note">{t.provider.createHint}</p>
      <label className="provider-field">
        {t.provider.connectionLabel}
        <input
          type="text"
          value={label}
          maxLength={80}
          placeholder={t.provider.connectionLabelPlaceholder}
          onChange={(event) => setLabel(event.target.value)}
        />
      </label>

      {editableFields.map((field) => (
        <label className="provider-field" key={field.key}>
          {fieldLabel(t, field)}
          {field.required ? " *" : ""}
          <input
            type={field.type === "url" ? "url" : "text"}
            value={fields[field.key] ?? ""}
            required={field.required}
            maxLength={field.maxLength}
            placeholder={field.placeholder}
            onChange={(event) =>
              setFields((current) => ({ ...current, [field.key]: event.target.value }))
            }
          />
        </label>
      ))}

      {secretRequired && (
        <>
          <label className="provider-field">
            {t.provider.credentialLabel}
            <input
              type="text"
              value={credentialLabel}
              maxLength={60}
              onChange={(event) => setCredentialLabel(event.target.value)}
            />
          </label>
          <label className="provider-field">
            {t.provider.fieldLabels.apiKey} *
            <input
              type="password"
              value={secret}
              required
              maxLength={512}
              autoComplete="off"
              onChange={(event) => setSecret(event.target.value)}
            />
            <span className="provider-hint">{t.provider.fieldApiKeyHint}</span>
          </label>
        </>
      )}

      {errorCode && (
        <p className="provider-error" role="alert">
          {translateError(language, errorCode)}
        </p>
      )}
      <div className="provider-actions">
        <button type="submit" className="primary" disabled={busy}>
          {busy ? t.provider.working : t.provider.createConnection}
        </button>
      </div>
    </form>
  );
}

function ConnectionCard({
  connection,
  provider,
  language,
  t,
  onCatalogueChange,
}: {
  connection: ProviderConnectionView;
  provider: ProviderDefinition;
  language: Language;
  t: Messages;
  onCatalogueChange: (catalogue: ProviderCatalogueResponse) => void;
}) {
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const secretRequired = requiresSecret(provider);
  const editableFields = provider.fields.filter((field) => field.key !== "apiKey");

  const runAction = async (
    key: string,
    body: Record<string, unknown>,
    success?: (result: ProviderMutationResponse) => void,
  ) => {
    if (busyAction) return;
    setBusyAction(key);
    setErrorCode(null);
    try {
      const result = await providerMutation(
        `/api/provider/connections/${connection.id}/actions`,
        "POST",
        body,
      );
      onCatalogueChange(result.catalogue);
      success?.(result);
    } catch (error) {
      setErrorCode(errorCodeOf(error));
    } finally {
      setBusyAction(null);
    }
  };

  const updateFields = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busyAction) return;
    const form = new FormData(event.currentTarget);
    const fields: Record<string, string> = {};
    for (const field of editableFields) {
      const value = form.get(`field:${field.key}`);
      if (typeof value === "string") fields[field.key] = value;
    }
    const label = form.get("connectionLabel");
    setBusyAction("update");
    setErrorCode(null);
    try {
      const result = await providerMutation(
        `/api/provider/connections/${connection.id}`,
        "PATCH",
        { label: typeof label === "string" ? label : connection.label, fields },
      );
      onCatalogueChange(result.catalogue);
    } catch (error) {
      setErrorCode(errorCodeOf(error));
    } finally {
      setBusyAction(null);
    }
  };

  const deleteConnection = async () => {
    if (busyAction) return;
    setBusyAction("delete");
    setErrorCode(null);
    try {
      const result = await providerMutation(
        `/api/provider/connections/${connection.id}`,
        "DELETE",
      );
      onCatalogueChange(result.catalogue);
    } catch (error) {
      setErrorCode(errorCodeOf(error));
      setBusyAction(null);
    }
  };

  return (
    <article className="provider-connection">
      <header className="provider-connection-head">
        <div>
          <h4>{connection.label}</h4>
          <p className="provider-meta">
            <span className={`provider-status provider-status-${connection.status}`}>
              {connectionStatusLabel(t, connection.status)}
            </span>
            {connection.verifiedAt !== undefined && (
              <span>
                {formatMessage(t.provider.connectionVerifiedAt, {
                  date: formatDate(connection.verifiedAt, language),
                })}
              </span>
            )}
          </p>
          {connection.lastErrorCode && (
            <p className="provider-error" role="status">
              {formatMessage(t.provider.connectionError, {
                code: translateError(language, connection.lastErrorCode),
              })}
            </p>
          )}
        </div>
        <div className="provider-actions">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void runAction("test", { action: "test" })}
          >
            {busyAction === "test" ? t.provider.working : t.provider.testConnection}
          </button>
          {provider.supportsModelDiscovery && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void runAction("discover", { action: "discover" })}
            >
              {busyAction === "discover" ? t.provider.working : t.provider.discoverModels}
            </button>
          )}
        </div>
      </header>

      {!provider.supportsModelDiscovery && (
        <p className="provider-note">{t.provider.discoveryUnsupported}</p>
      )}

      {errorCode && (
        <p className="provider-error" role="alert">
          {translateError(language, errorCode)}
        </p>
      )}

      <details className="provider-disclosure">
        <summary>{t.provider.editConnectionTitle}</summary>
        <form className="provider-form" onSubmit={updateFields}>
          <label className="provider-field">
            {t.provider.connectionLabel}
            <input
              type="text"
              name="connectionLabel"
              defaultValue={connection.label}
              maxLength={80}
            />
          </label>
          {editableFields.map((field) => (
            <label className="provider-field" key={field.key}>
              {fieldLabel(t, field)}
              <input
                type={field.type === "url" ? "url" : "text"}
                name={`field:${field.key}`}
                required={field.required}
                defaultValue={connection.fields[field.key] ?? ""}
                maxLength={field.maxLength}
                placeholder={field.placeholder}
              />
            </label>
          ))}
          <div className="provider-actions">
            <button type="submit" disabled={busyAction !== null}>
              {t.provider.saveConnection}
            </button>
          </div>
        </form>
      </details>

      <section className="provider-subsection" aria-label={t.provider.credentialsTitle}>
        <h4>{t.provider.credentialsTitle}</h4>
        <p className="provider-hint">{t.provider.credentialsHint}</p>
        {connection.credentials.length === 0 ? (
          <p className="provider-note">{t.provider.connectionDisconnected}</p>
        ) : (
          <ul className="provider-list">
            {connection.credentials.map((credential) => (
              <li key={credential.id} className="provider-list-row">
                <span>
                  <strong>{credential.label}</strong>{" "}
                  <code>{credential.maskedHint}</code>{" "}
                  {credential.id === connection.activeCredentialId && (
                    <span className="provider-tag">{t.provider.activeCredential}</span>
                  )}
                </span>
                <span className="provider-actions">
                  {credential.id !== connection.activeCredentialId && (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() =>
                        void runAction("select", {
                          action: "select-credential",
                          credentialId: credential.id,
                        })
                      }
                    >
                      {t.provider.makeActive}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      void runAction("credential-delete", {
                        action: "delete-credential",
                        credentialId: credential.id,
                      })
                    }
                  >
                    {t.provider.deleteCredential}
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}

        {secretRequired && (
          <details className="provider-disclosure">
            <summary>{t.provider.addCredentialTitle}</summary>
            <AddCredentialForm
              t={t}
              busy={busyAction !== null}
              onSubmit={(payload) => runAction("credential-add", payload)}
            />
          </details>
        )}
      </section>

      <section className="provider-subsection" aria-label={t.provider.modelsTitle}>
        <h4>{t.provider.modelsTitle}</h4>
        {connection.models.length === 0 ? (
          <p className="provider-note">{t.provider.modelsEmpty}</p>
        ) : (
          <ul className="provider-list">
            {connection.models.map((model) => (
              <li key={model.id} className="provider-list-row">
                <span className="provider-model-info">
                  <strong>{model.displayName}</strong>{" "}
                  <span className="provider-tag">{costLabel(t, model.costClass)}</span>{" "}
                  <span className="provider-tag">
                    {model.source === "manual" ? t.provider.modelManual : t.provider.modelDiscovered}
                  </span>{" "}
                  {model.mockVerified && (
                    <span className="provider-tag">{t.provider.modelVerifiedMock}</span>
                  )}
                  <code className="provider-reference">{model.reference}</code>
                </span>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    void runAction("model-remove", {
                      action: "remove-model",
                      modelId: model.id,
                    })
                  }
                >
                  {t.provider.removeModel}
                </button>
              </li>
            ))}
          </ul>
        )}

        <details className="provider-disclosure">
          <summary>{t.provider.addModelTitle}</summary>
          <AddModelForm
            t={t}
            busy={busyAction !== null}
            onSubmit={(payload) => runAction("model-add", payload)}
          />
        </details>
      </section>

      <footer className="provider-connection-foot">
        {confirmDelete ? (
          <div className="provider-actions">
            <span className="provider-error">{t.provider.confirmDeleteConnection}</span>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void deleteConnection()}
            >
              {t.provider.confirmDelete}
            </button>
            <button type="button" onClick={() => setConfirmDelete(false)}>
              {t.provider.cancel}
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmDelete(true)}>
            {t.provider.deleteConnection}
          </button>
        )}
      </footer>
    </article>
  );
}

function AddCredentialForm({
  t,
  busy,
  onSubmit,
}: {
  t: Messages;
  busy: boolean;
  onSubmit: (payload: Record<string, unknown>) => void | Promise<void>;
}) {
  const [label, setLabel] = useState("");
  const [secret, setSecret] = useState("");
  const [replaceActive, setReplaceActive] = useState(false);

  return (
    <form
      className="provider-form"
      onSubmit={(event) => {
        event.preventDefault();
        void onSubmit({ action: "add-credential", label, secret, replaceActive });
        setLabel("");
        setSecret("");
        setReplaceActive(false);
      }}
    >
      <label className="provider-field">
        {t.provider.credentialLabel}
        <input
          type="text"
          value={label}
          maxLength={60}
          onChange={(event) => setLabel(event.target.value)}
        />
      </label>
      <label className="provider-field">
        {t.provider.fieldLabels.apiKey} *
        <input
          type="password"
          value={secret}
          required
          maxLength={512}
          autoComplete="off"
          onChange={(event) => setSecret(event.target.value)}
        />
        <span className="provider-hint">{t.provider.fieldApiKeyHint}</span>
      </label>
      <label className="provider-check">
        <input
          type="checkbox"
          checked={replaceActive}
          onChange={(event) => setReplaceActive(event.target.checked)}
        />
        {t.provider.replaceActive}
      </label>
      <div className="provider-actions">
        <button type="submit" disabled={busy}>
          {busy ? t.provider.working : t.provider.addCredential}
        </button>
      </div>
    </form>
  );
}

function AddModelForm({
  t,
  busy,
  onSubmit,
}: {
  t: Messages;
  busy: boolean;
  onSubmit: (payload: Record<string, unknown>) => void | Promise<void>;
}) {
  const [reference, setReference] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [costClass, setCostClass] = useState<CostClass>("unknown");
  const [contextWindow, setContextWindow] = useState("");
  const [maxOutputTokens, setMaxOutputTokens] = useState("");

  return (
    <form
      className="provider-form"
      onSubmit={(event) => {
        event.preventDefault();
        const payload: Record<string, unknown> = {
          action: "add-model",
          reference,
          displayName,
          costClass,
        };
        if (contextWindow.trim()) payload.contextWindow = Number(contextWindow);
        if (maxOutputTokens.trim()) payload.maxOutputTokens = Number(maxOutputTokens);
        void onSubmit(payload);
        setReference("");
        setDisplayName("");
        setCostClass("unknown");
        setContextWindow("");
        setMaxOutputTokens("");
      }}
    >
      <label className="provider-field">
        {t.provider.modelReference} *
        <input
          type="text"
          value={reference}
          required
          maxLength={180}
          onChange={(event) => setReference(event.target.value)}
        />
        <span className="provider-hint">{t.provider.modelReferenceHint}</span>
      </label>
      <label className="provider-field">
        {t.provider.modelDisplayName}
        <input
          type="text"
          value={displayName}
          maxLength={120}
          onChange={(event) => setDisplayName(event.target.value)}
        />
      </label>
      <label className="provider-field">
        {t.provider.modelCostClass}
        <select
          value={costClass}
          onChange={(event) => setCostClass(event.target.value as CostClass)}
        >
          <option value="unknown">{costLabel(t, "unknown")}</option>
          <option value="free">{costLabel(t, "free")}</option>
          <option value="paid">{costLabel(t, "paid")}</option>
        </select>
      </label>
      <label className="provider-field">
        {t.provider.modelContextWindow}
        <input
          type="number"
          min={1}
          value={contextWindow}
          onChange={(event) => setContextWindow(event.target.value)}
        />
      </label>
      <label className="provider-field">
        {t.provider.modelMaxOutput}
        <input
          type="number"
          min={1}
          value={maxOutputTokens}
          onChange={(event) => setMaxOutputTokens(event.target.value)}
        />
      </label>
      <div className="provider-actions">
        <button type="submit" disabled={busy}>
          {busy ? t.provider.working : t.provider.addModel}
        </button>
      </div>
    </form>
  );
}
