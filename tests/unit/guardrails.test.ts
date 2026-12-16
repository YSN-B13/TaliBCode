import { describe, expect, it } from "vitest";
import { checkCompletion, hasExecutionClaim } from "@/lib/learning/guardrails";
import { simulateAnswer } from "@/lib/infrastructure/ai/simulation";

describe("execution-claim scan", () => {
  it.each([
    "I ran the code and it worked.",
    "I've executed the snippet.",
    "The tests passed on my machine.",
    "J'ai exécuté le code.",
    "Les tests passent.",
  ])("flags a direct claim: %s", (text) => {
    expect(hasExecutionClaim(text)).toBe(true);
  });

  it.each([
    "I can't run code, so check this yourself.",
    "I did not execute the snippet.",
    "Je ne peux pas exécuter le code ici.",
    "Run it yourself with three names.",
    "The loop stops when the condition becomes false.",
  ])("does not flag a negated or harmless sentence: %s", (text) => {
    expect(hasExecutionClaim(text)).toBe(false);
  });

  it("only inspects the sentence that contains the claim", () => {
    const text = "I can't run code.\n\nI ran the example and it passed.";
    expect(hasExecutionClaim(text)).toBe(true);
  });

  it("leaves the deterministic simulator answers alone", () => {
    for (const mode of ["learning", "execution"] as const) {
      for (const language of ["en", "fr"] as const) {
        const reply = simulateAnswer({ mode, language, message: "I can't run it, is my loop wrong?" });
        expect(hasExecutionClaim(reply), `${mode}/${language}`).toBe(false);
      }
    }
  });
});

describe("completion check", () => {
  it("rejects an empty completion", () => {
    expect(checkCompletion({ text: "   \n ", finishReason: "stop" })).toEqual({
      ok: false,
      code: "EMPTY_COMPLETION",
    });
  });

  it("returns trimmed text and no guardrail for a normal reply", () => {
    expect(checkCompletion({ text: "  Use `names.length`.  ", finishReason: "stop" })).toEqual({
      ok: true,
      text: "Use `names.length`.",
      incomplete: false,
    });
  });

  it("marks a length-limited reply as incomplete", () => {
    expect(checkCompletion({ text: "Partial", finishReason: "length" })).toEqual({
      ok: true,
      text: "Partial",
      incomplete: true,
      guardrail: "INCOMPLETE",
    });
  });

  it.each(["safety", "error"] as const)(
    "never presents a %s finish as complete",
    (finishReason) => {
      expect(checkCompletion({ text: "Partial", finishReason })).toEqual({
        ok: true,
        text: "Partial",
        incomplete: true,
        guardrail: "INCOMPLETE",
      });
    },
  );

  it("flags a claim without rewriting the stored text", () => {
    const checked = checkCompletion({ text: "I ran the loop and it worked.", finishReason: "stop" });
    expect(checked).toEqual({
      ok: true,
      text: "I ran the loop and it worked.",
      incomplete: false,
      guardrail: "EXECUTION_CLAIM",
    });
  });
});
