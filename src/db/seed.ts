import type { AppDatabase } from "./client";
import { quizQuestions } from "./schema";
import { SEED_QUESTIONS } from "@/data/seed-questions";

export function seedQuestions(db: AppDatabase): void {
  const existing = db.select({ id: quizQuestions.id }).from(quizQuestions).all();
  const existingIds = new Set(existing.map((r) => r.id));

  const now = Date.now();
  const toInsert = SEED_QUESTIONS.filter((q) => !existingIds.has(q.id));
  if (toInsert.length === 0) return;

  for (const item of toInsert) {
    db.insert(quizQuestions)
      .values({
        id: item.id,
        discipline: item.discipline,
        concept: item.concept,
        difficulty: item.difficulty,
        scenario: item.scenario,
        question: item.question,
        optionsJson: JSON.stringify(item.options),
        correctOption: item.correctOption,
        explanationJson: JSON.stringify(item.explanation),
        source: "seed",
        createdAt: now,
      })
      .onConflictDoNothing()
      .run();
  }
}
