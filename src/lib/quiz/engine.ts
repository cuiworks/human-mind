import { nanoid } from "nanoid";
import { desc, eq, inArray } from "drizzle-orm";
import type { AppDatabase } from "@/db/client";
import {
  conceptNotes,
  quizQuestions,
  quizSessionItems,
  quizSessions,
} from "@/db/schema";
import type { LLMClient } from "@/lib/llm/client";
import { getLLMConfig, getUserProfile } from "@/lib/settings";
import {
  DISCIPLINES,
  OPTION_KEYS,
  getDifficultyLabel,
  getDisciplineInfo,
  type AtlasStatsDTO,
  type ConceptNoteDTO,
  type DifficultyKey,
  type DifficultyPreference,
  type DisciplineAtlasItem,
  type OptionKey,
  type QuizExplanation,
  type QuizItemDTO,
  type QuizMode,
  type QuizOption,
  type QuizSessionDetailDTO,
  type QuizSessionSummaryDTO,
} from "@/lib/types";
import {
  pickFallbackRevisable,
  pickQuestionsForQuiz,
  type PickableQuestion,
} from "./picker";
import { generateAcademicQuestions } from "./generator";

function parseJsonSafe<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function loadPickableQuestions(db: AppDatabase): PickableQuestion[] {
  const qs = db.select().from(quizQuestions).all();
  const notes = db.select().from(conceptNotes).all();
  const noteMap = new Map(notes.map((n) => [n.questionId, n]));

  return qs.map((q) => {
    const n = noteMap.get(q.id);
    return {
      id: q.id,
      discipline: q.discipline,
      concept: q.concept,
      difficulty: q.difficulty,
      source: q.source,
      attempts: n?.attempts ?? 0,
      lastIsCorrect:
        n?.lastIsCorrect === null || n?.lastIsCorrect === undefined
          ? null
          : n.lastIsCorrect === 1,
      bookmarked: n?.bookmarked === 1,
      mastered: n?.mastered === 1,
      lastAnsweredAt: n?.lastAnsweredAt ?? null,
    };
  });
}

export async function createQuizSession(params: {
  db: AppDatabase;
  llm?: LLMClient;
  mode?: QuizMode;
  disciplines?: string[];
  difficulty?: DifficultyPreference;
  count?: number;
  useAiGeneration?: boolean;
}): Promise<QuizSessionDetailDTO> {
  const {
    db,
    llm,
    disciplines = [],
    difficulty = "mixed",
    useAiGeneration = false,
  } = params;

  const count = Math.min(12, Math.max(1, params.count ?? 5));
  const mode: QuizMode =
    params.mode ?? (disciplines.length > 0 ? "discipline" : "explore");

  const profile = getUserProfile(db);
  const allPickable = loadPickableQuestions(db);
  const llmCfg = getLLMConfig(db);
  const canCallLLM = Boolean(llm && (llmCfg.mockMode || llmCfg.apiKey));

  if (useAiGeneration && !canCallLLM) {
    throw new Error(
      "开启「AI 现场出新题」需要先在「模型设置」配置 API Key，或开启离线演示模式。"
    );
  }

  const pickRes = pickQuestionsForQuiz({
    allQuestions: allPickable,
    mode,
    requestedDisciplines: disciplines,
    familiarDisciplines: profile.familiarDomains,
    difficulty,
    count,
    preferGeneratedOnly: useAiGeneration && (mode === "explore" || mode === "discipline"),
  });

  const finalIds = [...pickRes.selectedIds];

  // Fill shortfall via AI generation if allowed and configured
  if (
    pickRes.shortfall > 0 &&
    (mode === "explore" || mode === "discipline") &&
    canCallLLM &&
    llm
  ) {
    try {
      const existingConcepts = allPickable.map((q) => q.concept);
      const genIds = await generateAcademicQuestions({
        db,
        llm,
        disciplines: pickRes.suggestedDisciplinesForGeneration,
        count: pickRes.shortfall,
        difficulty,
        excludeConcepts: existingConcepts,
      });
      finalIds.push(...genIds);
    } catch (err) {
      // If user explicitly asked for AI generation, surface the error clearly
      if (useAiGeneration) {
        throw err;
      }
      // Otherwise fall back smoothly to revisable bank questions
    }
  }

  // If still short for explore/discipline modes, fill from least-recently-seen bank questions
  if (finalIds.length < count && (mode === "explore" || mode === "discipline")) {
    const fallbackIds = pickFallbackRevisable({
      allQuestions: allPickable,
      alreadySelectedIds: finalIds,
      requestedDisciplines: disciplines,
      difficulty,
      needed: count - finalIds.length,
    });
    finalIds.push(...fallbackIds);
  }

  if (finalIds.length === 0) {
    if (mode === "review_wrong") {
      throw new Error("当前没有待复习的错题，太棒了！去探索新学科吧。");
    }
    if (mode === "review_saved") {
      throw new Error("你还没有收藏任何概念卡片，在做题解析中点击「收藏」即可加入。");
    }
    throw new Error("当前筛选条件下暂无可用题目，请切换学科或放宽难度。");
  }

  const now = Date.now();
  const sessionId = `quiz-${nanoid(10)}`;

  db.insert(quizSessions)
    .values({
      id: sessionId,
      mode,
      disciplinesJson: JSON.stringify(disciplines),
      difficulty,
      totalQuestions: finalIds.length,
      currentIndex: 0,
      answeredCount: 0,
      correctCount: 0,
      status: "active",
      startedAt: now,
      updatedAt: now,
      completedAt: null,
    })
    .run();

  finalIds.forEach((questionId, idx) => {
    db.insert(quizSessionItems)
      .values({
        id: `qi-${nanoid(10)}`,
        sessionId,
        questionId,
        orderIndex: idx,
        selectedOption: null,
        isCorrect: null,
        answeredAt: null,
      })
      .run();
  });

  const created = getQuizSessionDetail(db, sessionId);
  if (!created) throw new Error("创建测验会话失败");
  return created;
}

