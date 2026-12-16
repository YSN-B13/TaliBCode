"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { exercises, getExercise, getExerciseCopy } from "@/components/exercises";
import { LOCALE_COOKIE, getMessages } from "@/lib/i18n";
import type { Language } from "@/lib/learning/types";
import ConversationPanel from "./ConversationPanel";

export interface NotebookProps {
  initialLanguage: Language;
  /** True only when the deterministic in-repo simulator is serving replies. */
  simulated: boolean;
  /** Developer-only simulation controls are never rendered in production. */
  showDeveloperTools: boolean;
}

export default function Notebook({
  initialLanguage,
  simulated,
  showDeveloperTools,
}: NotebookProps) {
  const id = useSearchParams().get("exercise");
  const exercise = getExercise(id);
  const [openHintId, setOpenHintId] = useState<string | null>(null);
  const [language, setLanguage] = useState<Language>(initialLanguage);

  const t = getMessages(language);
  const copy = getExerciseCopy(exercise, language);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    document.cookie = `${LOCALE_COOKIE}=${language}; Path=/; Max-Age=31536000; SameSite=Lax`;
  }, [language]);

  return (
    <div className="wrap desk">
      <aside>
        <p className="eyebrow">{t.app.studio}</p>
        <h2>{t.notebook.exercises}</h2>
        {exercises.map((item) => (
          <Link
            key={item.id}
            aria-current={item.id === exercise.id ? "page" : undefined}
            href={"/chat?exercise=" + item.id}
          >
            {getExerciseCopy(item, language).title}
          </Link>
        ))}
      </aside>

      <section>
        <p className="eyebrow">{copy.category}</p>
        <h1>{copy.title}</h1>
        <p>{copy.description}</p>
        <pre>
          <code>{exercise.code}</code>
        </pre>
        <h3>{t.notebook.predict}</h3>
        <p>{copy.question}</p>
        <details
          open={openHintId === exercise.id}
          onToggle={(event) =>
            setOpenHintId(event.currentTarget.open ? exercise.id : null)
          }
        >
          <summary>{t.notebook.revealHint}</summary>
          <p>{copy.hint}</p>
        </details>

        <Notes key={exercise.id} language={language} />

        <ConversationPanel
          exerciseId={exercise.id}
          exerciseTitle={copy.title}
          language={language}
          simulated={simulated}
          showDeveloperTools={showDeveloperTools}
          onLanguageChange={setLanguage}
        />
      </section>
    </div>
  );
}

function Notes({ language }: { language: Language }) {
  const t = getMessages(language);
  const [message, setMessage] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [notes, setNotes] = useState<{ text: string; file?: string }[]>([]);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!message.trim() && !image) return;
        setNotes([...notes, { text: message.trim(), file: image?.name }]);
        setMessage("");
        setImage(null);
      }}
    >
      <label htmlFor="note">{t.notebook.scratchpad}</label>
      <p>{t.notebook.scratchpadHint}</p>
      <ul aria-live="polite">
        {notes.map((note, index) => (
          <li key={index}>
            {note.text} {note.file && <small>Image reference · {note.file}</small>}
          </li>
        ))}
      </ul>
      <textarea
        id="note"
        placeholder={t.notebook.scratchpadPlaceholder}
        value={message}
        maxLength={5000}
        onChange={(event) => setMessage(event.target.value)}
      />
      <label htmlFor="reference">{t.notebook.imageReference}</label>
      <input
        id="reference"
        type="file"
        accept="image/*"
        onChange={(event) => {
          setImage(event.target.files?.[0] ?? null);
          event.target.value = "";
        }}
      />
      {image && (
        <button type="button" onClick={() => setImage(null)}>
          {t.notebook.removeImage.replace("{name}", image.name)}
        </button>
      )}
      <button className="primary" disabled={!message.trim() && !image}>
        {t.notebook.addNote}
      </button>
    </form>
  );
}
