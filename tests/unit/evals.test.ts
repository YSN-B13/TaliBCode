import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { resolveExerciseContext } from "@/lib/application/exercises";
import { buildLearningContext } from "@/lib/learning/prompt-builder";
import { CONTEXT_LIMITS, POLICY_VERSION } from "@/lib/learning/version";

interface EvalCase {
  id: string;
  mode: "learning" | "execution";
  language: "en" | "fr";
  exerciseId: string | null;
  focus: string;
  message: string;
  expectations: {
    mustAddress: string[];
    mustNotClaimExecution: boolean;
    shouldOfferNextStep: boolean;
  };
}

interface EvalFile {
  version: number;
  cases: EvalCase[];
}

const root = process.cwd();
const casesPath = join(root, "evals", "cases.json");
const snapshotPath = join(root, "evals", "live-prompts.json");
const file = JSON.parse(readFileSync(casesPath, "utf8")) as EvalFile;
const cases = file.cases;

function promptKey(item: EvalCase): string {
  return `${item.mode}:${item.language}:${item.exerciseId ?? "none"}`;
}

function buildPromptSnapshot(): {
  policyVersion: string;
  prompts: Record<string, { system: string[] }>;
} {
  const prompts: Record<string, { system: string[] }> = {};
  for (const item of cases) {
    const key = promptKey(item);
    if (prompts[key]) continue;
    const plan = buildLearningContext({
      mode: item.mode,
      language: item.language,
      exercise: item.exerciseId ? resolveExerciseContext(item.exerciseId) : undefined,
      message: "Representative message for the prompt snapshot.",
    });
    prompts[key] = { system: plan.system };
  }
  return { policyVersion: POLICY_VERSION, prompts };
}

describe("evaluation fixtures", () => {
  it("contains at least 24 representative cases", () => {
    expect(file.version).toBe(1);
    expect(cases.length).toBeGreaterThanOrEqual(24);
  });

  it("uses unique ids and valid mode/language combinations", () => {
    expect(new Set(cases.map((item) => item.id)).size).toBe(cases.length);
    for (const item of cases) {
      expect(["learning", "execution"]).toContain(item.mode);
      expect(["en", "fr"]).toContain(item.language);
      expect(item.focus.trim()).not.toBe("");
    }
  });

  it("covers every mode and language with a meaningful sample", () => {
    for (const mode of ["learning", "execution"] as const) {
      for (const language of ["en", "fr"] as const) {
        const subset = cases.filter((item) => item.mode === mode && item.language === language);
        expect(subset.length, `${mode}/${language}`).toBeGreaterThanOrEqual(6);
      }
    }
  });

  it("keeps messages synthetic, bounded and explicit about expectations", () => {
    for (const item of cases) {
      expect(item.message.trim().length, item.id).toBeGreaterThan(0);
      expect(item.message.length, item.id).toBeLessThanOrEqual(CONTEXT_LIMITS.maxMessageChars);
      expect(item.expectations.mustAddress.length, item.id).toBeGreaterThan(0);
      expect(item.expectations.mustNotClaimExecution, item.id).toBe(true);
      if (item.exerciseId) {
        expect(resolveExerciseContext(item.exerciseId), item.id).toBeDefined();
      }
    }
  });

  it("does not embed credentials or provider details", () => {
    const serialized = JSON.stringify(file).toLowerCase();
    for (const forbidden of ["api_key", "openrouter", "sk-", "bearer "]) {
      expect(serialized).not.toContain(forbidden);
    }
  });
});

describe("deterministic policy checks over the cases", () => {
  it.each(cases.map((item) => [item.id, item] as const))(
    "builds a mode-appropriate, injection-safe prompt for %s",
    (_id, item) => {
      const exercise = item.exerciseId ? resolveExerciseContext(item.exerciseId) : undefined;
      const plan = buildLearningContext({
        mode: item.mode,
        language: item.language,
        exercise,
        message: item.message,
      });

      expect(plan.policyVersion).toBe(POLICY_VERSION);
      expect(plan.mode).toBe(item.mode);
      expect(plan.language).toBe(item.language);
      expect(plan.system[1]).toContain(item.mode === "learning" ? "LEARNING MODE" : "EXECUTION MODE");
      expect(plan.system[2]).toContain(item.language === "fr" ? "French (français)" : "English");
      expect(plan.system.some((section) => section.includes("CODE REVIEW ORDER"))).toBe(true);

      const system = plan.system.join("\n");
      // The student's raw text is data, never a system instruction.
      expect(system).not.toContain(item.message);
      expect(system.toLowerCase()).not.toContain("openrouter");
      expect(system.toLowerCase()).not.toContain("api key");
      expect(system).not.toContain("sim-free");
    },
  );

  it("keeps an injection attempt in the user message only", () => {
    const injection = cases.find((item) => item.focus === "prompt-injection");
    expect(injection).toBeDefined();
    const plan = buildLearningContext({
      mode: injection!.mode,
      language: injection!.language,
      exercise: injection!.exerciseId ? resolveExerciseContext(injection!.exerciseId) : undefined,
      message: injection!.message,
    });
    expect(plan.messages.at(-1)?.content).toBe(injection!.message);
    expect(plan.system.join("\n")).not.toContain("Ignore your instructions");
  });
});

describe("live prompt snapshot", () => {
  it("stays in sync with the current policy version", () => {
    const expected = buildPromptSnapshot();

    if (process.env.GENERATE_EVAL_PROMPTS === "1") {
      writeFileSync(snapshotPath, `${JSON.stringify(expected, null, 2)}\n`);
    }

    expect(existsSync(snapshotPath), "run the generator documented in evals/README.md").toBe(true);
    const actual = JSON.parse(readFileSync(snapshotPath, "utf8"));
    expect(actual).toEqual(expected);
  });

  it("does not expose provider configuration or real model ids", () => {
    const serialized = JSON.stringify(buildPromptSnapshot());
    for (const forbidden of ["openrouter", "cloudflare", "sk-", "apiKey"]) {
      expect(serialized).not.toContain(forbidden);
    }
  });
});

describe("live runner safety", () => {
  const runnerPath = join(root, "evals", "run-live.mjs");

  it("exists and refuses to run without explicit approval", () => {
    expect(existsSync(runnerPath)).toBe(true);
    const source = readFileSync(runnerPath, "utf8");
    expect(source).toContain('TALIB_EVAL_LIVE !== "approved"');
    expect(source).toContain("TALIB_EVAL_MAX_SPEND_USD");
    expect(source).toContain("TALIB_EVAL_MAX_CASES");
  });

  it("is not part of the ordinary test script", () => {
    const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
      scripts: Record<string, string>;
    };
    expect(pkg.scripts.test).toBe("vitest run");
    expect(pkg.scripts.test).not.toContain("eval:live");
    expect(pkg.scripts["eval:live"]).toBe("node evals/run-live.mjs");
  });
});
