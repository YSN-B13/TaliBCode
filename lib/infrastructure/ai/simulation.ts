import type { AssistanceMode, Language } from "@/lib/learning/types";

/**
 * Deterministic simulated answers for the prototype gateway.
 *
 * The text is fixed for a given (mode, language, situation). No model, no
 * network, no randomness: tests and screenshots are stable. Nothing here claims
 * that code was run; the review and French bodies explicitly state otherwise.
 */

export type Situation = "concept" | "review" | "no-attempt" | "solution-request";

const CODE_OR_ERROR = /```|<\w+|error|erreur|exception|traceback|typeerror|syntaxerror/i;
const NO_ATTEMPT =
  /don't know|do not know|no idea|stuck|where (?:do|should) i start|je ne sais pas|bloqu[ée]|par o[uù] commencer|comment commencer/i;
const SOLUTION = /full solution|complete solution|just give me|r[ée]ponse compl[èe]te|solution compl[èe]te|donne-moi (?:la|le)/i;
const CONCEPT =
  /why|how does|what does|difference between|pourquoi|comment|quelle est la diff[ée]rence|qu'est-ce/i;

/** Deterministic, deliberately simple situation classifier for the simulator. */
export function classifySituation(message: string): Situation {
  if (SOLUTION.test(message)) return "solution-request";
  if (CODE_OR_ERROR.test(message)) return "review";
  if (NO_ATTEMPT.test(message)) return "no-attempt";
  if (CONCEPT.test(message)) return "concept";
  return "concept";
}

export interface AnswerInput {
  mode: AssistanceMode;
  language: Language;
  message: string;
}

const OPENING: Record<Language, Record<AssistanceMode, string>> = {
  en: {
    learning: "Here is a way in, one step at a time.",
    execution: "Here is the direct answer.",
  },
  fr: {
    learning: "Voici une piste, étape par étape.",
    execution: "Voici la réponse directe.",
  },
};

const CLOSING: Record<Language, Record<AssistanceMode, string>> = {
  en: {
    learning:
      "Next step: predict the result for a two-item and a one-item input before you run anything.",
    execution: "Run it with a two-item and a one-item input to confirm the boundary behaviour.",
  },
  fr: {
    learning:
      "Prochaine étape : prédis le résultat pour une entrée de deux éléments puis d'un seul, avant d'exécuter quoi que ce soit.",
    execution:
      "Exécute-le avec une entrée de deux éléments puis d'un seul pour confirmer le comportement aux bornes.",
  },
};

const BODY: Record<Language, Record<Situation, string>> = {
  en: {
    concept: [
      "A loop makes its decision at the condition, not in its body. The condition is re-evaluated on every iteration and the loop stops the first time it is false.",
      "If the condition is `i < names.length - 1`, then for three names (`0`, `1`, `2`) the loop visits only `0` and `1`:",
      "```js\nfor (let i = 0; i < names.length - 1; i++) {\n  console.log(i); // 0, then 1\n}\n```",
      "The `- 1` shifts the boundary. Removing it visits every index; keeping it always leaves the last one out.",
    ].join("\n\n"),
    review: [
      "The likely cause is the loop bound rather than the loop body. `i < names.length - 1` stops one iteration early, so the final name is never printed.",
      "```js\nfor (let i = 0; i < names.length; i++) {\n  console.log(names[i]);\n}\n```",
      "Assumption: `names` is an array and `print` is your logging helper. I can't run this here, so check it with three names and confirm that all three appear.",
    ].join("\n\n"),
    "no-attempt": [
      "Start by separating the two things the code decides: which indices are visited, and when the loop stops.",
      "1. Write the indices a three-item list actually has.\n2. Evaluate the condition for the first and the last of those indices.\n3. Compare the highest index the condition allows with the highest index that exists.",
      "Once those three lines are written down, the off-by-one usually becomes obvious.",
    ].join("\n\n"),
    "solution-request": [
      "Full solutions are limited in Learning Mode, so here is the most useful next step instead: complete the loop bound yourself and check it against a three-item list.",
      "The part that matters is the comparison. Ask what `names.length - 1` allows when there are three names, then remove or keep the subtraction and compare the behaviour.",
      "If you are still stuck after that attempt, say so and I will give you the labelled complete version.",
    ].join("\n\n"),
  },
  fr: {
    concept: [
      "Une boucle décide à la condition, pas dans son corps. La condition est réévaluée à chaque itération et la boucle s'arrête dès qu'elle est fausse.",
      "Si la condition est `i < names.length - 1`, alors avec trois noms (`0`, `1`, `2`) la boucle ne visite que `0` et `1` :",
      "```js\nfor (let i = 0; i < names.length - 1; i++) {\n  console.log(i); // 0, puis 1\n}\n```",
      "Le `- 1` déplace la borne. Sans lui, tous les index sont visités ; avec lui, le dernier est toujours oublié.",
    ].join("\n\n"),
    review: [
      "La cause probable est la borne de la boucle, pas son corps. `i < names.length - 1` s'arrête une itération trop tôt, donc le dernier nom n'est jamais affiché.",
      "```js\nfor (let i = 0; i < names.length; i++) {\n  console.log(names[i]);\n}\n```",
      "Hypothèse : `names` est un tableau et `print` est ta fonction d'affichage. Je ne peux pas exécuter ce code ici, vérifie-le avec trois noms et confirme que les trois apparaissent.",
    ].join("\n\n"),
    "no-attempt": [
      "Commence par séparer les deux décisions du code : quels index sont visités, et quand la boucle s'arrête.",
      "1. Écris les index réels d'une liste de trois éléments.\n2. Évalue la condition pour le premier et le dernier de ces index.\n3. Compare l'index maximal autorisé par la condition avec l'index maximal qui existe.",
      "Une fois ces trois lignes écrites, l'erreur de borne devient généralement évidente.",
    ].join("\n\n"),
    "solution-request": [
      "Les solutions complètes sont limitées en mode Apprentissage ; voici donc l'étape la plus utile : complète toi-même la borne de la boucle et vérifie-la sur une liste de trois éléments.",
      "Le point important est la comparaison. Demande-toi ce que `names.length - 1` autorise avec trois noms, puis retire ou garde la soustraction et compare le comportement.",
      "Si tu bloques encore après cet essai, dis-le et je donnerai la version complète, clairement étiquetée.",
    ].join("\n\n"),
  },
};

/**
 * Deterministic simulated answer. The same (mode, language, message) always
 * produces the same text.
 */
export function simulateAnswer({ mode, language, message }: AnswerInput): string {
  const situation = classifySituation(message);
  return [OPENING[language][mode], BODY[language][situation], CLOSING[language][mode]].join("\n\n");
}
