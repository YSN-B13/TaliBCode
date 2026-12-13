import type { Language } from "@/lib/learning/types";

/** Localized copy for an exercise. Code always stays in its original language. */
export interface ExerciseCopy {
  category: string;
  title: string;
  description: string;
  question: string;
  hint: string;
}

export interface Exercise {
  id: string;
  glyph: string;
  category: string;
  title: string;
  description: string;
  code: string;
  question: string;
  hint: string;
  /** Programming language of the snippet, used by the learning prompt. */
  language?: string;
  /** French copy. Missing fields fall back to English (D-12 coverage pending). */
  fr?: Partial<ExerciseCopy>;
}

export const exercises: readonly Exercise[] = [
  {
    id: "debug",
    glyph: "⌁",
    category: "Debugging",
    title: "Find the missing name",
    description: "Trace a campus club signup loop and catch an off-by-one error.",
    code: "for (let i = 0; i < names.length - 1; i++) {\n  print(names[i]);\n}",
    question: "With three names on the list, which indices does this loop visit?",
    hint: "Write down i before each comparison. When i reaches 2, is the condition still true?",
    language: "javascript",
    fr: {
      category: "Débogage",
      title: "Trouver le nom manquant",
      description: "Trace une boucle d'inscription d'un club étudiant et repère une erreur de borne.",
      question: "Avec trois noms dans la liste, quels index cette boucle visite-t-elle ?",
      hint: "Écris la valeur de i avant chaque comparaison. Quand i vaut 2, la condition est-elle encore vraie ?",
    },
  },
  {
    id: "design",
    glyph: "◇",
    category: "System design",
    title: "Plan a study circle",
    description: "Turn a study-group idea into a small, testable data model.",
    code: 'const session = { topic: "Algorithms", seats: 4 };',
    question: "What information would you add to prevent the same student booking twice?",
    hint: "Think about how you identify a student and where you record attendance.",
    language: "javascript",
    fr: {
      category: "Conception",
      title: "Concevoir un cercle d'étude",
      description: "Transforme une idée de groupe de travail en un petit modèle de données testable.",
      question: "Quelle information ajouterais-tu pour empêcher un même étudiant de réserver deux fois ?",
      hint: "Pense à la façon d'identifier un étudiant et à l'endroit où tu enregistres les présences.",
    },
  },
  {
    id: "test",
    glyph: "{}",
    category: "Testing",
    title: "Test a hackathon queue",
    description: "Explore the edge cases in a student hackathon waitlist.",
    code: "const nextTeam = queue.shift();",
    question: "What happens when the last team has already checked in?",
    hint: "Try an empty array and an array with one team. Compare the return values.",
    language: "javascript",
    fr: {
      category: "Tests",
      title: "Tester une file de hackathon",
      description: "Explore les cas limites d'une liste d'attente de hackathon étudiant.",
      question: "Que se passe-t-il quand la dernière équipe s'est déjà enregistrée ?",
      hint: "Essaie un tableau vide puis un tableau avec une seule équipe. Compare les valeurs retournées.",
    },
  },
];

/**
 * Exact lookup. Returns undefined for an unknown id so server code can reject
 * it instead of silently reviewing a different exercise.
 */
export function findExercise(id: string | null | undefined): Exercise | undefined {
  return exercises.find(item => item.id === id);
}

/**
 * Resolve a query-string exercise id to the exercise that should be shown.
 * Unknown or missing ids intentionally fall back to the first exercise.
 */
export function getExercise(id: string | null | undefined): Exercise {
  return findExercise(id) ?? exercises[0];
}

/** Localized copy with an explicit per-field English fallback. */
export function getExerciseCopy(exercise: Exercise, language: Language): ExerciseCopy {
  const base: ExerciseCopy = {
    category: exercise.category,
    title: exercise.title,
    description: exercise.description,
    question: exercise.question,
    hint: exercise.hint,
  };
  if (language !== "fr" || !exercise.fr) return base;
  const localized = exercise.fr;
  return {
    category: localized.category ?? base.category,
    title: localized.title ?? base.title,
    description: localized.description ?? base.description,
    question: localized.question ?? base.question,
    hint: localized.hint ?? base.hint,
  };
}