export function getQuizSessionDetail(
  db: AppDatabase,
  sessionId: string
): QuizSessionDetailDTO | null {
  const sess = db
    .select()
    .from(quizSessions)
    .where(eq(quizSessions.id, sessionId))
    .get();
  if (!sess) return null;

  const itemRows = db
    .select()
    .from(quizSessionItems)
    .where(eq(quizSessionItems.sessionId, sessionId))
    .all()
    .sort((a, b) => a.orderIndex - b.orderIndex);

  const qIds = itemRows.map((i) => i.questionId);
  const qRows =
    qIds.length > 0
      ? db
          .select()
          .from(quizQuestions)
          .where(inArray(quizQuestions.id, qIds))
          .all()
      : [];
  const qMap = new Map(qRows.map((q) => [q.id, q]));

  const noteRows =
    qIds.length > 0
      ? db
          .select()
          .from(conceptNotes)
          .where(inArray(conceptNotes.questionId, qIds))
          .all()
      : [];
  const noteMap = new Map(noteRows.map((n) => [n.questionId, n]));

  const items: QuizItemDTO[] = itemRows
    .map((item): QuizItemDTO | null => {
      const q = qMap.get(item.questionId);
      if (!q) return null;
      const disc = getDisciplineInfo(q.discipline);
      const note = noteMap.get(q.id);
      const isAnswered = item.selectedOption !== null;
      const options = parseJsonSafe<QuizOption[]>(q.optionsJson, []);

      const base: QuizItemDTO = {
        id: item.id,
        orderIndex: item.orderIndex,
        questionId: q.id,
        discipline: q.discipline,
        disciplineLabel: disc.label,
        disciplineGroup: disc.group,
        disciplineColor: disc.color,
        concept: q.concept,
        difficulty: q.difficulty as DifficultyKey,
        difficultyLabel: getDifficultyLabel(q.difficulty),
        scenario: q.scenario,
        question: q.question,
        options,
        source: q.source === "generated" ? "generated" : "seed",
        selectedOption: (item.selectedOption as OptionKey | null) ?? null,
        isCorrect:
          item.isCorrect === null ? null : item.isCorrect === 1,
        answeredAt: item.answeredAt ?? null,
        bookmarked: note?.bookmarked === 1,
        mastered: note?.mastered === 1,
      };

      // Strict server-side anti-spoiler: only expose correctOption & explanation AFTER answering
      if (isAnswered) {
        base.correctOption = q.correctOption as OptionKey;
        base.explanation = parseJsonSafe<QuizExplanation>(q.explanationJson, {
          coreInsight: "",
          whyCorrect: "",
          misconceptions: "",
          crossDisciplineLink: "",
          furtherReading: [],
        });
      }

      return base;
    })
    .filter((x): x is QuizItemDTO => x !== null);

  return {
    id: sess.id,
    mode: sess.mode as QuizMode,
    disciplines: parseJsonSafe<string[]>(sess.disciplinesJson, []),
    difficulty: sess.difficulty as DifficultyPreference,
    totalQuestions: sess.totalQuestions,
    currentIndex: sess.currentIndex,
    answeredCount: sess.answeredCount,
    correctCount: sess.correctCount,
    accuracy:
      sess.answeredCount > 0
        ? Math.round((sess.correctCount / sess.answeredCount) * 100)
        : null,
    status: sess.status === "completed" ? "completed" : "active",
    startedAt: sess.startedAt,
    updatedAt: sess.updatedAt,
    completedAt: sess.completedAt ?? null,
    items,
  };
}

