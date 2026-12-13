import { describe, expect, it } from "vitest";
import { exercises, findExercise, getExercise, getExerciseCopy } from "../../components/exercises";

describe("exercise catalogue", () => {
  it("exposes three uniquely identified exercises", () => {
    expect(exercises).toHaveLength(3);
    expect(new Set(exercises.map(exercise => exercise.id)).size).toBe(exercises.length);
  });

  it("provides the content every exercise view needs", () => {
    for (const exercise of exercises) {
      expect(exercise.title.trim()).not.toBe("");
      expect(exercise.description.trim()).not.toBe("");
      expect(exercise.code.trim()).not.toBe("");
      expect(exercise.question.trim()).not.toBe("");
      expect(exercise.hint.trim()).not.toBe("");
    }
  });

  it("resolves every known id to the matching exercise", () => {
    for (const exercise of exercises) {
      expect(getExercise(exercise.id)).toBe(exercise);
    }
  });

  it("falls back to the first exercise for a missing id", () => {
    expect(getExercise(null).id).toBe("debug");
    expect(getExercise(undefined).id).toBe("debug");
  });

  it("falls back to the first exercise for an unknown id", () => {
    expect(getExercise("does-not-exist").id).toBe("debug");
    expect(getExercise("").id).toBe("debug");
  });

  it("returns the hint that belongs to the resolved exercise", () => {
    expect(getExercise("design").hint).toContain("identify a student");
    expect(getExercise("test").hint).toContain("empty array");
  });

  it("looks up an id exactly and returns undefined when it is unknown", () => {
    expect(findExercise("debug")?.id).toBe("debug");
    expect(findExercise("does-not-exist")).toBeUndefined();
    expect(findExercise(null)).toBeUndefined();
  });

  it("localizes copy without translating the code", () => {
    const exercise = getExercise("debug");
    const french = getExerciseCopy(exercise, "fr");
    expect(french.title).toBe("Trouver le nom manquant");
    expect(french.hint).toContain("la condition");
    expect(exercise.code).toContain("for (let i");
    expect(getExerciseCopy(exercise, "en").title).toBe("Find the missing name");
  });
});
