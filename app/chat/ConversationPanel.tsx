"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useConversation } from "@/lib/client/use-conversation";
import { getProviderCatalogue } from "@/lib/client/provider-api";
import { DEFAULT_MODEL_ID, MODEL_CATALOGUE, findModel } from "@/lib/config/models";
import { formatMessage, getMessages, translateError } from "@/lib/i18n";
import type { AssistanceMode, Language } from "@/lib/learning/types";
import { CONTEXT_LIMITS, POLICY_VERSION } from "@/lib/learning/version";
import type { ChatModelView } from "@/lib/providers/types";
import MessageBody from "./MessageBody";

export interface ConversationPanelProps {
  exerciseId: string;
  exerciseTitle: string;
  language: Language;
  /** True only when the deterministic in-repo simulator is serving replies. */
  simulated: boolean;
  /** Developer-only simulation controls are never rendered in production. */
  showDeveloperTools: boolean;
  onLanguageChange: (language: Language) => void;
}

const PROPOSED_DEFAULT_MODE: AssistanceMode = "learning";

export default function ConversationPanel({
  exerciseId,
  exerciseTitle,
  language,
  simulated,
  showDeveloperTools,
  onLanguageChange,
}: ConversationPanelProps) {
  const t = getMessages(language);
  const idPrefix = useId();
  const [mode, setMode] = useState<AssistanceMode>(PROPOSED_DEFAULT_MODE);
  const [modelId, setModelId] = useState<string>(DEFAULT_MODEL_ID);
  const [providerModels, setProviderModels] = useState<ChatModelView[]>([]);
  const modelTouchedRef = useRef(false);
  const [draft, setDraft] = useState("");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const transcriptRef = useRef<HTMLDivElement>(null);

  const { messages, busy, error, notice, send, stop, retry, clear, dismissError } = useConversation({
    mode,
    language,
    modelId,
    exerciseId,
  });

  useEffect(() => {
    let cancelled = false;
    getProviderCatalogue()
      .then((catalogue) => {
        if (cancelled) return;
        setProviderModels(catalogue.chatModels);
        if (!modelTouchedRef.current && catalogue.config.defaultModelId) {
          const exists = catalogue.chatModels.some(
            (model) => model.id === catalogue.config.defaultModelId,
          );
          if (exists) setModelId(catalogue.config.defaultModelId as string);
        }
      })
      .catch(() => {
        // The provider catalogue is optional for the chat workspace; the
        // static simulator catalogue remains available if it cannot load.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const container = transcriptRef.current;
    if (container) container.scrollTop = container.scrollHeight;
  }, [messages]);

  const characterLimit = CONTEXT_LIMITS.maxMessageChars;
  const selectedModel = findModel(modelId);
  const selectedProviderModel = providerModels.find((model) => model.id === modelId);
  const selectedLaneLabel = selectedProviderModel
    ? selectedProviderModel.costClass === "paid"
      ? t.chat.lanePaid
      : t.chat.laneFree
    : selectedModel?.lane === "paid"
      ? t.chat.lanePaid
      : t.chat.laneFree;
  const selectedModelLabel = selectedProviderModel
    ? selectedProviderModel.label
    : t.models[selectedModel?.labelKey ?? "freeFast"].label;
  const lastMeta = [...messages].reverse().find((message) => message.meta)?.meta;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft.trim() || busy) return;
    const text = draft;
    setDraft("");
    void send(text);
  };

  return (
    <section className="chat-panel" aria-labelledby={`${idPrefix}-title`}>
      <header className="chat-heading">
        <div>
          <p className="eyebrow">
            <span className={`chat-badge${simulated ? "" : " chat-badge-live"}`}>
              {simulated ? t.chat.simulatedBadge : t.chat.liveBadge}
            </span>
          </p>
          <h2 id={`${idPrefix}-title`}>{t.chat.panelTitle}</h2>
          <p className="chat-hint">{t.chat.panelIntro}</p>
        </div>
      </header>

      <div className="chat-controls">
        <fieldset className="chat-fieldset">
          <legend>{t.chat.modeLegend}</legend>
          <div className="chat-radio-row">
            <label>
              <input
                type="radio"
                name={`${idPrefix}-mode`}
                value="learning"
                checked={mode === "learning"}
                onChange={() => setMode("learning")}
              />
              {t.chat.modeLearning}
            </label>
            <label>
              <input
                type="radio"
                name={`${idPrefix}-mode`}
                value="execution"
                checked={mode === "execution"}
                onChange={() => setMode("execution")}
              />
              {t.chat.modeExecution}
            </label>
          </div>
          <p className="chat-hint">
            {mode === "learning" ? t.chat.modeLearningHint : t.chat.modeExecutionHint}
          </p>
          <p className="chat-hint chat-hint-subtle">{t.chat.modeSwitchHint}</p>
        </fieldset>

        <div className="chat-selects">
          <label className="chat-field" htmlFor={`${idPrefix}-language`}>
            {t.chat.languageLabel}
            <select
              id={`${idPrefix}-language`}
              value={language}
              onChange={(event) => onLanguageChange(event.target.value === "fr" ? "fr" : "en")}
            >
              <option value="en">{t.chat.languageEn}</option>
              <option value="fr">{t.chat.languageFr}</option>
            </select>
          </label>

          <label className="chat-field" htmlFor={`${idPrefix}-model`}>
            {t.chat.modelLabel}
            <select
              id={`${idPrefix}-model`}
              value={modelId}
              onChange={(event) => {
                modelTouchedRef.current = true;
                setModelId(event.target.value);
              }}
            >
              {MODEL_CATALOGUE.map((model) => (
                <option key={model.id} value={model.id} disabled={!model.available}>
                  {t.models[model.labelKey].label}
                  {model.available ? "" : ` — ${t.chat.modelPaidUnavailable}`}
                </option>
              ))}
              {providerModels.length > 0 && (
                <optgroup label={t.chat.providerModelGroup}>
                  {providerModels.map((model) => (
                    <option key={model.id} value={model.id}>
                      {model.label} ·{" "}
                      {model.costClass === "paid" ? t.chat.lanePaid : t.chat.laneFree}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            <Link href="/provider">{t.chat.manageProviders}</Link>
          </label>
        </div>
      </div>

      <p className="chat-hint">{t.chat.modelFreeNote}</p>
      {providerModels.length > 0 && (
        <p className="chat-note">{t.chat.providerHistoryNote}</p>
      )}

      <div
        className="chat-transcript"
        ref={transcriptRef}
        tabIndex={0}
        role="region"
        aria-label={t.chat.transcriptLabel}
      >
        {messages.length === 0 ? (
          <p className="chat-empty">{t.chat.emptyState}</p>
        ) : (
          <ol className="chat-list">
            {messages.map((message) => {
              const model = message.meta ? findModel(message.meta.modelId) : undefined;
              const answeredId = message.meta?.answeredByModelId ?? message.meta?.modelId;
              const answeredProviderModel = providerModels.find(
                (candidate) => candidate.id === answeredId,
              );
              const laneLabel =
                message.meta?.lane === "paid" ? t.chat.lanePaid : t.chat.laneFree;
              const replyIsSimulated = message.meta?.simulated ?? simulated;
              const replyBadge =
                message.meta?.mock === true
                  ? t.chat.mockBadge
                  : replyIsSimulated
                    ? t.chat.simulatedBadge
                    : t.chat.liveBadge;
              const metaLabel =
                message.meta?.providerLabel ??
                answeredProviderModel?.label ??
                (model ? t.models[model.labelKey].label : undefined);
              return (
                <li key={message.id} className={`chat-message chat-message-${message.role}`}>
                  <p className="chat-speaker">
                    {message.role === "user" ? t.chat.you : t.chat.assistant}
                  </p>

                  {message.role === "assistant" ? (
                    message.text.trim().length > 0 ? (
                      <MessageBody
                        text={message.text}
                        copyLabel={t.chat.copyCode}
                        copiedLabel={t.chat.copied}
                        copyFailedLabel={t.chat.copyFailed}
                      />
                    ) : null
                  ) : (
                    <p className="chat-user-text">{message.text}</p>
                  )}

                  {message.status === "streaming" && <p className="chat-hint">{t.chat.streaming}</p>}
                  {message.status === "cancelled" && (
                    <p className="chat-note">{t.chat.noticeCancelled}</p>
                  )}
                  {message.status === "incomplete" && (
                    <p className="chat-note">{t.chat.noticeIncomplete}</p>
                  )}
                  {message.guardrail === "EXECUTION_CLAIM" && (
                    <p className="chat-note">{t.chat.noticeGuardrail}</p>
                  )}
                  {message.errorCode && (
                    <p className="chat-note chat-note-error">
                      {translateError(language, message.errorCode, {
                        seconds: message.retryAfterSeconds ?? 60,
                      })}
                    </p>
                  )}
                  {message.meta && metaLabel && (
                    <p className="chat-meta">
                      {replyBadge} · {laneLabel} · {metaLabel}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </div>

      <p className="sr-only" role="status">
        {busy ? t.chat.statusStreaming : t.chat.statusReady}
      </p>

      {notice && (
        <p className="chat-note" role="status">
          {notice === "restored" ? t.chat.restoredNotice : t.chat.clearedNotice}
        </p>
      )}

      {error && (
        <div className="chat-error" role="alert">
          <p>
            <strong>{t.chat.errorTitle}.</strong>{" "}
            {translateError(language, error.code, { seconds: error.retryAfterSeconds ?? 60 })}
          </p>
          <div className="chat-error-actions">
            <button type="button" className="primary" onClick={retry} disabled={busy}>
              {t.chat.retry}
            </button>
            <button type="button" onClick={dismissError}>
              {t.chat.dismiss}
            </button>
          </div>
        </div>
      )}

      <form className="chat-composer" onSubmit={submit}>
        <label htmlFor={`${idPrefix}-message`}>{t.chat.composerLabel}</label>
        <textarea
          id={`${idPrefix}-message`}
          value={draft}
          maxLength={characterLimit}
          placeholder={t.chat.placeholder}
          aria-describedby={`${idPrefix}-composer-hint`}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
              event.preventDefault();
              if (draft.trim() && !busy) {
                const text = draft;
                setDraft("");
                void send(text);
              }
            }
          }}
        />
        <div className="chat-composer-meta">
          <p id={`${idPrefix}-composer-hint`} className="chat-hint">
            {t.chat.keyboardHint}
          </p>
          <p className="chat-hint">
            {formatMessage(t.chat.characters, { count: draft.length, max: characterLimit })}
          </p>
        </div>
        <div className="chat-actions">
          {busy ? (
            <button type="button" className="primary" onClick={stop}>
              {t.chat.stop}
            </button>
          ) : (
            <button type="submit" className="primary" disabled={!draft.trim()}>
              {t.chat.send}
            </button>
          )}
          <button type="button" onClick={() => void clear()} disabled={messages.length === 0}>
            {t.chat.clear}
          </button>
        </div>
      </form>

      <div className="chat-disclaimers">
        <p className="chat-note">{t.chat.noticeNoExecution}</p>
        <p className="chat-note">{t.chat.noticeEphemeral}</p>
        <p className="chat-note">
          {selectedProviderModel
            ? t.chat.mockNote
            : simulated
              ? t.chat.simulatedNote
              : t.chat.liveNote}
        </p>
      </div>

      <div className="chat-details">
        <button
          type="button"
          className="chat-details-toggle"
          aria-expanded={detailsOpen}
          aria-controls={`${idPrefix}-details`}
          onClick={() => setDetailsOpen((open) => !open)}
        >
          {t.chat.technicalDetails}
        </button>
        {detailsOpen && (
          <div id={`${idPrefix}-details`} className="chat-details-body">
            <p className="chat-hint">{t.chat.technicalDetailsHint}</p>
            <p className="chat-meta">
              {formatMessage(t.chat.policyVersion, { version: POLICY_VERSION })} ·{" "}
              {t.chat.modelLabel}: {selectedModelLabel} ·{" "}
              {selectedLaneLabel} · {exerciseTitle}
            </p>
            {lastMeta && (
              <p className="chat-meta">{formatMessage(t.chat.requestId, { id: lastMeta.requestId })}</p>
            )}
          </div>
        )}
      </div>

      {showDeveloperTools && (
        <section className="chat-sim" aria-labelledby={`${idPrefix}-sim-title`}>
          <h3 id={`${idPrefix}-sim-title`}>{t.chat.controlsTitle}</h3>
          <p className="chat-hint">{t.chat.controlsHint}</p>
          <ul>
            <li>
              <code>{t.chat.controlFreeLaneCommand}</code> — {t.chat.controlFreeLaneDescription}
            </li>
            <li>
              <code>{t.chat.controlProviderErrorCommand}</code> —{" "}
              {t.chat.controlProviderErrorDescription}
            </li>
            <li>
              <code>{t.chat.controlSlowCommand}</code> — {t.chat.controlSlowDescription}
            </li>
            <li>
              <code>{t.chat.controlEmptyCommand}</code> — {t.chat.controlEmptyDescription}
            </li>
          </ul>
        </section>
      )}
    </section>
  );
}
