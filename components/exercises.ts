export interface Exercise {
  id: string;
  glyph: string;
  category: string;
  title: string;
  description: string;
  code: string;
  question: string;
  hint: string;
}

export const exercises: readonly Exercise[] = [
  { id: "debug", glyph: "⌁", category: "Debugging", title: "Find the missing name", description: "Trace a campus club signup loop and catch an off-by-one error.", code: "for (let i = 0; i < names.length - 1; i++) {\n  print(names[i]);\n}", question: "With three names on the list, which indices does this loop visit?", hint: "Write down i before each comparison. When i reaches 2, is the condition still true?" },
  { id: "design", glyph: "◇", category: "System design", title: "Plan a study circle", description: "Turn a study-group idea into a small, testable data model.", code: 'const session = { topic: "Algorithms", seats: 4 };', question: "What information would you add to prevent the same student booking twice?", hint: "Think about how you identify a student and where you record attendance." },
  { id: "test", glyph: "{}", category: "Testing", title: "Test a hackathon queue", description: "Explore the edge cases in a student hackathon waitlist.", code: "const nextTeam = queue.shift();", question: "What happens when the last team has already checked in?", hint: "Try an empty array and an array with one team. Compare the return values." },
];

/**
 * Resolve a query-string exercise id to the exercise that should be shown.
 * Unknown or missing ids intentionally fall back to the first exercise.
 */
export function getExercise(id: string | null | undefined): Exercise {
  return exercises.find(item => item.id === id) ?? exercises[0];
}
