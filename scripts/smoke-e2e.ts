/**
 * End-to-end smoke test for the Academic MCQ Quiz mode.
 * Verifies seed bank, blind-box creation, anti-spoiler grading, AI question generation,
 * concept notes bookmarking, atlas statistics, and Markdown export.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { closeDb, getDb } from "../src/db/client";
import { quizQuestions } from "../src/db/schema";
import { getLLMConfig } from "../src/lib/settings";
import { createLLMClient } from "../src/lib/llm/client";
import {
  createQuizSession,
  getAtlasStats,
  getQuizSessionDetail,
  submitQuizAnswer,
  updateConceptNoteFlags,
} from "../src/lib/quiz/engine";
import { exportQuizSessionToMarkdown } from "../src/lib/quiz/export";
import type { OptionKey } from "../src/lib/types";

async function main() {
  process.env.MOCK_LLM = "1";
  const tmpDb = path.resolve("./data/smoke-test.db");
  if (fs.existsSync(tmpDb)) fs.unlinkSync(tmpDb);
  process.env.DATABASE_PATH = tmpDb;

  const db = getDb(tmpDb);
  const llm = createLLMClient(getLLMConfig(db));

  console.log("1. Creating 5-question cross-discipline blind-box quiz...");
  const quiz = await createQuizSession({ db, llm, mode: "explore", count: 5 });
  assert.equal(quiz.items.length, 5);
  assert.equal(
    quiz.items[0].correctOption,
    undefined,
    "Correct option must not leak before answering"
  );

  console.log("2. Answering all 5 multiple-choice questions...");
  for (let i = 0; i < quiz.items.length; i++) {
    const it = quiz.items[i];
    const row = db
      .select()
      .from(quizQuestions)
      .where(eq(quizQuestions.id, it.questionId))
      .get()!;
    const pick: OptionKey =
      i === 1
        ? row.correctOption === "A"
          ? "B"
          : "A"
        : (row.correctOption as OptionKey);
    const res = submitQuizAnswer({
      db,
      sessionId: quiz.id,
      itemId: it.id,
      selectedOption: pick,
    });
    assert.ok(res.answeredItem.explanation?.coreInsight, "Explanation must unlock");
  }

  const finished = getQuizSessionDetail(db, quiz.id)!;
  assert.equal(finished.status, "completed");
  assert.equal(finished.correctCount, 4);
  assert.equal(finished.accuracy, 80);

  console.log("3. Bookmarking concept & verifying Atlas stats...");
  updateConceptNoteFlags(db, finished.items[0].questionId, {
    bookmarked: true,
    mastered: true,
  });
  const atlas = getAtlasStats(db);
  assert.equal(atlas.summary.exploredConcepts, 5);
  assert.equal(atlas.summary.litDisciplines, 5);
  assert.equal(atlas.summary.wrongConcepts, 1);

  console.log("4. Verifying AI fresh question generation in Mock mode...");
  const aiQuiz = await createQuizSession({
    db,
    llm,
    mode: "discipline",
    disciplines: ["physics", "philosophy"],
    count: 2,
    useAiGeneration: true,
  });
  assert.equal(aiQuiz.items.length, 2);
  assert.equal(aiQuiz.items[0].source, "generated");

  console.log("5. Verifying Markdown notes export...");
  const md = exportQuizSessionToMarkdown(finished);
  assert.ok(md.includes("核心洞见"));
  assert.ok(md.includes("跨学科关联"));

  closeDb();
  if (fs.existsSync(tmpDb)) fs.unlinkSync(tmpDb);
  console.log("✅ Academic MCQ Quiz E2E smoke test passed!");
}

main().catch((err) => {
  console.error("❌ Smoke test failed:", err);
  closeDb();
  process.exit(1);
});
