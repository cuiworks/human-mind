import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const userProfile = sqliteTable("user_profile", {
  id: integer("id").primaryKey(),
  occupation: text("occupation").notNull().default(""),
  industry: text("industry").notNull().default(""),
  familiarDomains: text("familiar_domains").notNull().default("[]"),
  notes: text("notes").notNull().default(""),
  onboarded: integer("onboarded").notNull().default(0),
  updatedAt: integer("updated_at").notNull(),
});

export const quizQuestions = sqliteTable("quiz_questions", {
  id: text("id").primaryKey(),
  discipline: text("discipline").notNull(),
  concept: text("concept").notNull(),
  difficulty: text("difficulty").notNull().default("intro"),
  scenario: text("scenario").notNull(),
  question: text("question").notNull(),
  optionsJson: text("options_json").notNull(),
  correctOption: text("correct_option").notNull(),
  explanationJson: text("explanation_json").notNull(),
  source: text("source").notNull().default("seed"),
  createdAt: integer("created_at").notNull(),
});

export const quizSessions = sqliteTable("quiz_sessions", {
  id: text("id").primaryKey(),
  mode: text("mode").notNull().default("explore"),
  disciplinesJson: text("disciplines_json").notNull().default("[]"),
  difficulty: text("difficulty").notNull().default("mixed"),
  totalQuestions: integer("total_questions").notNull(),
  currentIndex: integer("current_index").notNull().default(0),
  answeredCount: integer("answered_count").notNull().default(0),
  correctCount: integer("correct_count").notNull().default(0),
  status: text("status").notNull().default("active"),
  startedAt: integer("started_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  completedAt: integer("completed_at"),
});

export const quizSessionItems = sqliteTable("quiz_session_items", {
  id: text("id").primaryKey(),
  sessionId: text("session_id")
    .notNull()
    .references(() => quizSessions.id, { onDelete: "cascade" }),
  questionId: text("question_id")
    .notNull()
    .references(() => quizQuestions.id, { onDelete: "cascade" }),
  orderIndex: integer("order_index").notNull(),
  selectedOption: text("selected_option"),
  isCorrect: integer("is_correct"),
  answeredAt: integer("answered_at"),
});

export const conceptNotes = sqliteTable("concept_notes", {
  questionId: text("question_id")
    .primaryKey()
    .references(() => quizQuestions.id, { onDelete: "cascade" }),
  bookmarked: integer("bookmarked").notNull().default(0),
  mastered: integer("mastered").notNull().default(0),
  attempts: integer("attempts").notNull().default(0),
  correctAttempts: integer("correct_attempts").notNull().default(0),
  lastSelectedOption: text("last_selected_option"),
  lastIsCorrect: integer("last_is_correct"),
  lastAnsweredAt: integer("last_answered_at").notNull(),
});
