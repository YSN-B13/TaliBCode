import type { ExerciseContext } from "@/lib/learning/types";
import { findExercise } from "@/components/exercises";

/**
 * Builds the learning context for a catalogue exercise. Unknown ids return
 * undefined so the caller can reject the request with EXERCISE_NOT_FOUND
 * instead of substituting a different exercise.
 */
export function resolveExerciseContext(exerciseId: string): ExerciseContext | undefined {
  const exercise = findExercise(exerciseId);
  if (!exercise) return undefined;
  return {
    id: exercise.id,
    title: exercise.title,
    statement: `${exercise.description}\n\nCode:\n${exercise.code}\n\nQuestion: ${exercise.question}`,
    language: exercise.language ?? "javascript",
  };
}
