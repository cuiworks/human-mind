import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { createTestDb } from "@/db/client";
import { quizQuestions } from "@/db/schema";
import { createLLMClient } from "@/lib/llm/client";
import {
  createQuizSession,
  getAtlasStats,
  getQuizSessionDetail,
  listConceptNotes,
  submitQuizAnswer,
  updateConceptNoteFlags,
} from "@/lib/quiz/engine";
import { exportQuizSessionToMarkdown } from "@/lib/quiz/export";
import type { OptionKey } from "@/lib/types";

function createMockLlm() {
  return createLLMClient({
    baseUrl: "http://mock",
    apiKey: "",
    model: "mock",
    temperature: 0.7,
    mockMode: true,
  });
}

describe("academic MCQ quiz lifecycle, anti-spoiler, concept notes, and AI generation", () => {
  it("hides correctOption and explanation before answering and reveals immediately upon answer", async () => {
    const { db, sqlite } = createTestDb();
    const llm = createMockLlm();

    try {
      const created = await createQuizSession({
        db,
        llm,
        mode: "explore",
        count: 3,
      });

      expect(created.status).toBe("active");
      expect(created.items).toHaveLength(3);

      // Anti-spoiler check on all unanswered items
      for (const item of created.items) {
        expect(item.selectedOption).toBeNull();
        expect(item.correctOption).toBeUndefined();
        expect(item.explanation).toBeUndefined();
      }

      const midMd = exportQuizSessionToMarkdown(created);
      expect(midMd).toContain("尚未作答，解析与答案已隐藏以防剧透");

      // Answer question 1 correctly, question 2 wrongly, question 3 correctly
      const q0Row = db
        .select()
        .from(quizQuestions)
        .where(eq(quizQuestions.id, created.items[0].questionId))
        .get()!;
      const q1Row = db
        .select()
        .from(quizQuestions)
        .where(eq(quizQuestions.id, created.items[1].questionId))
        .get()!;
      const q2Row = db
        .select()
        .from(quizQuestions)
        .where(eq(quizQuestions.id, created.items[2].questionId))
        .get()!;

      const wrongOpt: OptionKey = q1Row.correctOption === "A" ? "B" : "A";

      const r0 = submitQuizAnswer({
        db,
        sessionId: created.id,
        itemId: created.items[0].id,
        selectedOption: q0Row.correctOption as OptionKey,
      });
      expect(r0.answeredItem.isCorrect).toBe(true);
      expect(r0.answeredItem.correctOption).toBe(q0Row.correctOption);
      expect(r0.answeredItem.explanation?.coreInsight).toBeTruthy();
      // Unanswered item 1 must STILL hide answers
      expect(r0.session.items[1].correctOption).toBeUndefined();

      // Idempotent re-submit must not double-count
      const r0Dup = submitQuizAnswer({
        db,
        sessionId: created.id,
        itemId: created.items[0].id,
        selectedOption: wrongOpt,
      });
      expect(r0Dup.session.answeredCount).toBe(1);
      expect(r0Dup.session.correctCount).toBe(1);

      submitQuizAnswer({
        db,
        sessionId: created.id,
        itemId: created.items[1].id,
        selectedOption: wrongOpt,
      });

      const r2 = submitQuizAnswer({
        db,
        sessionId: created.id,
        itemId: created.items[2].id,
        selectedOption: q2Row.correctOption as OptionKey,
      });

      expect(r2.session.status).toBe("completed");
      expect(r2.session.answeredCount).toBe(3);
      expect(r2.session.correctCount).toBe(2);
      expect(r2.session.accuracy).toBe(67);

      // Bookmark & mastered flags
      const flagged = updateConceptNoteFlags(db, created.items[0].questionId, {
        bookmarked: true,
        mastered: true,
      });
      expect(flagged.bookmarked).toBe(true);
      expect(flagged.mastered).toBe(true);

      // Concept notes filters
      const allNotes = listConceptNotes(db);
      expect(allNotes).toHaveLength(3);
      const wrongNotes = listConceptNotes(db, { status: "wrong" });
      expect(wrongNotes).toHaveLength(1);
      expect(wrongNotes[0].questionId).toBe(created.items[1].questionId);

      // Launch review_wrong session
      const wrongReview = await createQuizSession({
        db,
        llm,
        mode: "review_wrong",
        count: 5,
      });
      expect(wrongReview.items).toHaveLength(1);
      expect(wrongReview.items[0].questionId).toBe(created.items[1].questionId);

      // Atlas stats
      const atlas = getAtlasStats(db);
      expect(atlas.summary.exploredConcepts).toBe(3);
      expect(atlas.summary.masteredConcepts).toBe(1);
      expect(atlas.summary.bookmarkedConcepts).toBe(1);
      expect(atlas.summary.wrongConcepts).toBe(1);
      expect(atlas.summary.litDisciplines).toBe(3);
      expect(atlas.summary.completedSessions).toBe(1);

      // Full Markdown export after completion
      const finalDetail = getQuizSessionDetail(db, created.id)!;
      const finalMd = exportQuizSessionToMarkdown(finalDetail);
      expect(finalMd).toContain("核心洞见");
      expect(finalMd).toContain("跨学科关联");
      expect(finalMd).not.toContain("尚未作答");
    } finally {
      sqlite.close();
    }
  });

  it("supports AI fresh question generation in mock mode and persists to question bank", async () => {
    const { db, sqlite } = createTestDb();
    process.env.MOCK_LLM = "1";
    const llm = createMockLlm();

    try {
      const beforeCount = db.select().from(quizQuestions).all().length;

      const aiQuiz = await createQuizSession({
        db,
        llm,
        mode: "discipline",
        disciplines: ["physics", "economics"],
        count: 2,
        useAiGeneration: true,
      });

      expect(aiQuiz.items).toHaveLength(2);
      expect(aiQuiz.items.every((i) => i.source === "generated")).toBe(true);

      const afterCount = db.select().from(quizQuestions).all().length;
      expect(afterCount).toBe(beforeCount + 2);
    } finally {
      delete process.env.MOCK_LLM;
      sqlite.close();
    }
  });
});
