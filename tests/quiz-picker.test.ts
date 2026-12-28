import { describe, expect, it } from "vitest";
import { pickQuestionsForQuiz, type PickableQuestion } from "@/lib/quiz/picker";

function makeSamplePool(): PickableQuestion[] {
  const discs = [
    "physics",
    "biology",
    "economics",
    "philosophy",
    "history",
    "sociology",
  ];
  const out: PickableQuestion[] = [];
  for (const d of discs) {
    for (let i = 1; i <= 2; i++) {
      out.push({
        id: `${d}-${i}`,
        discipline: d,
        concept: `${d} concept ${i}`,
        difficulty: i === 1 ? "intro" : "deep",
        source: "seed",
        attempts: 0,
        lastIsCorrect: null,
        bookmarked: false,
        mastered: false,
        lastAnsweredAt: null,
      });
    }
  }
  return out;
}

describe("horizon-broadening quiz question picker", () => {
  it("prioritizes unfamiliar disciplines and spreads across distinct disciplines in explore mode", () => {
    const pool = makeSamplePool();
    const res = pickQuestionsForQuiz({
      allQuestions: pool,
      mode: "explore",
      requestedDisciplines: [],
      familiarDisciplines: ["physics", "economics"],
      difficulty: "mixed",
      count: 4,
      rng: () => 0.5,
    });

    expect(res.selectedIds).toHaveLength(4);
    expect(res.shortfall).toBe(0);

    const chosen = res.selectedIds.map(
      (id) => pool.find((q) => q.id === id)!
    );
    const chosenDiscs = new Set(chosen.map((q) => q.discipline));

    // All 4 should come from distinct unfamiliar disciplines
    expect(chosenDiscs.size).toBe(4);
    expect(chosenDiscs.has("physics")).toBe(false);
    expect(chosenDiscs.has("economics")).toBe(false);
  });

  it("filters strictly to missed non-mastered questions in review_wrong mode", () => {
    const pool = makeSamplePool();
    pool[0].attempts = 1;
    pool[0].lastIsCorrect = false;
    pool[1].attempts = 2;
    pool[1].lastIsCorrect = false;
    pool[1].mastered = true; // mastered should be excluded
    pool[2].attempts = 1;
    pool[2].lastIsCorrect = true;

    const res = pickQuestionsForQuiz({
      allQuestions: pool,
      mode: "review_wrong",
      requestedDisciplines: [],
      familiarDisciplines: [],
      difficulty: "mixed",
      count: 5,
      rng: () => 0.5,
    });

    expect(res.selectedIds).toEqual([pool[0].id]);
  });

  it("filters strictly to bookmarked questions in review_saved mode", () => {
    const pool = makeSamplePool();
    pool[3].bookmarked = true;
    pool[5].bookmarked = true;

    const res = pickQuestionsForQuiz({
      allQuestions: pool,
      mode: "review_saved",
      requestedDisciplines: [],
      familiarDisciplines: [],
      difficulty: "mixed",
      count: 5,
      rng: () => 0.5,
    });

    expect(new Set(res.selectedIds)).toEqual(new Set([pool[3].id, pool[5].id]));
  });
});
