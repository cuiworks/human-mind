import { describe, expect, it } from "vitest";
import { SEED_QUESTIONS } from "@/data/seed-questions";
import { DISCIPLINES, OPTION_KEYS } from "@/lib/types";

describe("seed academic question bank integrity", () => {
  it("covers all 12 disciplines with at least 3 questions each", () => {
    expect(SEED_QUESTIONS.length).toBeGreaterThanOrEqual(36);
    const ids = new Set(SEED_QUESTIONS.map((q) => q.id));
    expect(ids.size).toBe(SEED_QUESTIONS.length);

    for (const d of DISCIPLINES) {
      const count = SEED_QUESTIONS.filter((q) => q.discipline === d.key).length;
      expect(count).toBeGreaterThanOrEqual(3);
    }
  });

  it("ensures every question has valid A/B/C/D options, explanation, and balanced answer keys", () => {
    const keyCounts: Record<string, number> = { A: 0, B: 0, C: 0, D: 0 };

    for (const q of SEED_QUESTIONS) {
      expect(q.options.map((o) => o.key)).toEqual([...OPTION_KEYS]);
      expect(OPTION_KEYS).toContain(q.correctOption);
      keyCounts[q.correctOption]++;

      expect(q.scenario.trim().length).toBeGreaterThan(20);
      expect(q.question.trim().length).toBeGreaterThan(8);
      expect(q.explanation.coreInsight.trim().length).toBeGreaterThan(8);
      expect(q.explanation.whyCorrect.trim().length).toBeGreaterThan(20);
      expect(q.explanation.misconceptions.trim().length).toBeGreaterThan(10);
      expect(q.explanation.crossDisciplineLink.trim().length).toBeGreaterThan(10);
      expect(q.explanation.furtherReading.length).toBeGreaterThanOrEqual(1);
    }

    // No single option key should dominate the seed bank
    for (const k of OPTION_KEYS) {
      expect(keyCounts[k]).toBeGreaterThanOrEqual(6);
      expect(keyCounts[k]).toBeLessThanOrEqual(12);
    }
  });
});
