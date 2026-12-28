import type {
  DifficultyPreference,
  DisciplineKey,
  QuizMode,
} from "@/lib/types";

export interface PickableQuestion {
  id: string;
  discipline: string;
  concept: string;
  difficulty: string;
  source: string;
  attempts: number;
  lastIsCorrect: boolean | null;
  bookmarked: boolean;
  mastered: boolean;
  lastAnsweredAt: number | null;
}

export interface PickResult {
  selectedIds: string[];
  shortfall: number;
  suggestedDisciplinesForGeneration: DisciplineKey[];
}

/**
 * Selects a horizon-broadening set of multiple-choice questions:
 * - In "explore" mode (blind box): prioritizes disciplines NOT marked as familiar,
 *   unseen questions first, and spreads across distinct disciplines for breadth!
 * - In "discipline" mode: filters to requested disciplines, unseen first.
 * - In "review_wrong" mode: picks questions whose last answer was wrong (or ever missed & not mastered).
 * - In "review_saved" mode: picks bookmarked questions.
 */
export function pickQuestionsForQuiz(params: {
  allQuestions: PickableQuestion[];
  mode: QuizMode;
  requestedDisciplines: string[];
  familiarDisciplines: string[];
  difficulty: DifficultyPreference;
  count: number;
  preferGeneratedOnly?: boolean;
  rng?: () => number;
}): PickResult {
  const {
    allQuestions,
    mode,
    requestedDisciplines,
    familiarDisciplines,
    difficulty,
    count,
    preferGeneratedOnly = false,
    rng = Math.random,
  } = params;

  const familiarSet = new Set(familiarDisciplines);
  const requestedSet = new Set(requestedDisciplines);

  const shuffle = <T>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  if (preferGeneratedOnly) {
    // Caller explicitly wants freshly AI-generated questions
    const discPool = buildGenerationDisciplines(
      requestedDisciplines,
      familiarDisciplines,
      allQuestions
    );
    return {
      selectedIds: [],
      shortfall: count,
      suggestedDisciplinesForGeneration: discPool,
    };
  }

  // Review modes draw strictly from matching existing questions
  if (mode === "review_wrong") {
    const wrongPool = allQuestions.filter(
      (q) => q.attempts > 0 && q.lastIsCorrect === false && !q.mastered
    );
    const chosen = shuffle(wrongPool)
      .sort((a, b) => (a.lastAnsweredAt ?? 0) - (b.lastAnsweredAt ?? 0))
      .slice(0, count);
    return {
      selectedIds: chosen.map((q) => q.id),
      shortfall: 0,
      suggestedDisciplinesForGeneration: [],
    };
  }

  if (mode === "review_saved") {
    const savedPool = allQuestions.filter((q) => q.bookmarked);
    const chosen = shuffle(savedPool)
      .sort((a, b) => (a.lastAnsweredAt ?? 0) - (b.lastAnsweredAt ?? 0))
      .slice(0, count);
    return {
      selectedIds: chosen.map((q) => q.id),
      shortfall: 0,
      suggestedDisciplinesForGeneration: [],
    };
  }

  // Filter by requested disciplines if in discipline mode (or disciplines specified)
  const pool =
    requestedSet.size > 0
      ? allQuestions.filter((q) => requestedSet.has(q.discipline))
      : [...allQuestions];

  // Filter by difficulty if specific difficulty requested
  const difficultyMatches =
    difficulty === "mixed"
      ? pool
      : pool.filter((q) => q.difficulty === difficulty);

  // If specific difficulty has candidates, prioritize them; otherwise allow fallback after
  const primaryPool =
    difficultyMatches.length > 0 ? difficultyMatches : pool;

  // Score each question so unseen + unfamiliar + less-explored disciplines float to the top
  const disciplineExposure = new Map<string, number>();
  for (const q of allQuestions) {
    const prev = disciplineExposure.get(q.discipline) ?? 0;
    disciplineExposure.set(q.discipline, prev + (q.attempts > 0 ? 1 : 0));
  }

  const scoreQuestion = (q: PickableQuestion): number => {
    let score = 0;
    // Unseen questions strongly preferred
    if (q.attempts === 0) score += 100;
    else if (q.lastIsCorrect === false) score += 40;
    else if (!q.mastered) score += 20;

    // In explore mode, strongly prefer unfamiliar disciplines to broaden horizons
    if (requestedSet.size === 0 && !familiarSet.has(q.discipline)) {
      score += 50;
    }

    // Prefer disciplines with lower total exploration count
    const exposure = disciplineExposure.get(q.discipline) ?? 0;
    score += Math.max(0, 20 - exposure * 4);

    // Slight randomness for variety
    score += rng() * 12;
    return score;
  };

  // Prioritize unseen candidates first; track unseen pool size to detect shortfall for AI generation
  const unseenCount = primaryPool.filter((q) => q.attempts === 0).length;

  const ranked = [...primaryPool].sort(
    (a, b) => scoreQuestion(b) - scoreQuestion(a)
  );

  // Pick with discipline diversity: try not to repeat a discipline until we run out of distinct ones
  const picked: PickableQuestion[] = [];
  const pickedIds = new Set<string>();
  const usedDisciplines = new Set<string>();

  // Pass 1: pick unseen across distinct disciplines
  for (const q of ranked) {
    if (picked.length >= count) break;
    if (q.attempts === 0 && !usedDisciplines.has(q.discipline)) {
      picked.push(q);
      pickedIds.add(q.id);
      usedDisciplines.add(q.discipline);
    }
  }

  // Pass 2: pick remaining unseen (allowing repeated disciplines if count > unique disciplines)
  for (const q of ranked) {
    if (picked.length >= count) break;
    if (q.attempts === 0 && !pickedIds.has(q.id)) {
      picked.push(q);
      pickedIds.add(q.id);
    }
  }

  const shortfall = Math.max(0, count - picked.length);

  // If still short (caller may fill via AI generation, or fall back to least-recently-seen)
  const suggestedDisciplinesForGeneration = buildGenerationDisciplines(
    requestedDisciplines,
    familiarDisciplines,
    allQuestions
  );

  // Also note: if unseenCount < count, we report shortfall so engine can optionally generate fresh ones
  // If engine cannot generate (no API key), engine can call pickFallbackRevisable()
  void unseenCount;

  return {
    selectedIds: picked.map((q) => q.id),
    shortfall,
    suggestedDisciplinesForGeneration,
  };
}