export function submitQuizAnswer(params: {
  db: AppDatabase;
  sessionId: string;
  itemId: string;
  selectedOption: OptionKey;
}): { session: QuizSessionDetailDTO; answeredItem: QuizItemDTO } {
  const { db, sessionId, itemId, selectedOption } = params;

  if (!OPTION_KEYS.includes(selectedOption)) {
    throw new Error("无效的选项，请选择 A / B / C / D。");
  }

  const sess = db
    .select()
    .from(quizSessions)
    .where(eq(quizSessions.id, sessionId))
    .get();
  if (!sess) {
    throw new Error("未找到该探索测验会话。");
  }

  const item = db
    .select()
    .from(quizSessionItems)
    .where(eq(quizSessionItems.id, itemId))
    .get();
  if (!item || item.sessionId !== sessionId) {
    throw new Error("未找到对应的题目记录。");
  }

  // Idempotent: if already answered, return current session without double-counting
  if (item.selectedOption !== null) {
    const existing = getQuizSessionDetail(db, sessionId)!;
    const found = existing.items.find((i) => i.id === itemId)!;
    return { session: existing, answeredItem: found };
  }

  const question = db
    .select()
    .from(quizQuestions)
    .where(eq(quizQuestions.id, item.questionId))
    .get();
  if (!question) {
    throw new Error("题目数据缺失。");
  }

  const now = Date.now();
  const isCorrect = selectedOption === question.correctOption;

  db.update(quizSessionItems)
    .set({
      selectedOption,
      isCorrect: isCorrect ? 1 : 0,
      answeredAt: now,
    })
    .where(eq(quizSessionItems.id, itemId))
    .run();

  // Upsert concept_notes
  const existingNote = db
    .select()
    .from(conceptNotes)
    .where(eq(conceptNotes.questionId, question.id))
    .get();

  if (existingNote) {
    db.update(conceptNotes)
      .set({
        attempts: existingNote.attempts + 1,
        correctAttempts: existingNote.correctAttempts + (isCorrect ? 1 : 0),
        lastSelectedOption: selectedOption,
        lastIsCorrect: isCorrect ? 1 : 0,
        lastAnsweredAt: now,
      })
      .where(eq(conceptNotes.questionId, question.id))
      .run();
  } else {
    db.insert(conceptNotes)
      .values({
        questionId: question.id,
        bookmarked: 0,
        mastered: 0,
        attempts: 1,
        correctAttempts: isCorrect ? 1 : 0,
        lastSelectedOption: selectedOption,
        lastIsCorrect: isCorrect ? 1 : 0,
        lastAnsweredAt: now,
      })
      .run();
  }

  // Recompute session progress cleanly from all items
  const allItems = db
    .select()
    .from(quizSessionItems)
    .where(eq(quizSessionItems.sessionId, sessionId))
    .all()
    .sort((a, b) => a.orderIndex - b.orderIndex);

  const answeredCount = allItems.filter((i) => i.selectedOption !== null).length;
  const correctCount = allItems.filter((i) => i.isCorrect === 1).length;
  const nextUnansweredIdx = allItems.findIndex((i) => i.selectedOption === null);
  const completed = answeredCount >= allItems.length;

  db.update(quizSessions)
    .set({
      answeredCount,
      correctCount,
      currentIndex: completed
        ? Math.max(0, allItems.length - 1)
        : nextUnansweredIdx,
      status: completed ? "completed" : "active",
      updatedAt: now,
      completedAt: completed ? now : null,
    })
    .where(eq(quizSessions.id, sessionId))
    .run();

  const updated = getQuizSessionDetail(db, sessionId)!;
  const answeredItem = updated.items.find((i) => i.id === itemId)!;
  return { session: updated, answeredItem };
}

