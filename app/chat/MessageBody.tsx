"use client";

import { Fragment } from "react";

type Block =
  | { kind: "text"; value: string }
  | { kind: "code"; language: string; value: string };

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

export default function MessageBody({ text }: { text: string }) {
  const blocks = parseMessageBlocks(text);
  return (
    <div className="chat-prose">
      {blocks.map((block, index) =>
        block.kind === "code" ? (
          <pre key={index} className="chat-code" tabIndex={0}>
            <code data-language={block.language || undefined}>{block.value}</code>
          </pre>
        ) : (
          <p key={index}>{renderInline(block.value)}</p>
        ),
      )}
    </div>
  );
}
