export const DISCIPLINES = [
  { key: "physics", label: "物理学", group: "自然科学", color: "#3a5a8c" },
  { key: "biology", label: "生物学与演化", group: "生命科学", color: "#3d6b52" },
  { key: "math_cs", label: "数学与信息论", group: "形式科学", color: "#4c518a" },
  { key: "neuroscience", label: "脑科学与医学", group: "生命科学", color: "#2f6e78" },
  { key: "earth_astro", label: "地球与天文学", group: "自然科学", color: "#466882" },
  { key: "economics", label: "经济学与博弈论", group: "社会科学", color: "#8c5b32" },
  { key: "psychology", label: "心理学与认知", group: "社会科学", color: "#7d4a6f" },
  { key: "sociology", label: "社会学与人类学", group: "社会科学", color: "#6b5a42" },
  { key: "law_politics", label: "法学与政治学", group: "社会科学", color: "#4b5b6b" },
  { key: "history", label: "历史与文明史", group: "人文学科", color: "#874a38" },
  { key: "philosophy", label: "哲学与科学哲学", group: "人文学科", color: "#58487a" },
  { key: "art_aesthetics", label: "艺术史与美学", group: "人文学科", color: "#8f4d57" },
] as const;

export type DisciplineKey = (typeof DISCIPLINES)[number]["key"];

export const DISCIPLINE_MAP: Record<
  DisciplineKey,
  (typeof DISCIPLINES)[number]
> = Object.fromEntries(
  DISCIPLINES.map((d) => [d.key, d])
) as Record<DisciplineKey, (typeof DISCIPLINES)[number]>;

export function getDisciplineInfo(key: string): {
  key: string;
  label: string;
  group: string;
  color: string;
} {
  return (
    DISCIPLINE_MAP[key as DisciplineKey] ?? {
      key,
      label: key,
      group: "跨学科",
      color: "#4a6591",
    }
  );
}

export function getDisciplineLabel(key: string): string {
  return getDisciplineInfo(key).label;
}

export const DIFFICULTIES = [
  { key: "intro", label: "入门通识" },
  { key: "intermediate", label: "进阶机制" },
  { key: "deep", label: "深度跨界" },
] as const;

export type DifficultyKey = (typeof DIFFICULTIES)[number]["key"];
export type DifficultyPreference = "mixed" | DifficultyKey;

export function getDifficultyLabel(key: string): string {
  if (key === "mixed") return "综合循序";
  return DIFFICULTIES.find((d) => d.key === key)?.label ?? key;
}

export const OPTION_KEYS = ["A", "B", "C", "D"] as const;
export type OptionKey = (typeof OPTION_KEYS)[number];

export interface QuizOption {
  key: OptionKey;
  text: string;
}

export interface QuizExplanation {
  coreInsight: string;
  whyCorrect: string;
  misconceptions: string;
  crossDisciplineLink: string;
  furtherReading: string[];
}

export interface SeedQuestion {
  id: string;
  discipline: DisciplineKey;
  concept: string;
  difficulty: DifficultyKey;
  scenario: string;
  question: string;
  options: QuizOption[];
  correctOption: OptionKey;
  explanation: QuizExplanation;
}

export type QuizMode =
  | "explore"
  | "discipline"
  | "review_wrong"
  | "review_saved";

export interface QuizItemDTO {
  id: string;
  orderIndex: number;
  questionId: string;
  discipline: string;
  disciplineLabel: string;
  disciplineGroup: string;
  disciplineColor: string;
  concept: string;
  difficulty: DifficultyKey;
  difficultyLabel: string;
  scenario: string;
  question: string;
  options: QuizOption[];
  source: "seed" | "generated";
  // Answered state
  selectedOption: OptionKey | null;
  isCorrect: boolean | null;
  answeredAt: number | null;
  // Strictly omitted (undefined) until selectedOption !== null (server-side anti-spoiler)
  correctOption?: OptionKey;
  explanation?: QuizExplanation;
  // User concept note state
  bookmarked: boolean;
  mastered: boolean;
}

export interface QuizSessionSummaryDTO {
  id: string;
  mode: QuizMode;
  disciplines: string[];
  difficulty: DifficultyPreference;
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  accuracy: number | null;
  status: "active" | "completed";
  startedAt: number;
  updatedAt: number;
  completedAt: number | null;
  disciplineLabels: string[];
  previewConcepts: string[];
}

export interface QuizSessionDetailDTO {
  id: string;
  mode: QuizMode;
  disciplines: string[];
  difficulty: DifficultyPreference;
  totalQuestions: number;
  currentIndex: number;
  answeredCount: number;
  correctCount: number;
  accuracy: number | null;
  status: "active" | "completed";
  startedAt: number;
  updatedAt: number;
  completedAt: number | null;
  items: QuizItemDTO[];
}

export interface ConceptNoteDTO {
  questionId: string;
  discipline: string;
  disciplineLabel: string;
  disciplineGroup: string;
  disciplineColor: string;
  concept: string;
  difficulty: DifficultyKey;
  difficultyLabel: string;
  scenario: string;
  question: string;
  options: QuizOption[];
  correctOption: OptionKey;
  explanation: QuizExplanation;
  source: "seed" | "generated";
  bookmarked: boolean;
  mastered: boolean;
  attempts: number;
  correctAttempts: number;
  lastSelectedOption: OptionKey | null;
  lastIsCorrect: boolean | null;
  lastAnsweredAt: number;
}

export interface DisciplineAtlasItem {
  key: DisciplineKey;
  label: string;
  group: string;
  color: string;
  totalInBank: number;
  exploredCount: number;
  masteredCount: number;
  attempts: number;
  correctAttempts: number;
  accuracy: number | null;
  isFamiliar: boolean;
}

export interface AtlasStatsDTO {
  summary: {
    totalQuestionsInBank: number;
    exploredConcepts: number;
    masteredConcepts: number;
    bookmarkedConcepts: number;
    wrongConcepts: number;
    litDisciplines: number;
    totalDisciplines: number;
    completedSessions: number;
    overallAccuracy: number | null;
  };
  disciplines: DisciplineAtlasItem[];
  recommendedDisciplines: DisciplineAtlasItem[];
  timeline: {
    index: number;
    sessionId: string;
    dateLabel: string;
    accuracy: number;
    correctCount: number;
    totalQuestions: number;
  }[];
}

export interface UserProfileDTO {
  occupation: string;
  industry: string;
  familiarDomains: string[];
  notes: string;
  onboarded: boolean;
}