export function listQuizSessions(db: AppDatabase): QuizSessionSummaryDTO[] {
  const rows = db
    .select()
    .from(quizSessions)
    .orderBy(desc(quizSessions.updatedAt))
    .all();

  const allItems = db.select().from(quizSessionItems).all();
  const allQuestions = db.select().from(quizQuestions).all();
  const qMap = new Map(allQuestions.map((q) => [q.id, q]));

  const itemsBySession = new Map<string, typeof allItems>();
  for (const it of allItems) {
    const arr = itemsBySession.get(it.sessionId) ?? [];
    arr.push(it);
    itemsBySession.set(it.sessionId, arr);
  }

  return rows.map((s) => {
    const sItems = (itemsBySession.get(s.id) ?? []).sort(
      (a, b) => a.orderIndex - b.orderIndex
    );
    const discLabelsSet = new Set<string>();
    const previewConcepts: string[] = [];

    for (const it of sItems) {
      const q = qMap.get(it.questionId);
      if (!q) continue;
      discLabelsSet.add(getDisciplineInfo(q.discipline).label);
      if (it.selectedOption !== null && previewConcepts.length < 3) {
        previewConcepts.push(q.concept.split("（")[0]);
      }
    }

    return {
      id: s.id,
      mode: s.mode as QuizMode,
      disciplines: parseJsonSafe<string[]>(s.disciplinesJson, []),
      difficulty: s.difficulty as DifficultyPreference,
      totalQuestions: s.totalQuestions,
      answeredCount: s.answeredCount,
      correctCount: s.correctCount,
      accuracy:
        s.answeredCount > 0
          ? Math.round((s.correctCount / s.answeredCount) * 100)
          : null,
      status: s.status === "completed" ? "completed" : "active",
      startedAt: s.startedAt,
      updatedAt: s.updatedAt,
      completedAt: s.completedAt ?? null,
      disciplineLabels: Array.from(discLabelsSet),
      previewConcepts,
    };
  });
}

export function deleteQuizSession(db: AppDatabase, sessionId: string): boolean {
  const existing = db
    .select({ id: quizSessions.id })
    .from(quizSessions)
    .where(eq(quizSessions.id, sessionId))
    .get();
  if (!existing) return false;
  db.delete(quizSessions).where(eq(quizSessions.id, sessionId)).run();
  return true;
}

export function listConceptNotes(
  db: AppDatabase,
  filter?: {
    discipline?: string;
    status?: "all" | "wrong" | "bookmarked" | "mastered";
    query?: string;
  }
): ConceptNoteDTO[] {
  const notes = db
    .select()
    .from(conceptNotes)
    .orderBy(desc(conceptNotes.lastAnsweredAt))
    .all();

  if (notes.length === 0) return [];

  const qIds = notes.map((n) => n.questionId);
  const questions = db
    .select()
    .from(quizQuestions)
    .where(inArray(quizQuestions.id, qIds))
    .all();
  const qMap = new Map(questions.map((q) => [q.id, q]));

  const qLower = filter?.query?.trim().toLowerCase() ?? "";

  const result: ConceptNoteDTO[] = [];
  for (const n of notes) {
    const q = qMap.get(n.questionId);
    if (!q) continue;

    if (filter?.discipline && q.discipline !== filter.discipline) continue;
    if (filter?.status === "wrong" && !(n.lastIsCorrect === 0 && n.mastered === 0)) {
      continue;
    }
    if (filter?.status === "bookmarked" && n.bookmarked !== 1) continue;
    if (filter?.status === "mastered" && n.mastered !== 1) continue;

    const disc = getDisciplineInfo(q.discipline);
    const explanation = parseJsonSafe<QuizExplanation>(q.explanationJson, {
      coreInsight: "",
      whyCorrect: "",
      misconceptions: "",
      crossDisciplineLink: "",
      furtherReading: [],
    });

    if (qLower) {
      const hay = `${q.concept} ${q.scenario} ${q.question} ${explanation.coreInsight} ${disc.label}`.toLowerCase();
      if (!hay.includes(qLower)) continue;
    }

    result.push({
      questionId: q.id,
      discipline: q.discipline,
      disciplineLabel: disc.label,
      disciplineGroup: disc.group,
      disciplineColor: disc.color,
      concept: q.concept,
      difficulty: q.difficulty as DifficultyKey,
      difficultyLabel: getDifficultyLabel(q.difficulty),
      scenario: q.scenario,
      question: q.question,
      options: parseJsonSafe<QuizOption[]>(q.optionsJson, []),
      correctOption: q.correctOption as OptionKey,
      explanation,
      source: q.source === "generated" ? "generated" : "seed",
      bookmarked: n.bookmarked === 1,
      mastered: n.mastered === 1,
      attempts: n.attempts,
      correctAttempts: n.correctAttempts,
      lastSelectedOption: (n.lastSelectedOption as OptionKey | null) ?? null,
      lastIsCorrect: n.lastIsCorrect === null ? null : n.lastIsCorrect === 1,
      lastAnsweredAt: n.lastAnsweredAt,
    });
  }

  return result;
}

