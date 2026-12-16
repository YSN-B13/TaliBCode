import { describe, expect, it } from "vitest";
import { parseMessageBlocks } from "@/app/chat/MessageBody";

describe("assistant message block parser", () => {
  it("separates prose from fenced code", () => {
    const blocks = parseMessageBlocks("Look at this:\n```js\nconst x = 1;\n```\nThen rerun it.");
    expect(blocks).toEqual([
      { kind: "text", value: "Look at this:\n" },
      { kind: "code", language: "js", value: "const x = 1;" },
      { kind: "text", value: "\nThen rerun it." },
    ]);
  });

  it("keeps the indentation and line breaks of fenced code", () => {
    const code = "for (let i = 0; i < 3; i++) {\n  print(i);\n}";
    const blocks = parseMessageBlocks("```js\n" + code + "\n```");
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toEqual({ kind: "code", language: "js", value: code });
  });

  it("still shows an unterminated fence as a code block", () => {
    const blocks = parseMessageBlocks("Try this:\n```python\nprint('hi')");
    expect(blocks).toEqual([
      { kind: "text", value: "Try this:\n" },
      { kind: "code", language: "python", value: "print('hi')" },
    ]);
  });

  it("keeps raw HTML as literal text", () => {
    const blocks = parseMessageBlocks("<script>alert('x')</script>");
    expect(blocks).toEqual([{ kind: "text", value: "<script>alert('x')</script>" }]);
  });

  it("drops whitespace-only prose between code blocks", () => {
    const blocks = parseMessageBlocks("```js\na();\n```\n\n```js\nb();\n```");
    expect(blocks).toEqual([
      { kind: "code", language: "js", value: "a();" },
      { kind: "code", language: "js", value: "b();" },
    ]);
  });
});