export function pickFallbackRevisable(params: {
  allQuestions: PickableQuestion[];
  alreadySelectedIds: string[];
  requestedDisciplines: string[];
  difficulty: DifficultyPreference;
  needed: number;
}): string[] {
  const {
    allQuestions,
    alreadySelectedIds,
    requestedDisciplines,
    difficulty,
    needed,
  } = params;
  if (needed <= 0) return [];

  const exclude = new Set(alreadySelectedIds);
  const reqSet = new Set(requestedDisciplines);

  let candidates = allQuestions.filter(
    (q) => !exclude.has(q.id) && (reqSet.size === 0 || reqSet.has(q.discipline))
  );

  if (difficulty !== "mixed") {
    const diffFiltered = candidates.filter((q) => q.difficulty === difficulty);
    if (diffFiltered.length >= needed) {
      candidates = diffFiltered;
    }
  }

  // Oldest answered first, prioritizing ones previously missed
  candidates.sort((a, b) => {
    const aWrong = a.lastIsCorrect === false ? 0 : 1;
    const bWrong = b.lastIsCorrect === false ? 0 : 1;
    if (aWrong !== bWrong) return aWrong - bWrong;
    return (a.lastAnsweredAt ?? 0) - (b.lastAnsweredAt ?? 0);
  });

  return candidates.slice(0, needed).map((q) => q.id);
}

function buildGenerationDisciplines(
  requestedDisciplines: string[],
  familiarDisciplines: string[],
  allQuestions: PickableQuestion[]
): DisciplineKey[] {
  if (requestedDisciplines.length > 0) {
    return requestedDisciplines as DisciplineKey[];
  }
  const familiarSet = new Set(familiarDisciplines);
  const exposure = new Map<string, number>();
  for (const q of allQuestions) {
    exposure.set(
      q.discipline,
      (exposure.get(q.discipline) ?? 0) + (q.attempts > 0 ? 1 : 0)
    );
  }
  const allDiscs = Array.from(new Set(allQuestions.map((q) => q.discipline)));
  allDiscs.sort((a, b) => {
    const aFam = familiarSet.has(a) ? 1 : 0;
    const bFam = familiarSet.has(b) ? 1 : 0;
    if (aFam !== bFam) return aFam - bFam;
    return (exposure.get(a) ?? 0) - (exposure.get(b) ?? 0);
  });
  return allDiscs.slice(0, 5) as DisciplineKey[];
}