export function updateConceptNoteFlags(
  db: AppDatabase,
  questionId: string,
  patch: { bookmarked?: boolean; mastered?: boolean }
): { questionId: string; bookmarked: boolean; mastered: boolean } {
  const existing = db
    .select()
    .from(conceptNotes)
    .where(eq(conceptNotes.questionId, questionId))
    .get();

  if (!existing) {
    throw new Error("请先作答该题目解锁概念后再收藏或标记掌握。");
  }

  const nextBookmarked =
    patch.bookmarked !== undefined ? (patch.bookmarked ? 1 : 0) : existing.bookmarked;
  const nextMastered =
    patch.mastered !== undefined ? (patch.mastered ? 1 : 0) : existing.mastered;

  db.update(conceptNotes)
    .set({
      bookmarked: nextBookmarked,
      mastered: nextMastered,
    })
    .where(eq(conceptNotes.questionId, questionId))
    .run();

  return {
    questionId,
    bookmarked: nextBookmarked === 1,
    mastered: nextMastered === 1,
  };
}

export function getAtlasStats(db: AppDatabase): AtlasStatsDTO {
  const allQuestions = db.select().from(quizQuestions).all();
  const allNotes = db.select().from(conceptNotes).all();
  const allSessions = db
    .select()
    .from(quizSessions)
    .orderBy(quizSessions.startedAt)
    .all();
  const profile = getUserProfile(db);
  const familiarSet = new Set(profile.familiarDomains);

  const noteMap = new Map(allNotes.map((n) => [n.questionId, n]));

  const disciplines: DisciplineAtlasItem[] = DISCIPLINES.map((d) => {
    const qs = allQuestions.filter((q) => q.discipline === d.key);
    let exploredCount = 0;
    let masteredCount = 0;
    let attempts = 0;
    let correctAttempts = 0;

    for (const q of qs) {
      const n = noteMap.get(q.id);
      if (n && n.attempts > 0) {
        exploredCount++;
        if (n.mastered === 1) masteredCount++;
        attempts += n.attempts;
        correctAttempts += n.correctAttempts;
      }
    }

    return {
      key: d.key,
      label: d.label,
      group: d.group,
      color: d.color,
      totalInBank: qs.length,
      exploredCount,
      masteredCount,
      attempts,
      correctAttempts,
      accuracy:
        attempts > 0 ? Math.round((correctAttempts / attempts) * 100) : null,
      isFamiliar: familiarSet.has(d.key),
    };
  });

  // Recommend least-explored unfamiliar disciplines to broaden horizons
  const recommendedDisciplines = [...disciplines]
    .sort((a, b) => {
      const aFam = a.isFamiliar ? 1 : 0;
      const bFam = b.isFamiliar ? 1 : 0;
      if (aFam !== bFam) return aFam - bFam;
      if (a.exploredCount !== b.exploredCount) {
        return a.exploredCount - b.exploredCount;
      }
      return (a.accuracy ?? -1) - (b.accuracy ?? -1);
    })
    .slice(0, 4);

  const totalAttempts = allNotes.reduce((acc, n) => acc + n.attempts, 0);
  const totalCorrect = allNotes.reduce((acc, n) => acc + n.correctAttempts, 0);
  const completedSessions = allSessions.filter((s) => s.status === "completed");

  const timeline = completedSessions.map((s, idx) => {
    const d = new Date(s.completedAt ?? s.updatedAt);
    const dateLabel = `${d.getMonth() + 1}/${d.getDate()}`;
    return {
      index: idx + 1,
      sessionId: s.id,
      dateLabel,
      accuracy:
        s.totalQuestions > 0
          ? Math.round((s.correctCount / s.totalQuestions) * 100)
          : 0,
      correctCount: s.correctCount,
      totalQuestions: s.totalQuestions,
    };
  });

  return {
    summary: {
      totalQuestionsInBank: allQuestions.length,
      exploredConcepts: allNotes.filter((n) => n.attempts > 0).length,
      masteredConcepts: allNotes.filter((n) => n.mastered === 1).length,
      bookmarkedConcepts: allNotes.filter((n) => n.bookmarked === 1).length,
      wrongConcepts: allNotes.filter(
        (n) => n.attempts > 0 && n.lastIsCorrect === 0 && n.mastered === 0
      ).length,
      litDisciplines: disciplines.filter((d) => d.exploredCount > 0).length,
      totalDisciplines: disciplines.length,
      completedSessions: completedSessions.length,
      overallAccuracy:
        totalAttempts > 0
          ? Math.round((totalCorrect / totalAttempts) * 100)
          : null,
    },
    disciplines,
    recommendedDisciplines,
    timeline,
  };
}
