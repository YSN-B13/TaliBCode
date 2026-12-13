import type { Language } from "@/lib/learning/types";
import type { SimulationScenario } from "./ports";

/**
 * Prototype-only simulation commands.
 *
 * They exist so failure, cancellation and guardrail paths can be exercised
 * deterministically without a provider, credentials or cost. They are shown in
 * the workspace UI and documented in `docs/specs/CONVERSATIONAL_PROTOTYPE.md`.
 * They must be removed when a real provider adapter is adopted.
 */
export type PrototypeControlKind = "free-lane-unavailable" | "provider-error" | "slow" | "empty";

export interface PrototypeControl {
  kind: PrototypeControlKind;
  /** Remaining text after the command, trimmed. May be empty. */
  message: string;
}

const PATTERN = /^\/simulate\s+(free-lane-unavailable|provider-error|slow|empty)\b\s*([\s\S]*)$/i;

export function parsePrototypeCommand(input: string): PrototypeControl | null {
  const match = PATTERN.exec(input.trim());
  if (!match) return null;
  return {
    kind: match[1].toLowerCase() as PrototypeControlKind,
    message: match[2].trim(),
  };
}

export function scenarioForControl(control: PrototypeControl | null): SimulationScenario {
  switch (control?.kind) {
    case "provider-error":
      return "provider-error";
    case "slow":
      return "slow";
    case "empty":
      return "empty";
    default:
      return "answer";
  }
}

export function defaultSimulationPrompt(language: Language): string {
  return language === "fr"
    ? "Explique comment la condition d'arrêt d'une boucle décide des éléments visités."
    : "Explain how a loop's stopping condition decides which items it visits.";
}
