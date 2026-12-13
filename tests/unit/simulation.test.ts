import { describe, expect, it } from "vitest";
import {
  defaultSimulationPrompt,
  parsePrototypeCommand,
  scenarioForControl,
} from "@/lib/application/prototype-commands";
import { classifySituation, simulateAnswer } from "@/lib/infrastructure/ai/simulation";

describe("simulated answers", () => {
  it("is deterministic for the same input", () => {
    const input = { mode: "learning", language: "en", message: "Why does my loop stop early?" } as const;
    expect(simulateAnswer(input)).toBe(simulateAnswer(input));
  });

  it("differs by assistance mode", () => {
    const message = "Why does my loop stop early?";
    const learning = simulateAnswer({ mode: "learning", language: "en", message });
    const execution = simulateAnswer({ mode: "execution", language: "en", message });
    expect(learning.startsWith("Here is a way in")).toBe(true);
    expect(execution.startsWith("Here is the direct answer")).toBe(true);
  });

  it("answers in the requested language", () => {
    const french = simulateAnswer({ mode: "learning", language: "fr", message: "Pourquoi ?" });
    expect(french.startsWith("Voici une piste")).toBe(true);
    expect(french).toContain("Une boucle décide à la condition");
  });

  it.each([
    ["I don't know where to start", "no-attempt"],
    ["Give me the full solution", "solution-request"],
    ["TypeError: names is not defined", "review"],
    ["Why does the loop stop?", "concept"],
  ] as const)("classifies %s as %s", (message, situation) => {
    expect(classifySituation(message)).toBe(situation);
  });

  it("never claims that code was executed", () => {
    for (const language of ["en", "fr"] as const) {
      const reply = simulateAnswer({ mode: "execution", language, message: "I can't run it" });
      expect(reply).not.toMatch(/\bI (?:ran|tested|executed)\b/i);
      expect(reply).not.toMatch(/j'ai (?:exécuté|testé)/i);
    }
  });
});

describe("prototype commands", () => {
  it("parses a command with trailing content", () => {
    expect(parsePrototypeCommand("/simulate slow Review my loop")).toEqual({
      kind: "slow",
      message: "Review my loop",
    });
  });

  it("parses a command without content", () => {
    expect(parsePrototypeCommand("/simulate empty")).toEqual({ kind: "empty", message: "" });
  });

  it("ignores normal messages and unknown commands", () => {
    expect(parsePrototypeCommand("Explain a loop")).toBeNull();
    expect(parsePrototypeCommand("/simulate delete-everything")).toBeNull();
  });

  it("maps commands to gateway scenarios", () => {
    expect(scenarioForControl(parsePrototypeCommand("/simulate provider-error"))).toBe("provider-error");
    expect(scenarioForControl(parsePrototypeCommand("/simulate slow"))).toBe("slow");
    expect(scenarioForControl(parsePrototypeCommand("/simulate empty"))).toBe("empty");
    expect(scenarioForControl(parsePrototypeCommand("/simulate free-lane-unavailable"))).toBe("answer");
    expect(scenarioForControl(null)).toBe("answer");
  });

  it("falls back to a language-appropriate prompt", () => {
    expect(defaultSimulationPrompt("en")).toContain("stopping condition");
    expect(defaultSimulationPrompt("fr")).toContain("condition d'arrêt");
  });
});
