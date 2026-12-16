"use client";

import { Fragment, useState } from "react";

type Block =
  | { kind: "text"; value: string }
  | { kind: "code"; language: string; value: string };

export interface MessageBodyProps {
  text: string;
  copyLabel: string;
  copiedLabel: string;
  copyFailedLabel: string;
}

/**
 * Minimal, safe Markdown subset: fenced code blocks and inline code.
 *
 * Output is rendered as React text, never as HTML, so assistant content cannot
 * inject markup. Raw HTML is shown literally by design.
 */
export function parseMessageBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  const fence = /```([\w+-]*)[ \t]*\r?\n?([\s\S]*?)(?:```|$)/g;
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = fence.exec(text)) !== null) {
    if (match[0].length === 0) break;
    if (match.index > cursor) {
      blocks.push({ kind: "text", value: text.slice(cursor, match.index) });
    }
    blocks.push({
      kind: "code",
      language: match[1] ?? "",
      value: match[2].replace(/\r?\n$/, ""),
    });
    cursor = fence.lastIndex;
    if (!match[0].endsWith("```")) break;
  }

  if (cursor < text.length) {
    blocks.push({ kind: "text", value: text.slice(cursor) });
  }

  return blocks.filter((block) => block.kind === "code" || block.value.trim().length > 0);
}

function renderInline(text: string) {
  return text.split(/(`[^`\n]+`)/g).map((part, index) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return <code key={index}>{part.slice(1, -1)}</code>;
    }
    return <Fragment key={index}>{part}</Fragment>;
  });
}

function CopyCodeButton({
  value,
  copyLabel,
  copiedLabel,
  copyFailedLabel,
}: {
  value: string;
  copyLabel: string;
  copiedLabel: string;
  copyFailedLabel: string;
}) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  const copy = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("clipboard unavailable");
      await navigator.clipboard.writeText(value);
      setState("copied");
    } catch {
      // Keep the failure visible rather than pretending the copy worked.
      setState("failed");
    }
  };

  const label = state === "copied" ? copiedLabel : state === "failed" ? copyFailedLabel : copyLabel;

  return (
    <div className="chat-code-actions">
      <button type="button" className="chat-copy" onClick={() => void copy()}>
        {label}
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {state === "idle" ? "" : label}
      </span>
    </div>
  );
}

export default function MessageBody({
  text,
  copyLabel,
  copiedLabel,
  copyFailedLabel,
}: MessageBodyProps) {
  const blocks = parseMessageBlocks(text);
  return (
    <div className="chat-prose">
      {blocks.map((block, index) =>
        block.kind === "code" ? (
          <div key={index} className="chat-code-block">
            <pre className="chat-code" tabIndex={0}>
              <code data-language={block.language || undefined}>{block.value}</code>
            </pre>
            <CopyCodeButton
              value={block.value}
              copyLabel={copyLabel}
              copiedLabel={copiedLabel}
              copyFailedLabel={copyFailedLabel}
            />
          </div>
        ) : (
          <p key={index}>{renderInline(block.value)}</p>
        ),
      )}
    </div>
  );
}
