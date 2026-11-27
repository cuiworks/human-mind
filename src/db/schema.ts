import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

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

export const phenomena = sqliteTable("phenomena", {
  id: text("id").primaryKey(),
  domain: text("domain").notNull(),
  title: text("title").notNull(),
  background: text("background").notNull(),
  hiddenJson: text("hidden_json").notNull(),
  verifyHintsJson: text("verify_hints_json").notNull(),
  source: text("source").notNull().default("seed"),
  usedAt: integer("used_at"),
  createdAt: integer("created_at").notNull(),
});

export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(),
  phenomenonId: text("phenomenon_id")
    .notNull()
    .references(() => phenomena.id),
  stage: integer("stage").notNull().default(2),
  status: text("status").notNull().default("active"),
  stageReady: integer("stage_ready").notNull().default(0),
  stageReadyReason: text("stage_ready_reason").notNull().default(""),
  unverifiedAssumptionsJson: text("unverified_assumptions_json")
    .notNull()
    .default("[]"),
  skippedStagesJson: text("skipped_stages_json").notNull().default("[]"),
  startedAt: integer("started_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  completedAt: integer("completed_at"),
});

export const messages = sqliteTable("messages", {
  id: text("id").primaryKey(),
  sessionId: text("session_id")
    .notNull()
    .references(() => sessions.id, { onDelete: "cascade" }),
  stage: integer("stage").notNull(),
  role: text("role").notNull(),
  content: text("content").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const ideas = sqliteTable("ideas", {
  id: text("id").primaryKey(),
  sessionId: text("session_id")
    .notNull()
    .references(() => sessions.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  targetDomain: text("target_domain").notNull(),
  isSoftwareOrAI: integer("is_software_or_ai").notNull().default(0),
  mechanismBorrowed: text("mechanism_borrowed").notNull().default(""),
  createdAt: integer("created_at").notNull(),
});

export const blindSpotObservations = sqliteTable("blind_spot_observations", {
  id: text("id").primaryKey(),
  sessionId: text("session_id")
    .notNull()
    .references(() => sessions.id, { onDelete: "cascade" }),
  messageId: text("message_id"),
  tag: text("tag").notNull(),
  evidence: text("evidence").notNull(),
  confidence: real("confidence").notNull().default(0.7),
  userVerdict: text("user_verdict"),
  createdAt: integer("created_at").notNull(),
});

export const evaluations = sqliteTable("evaluations", {
  id: text("id").primaryKey(),
  sessionId: text("session_id")
    .notNull()
    .unique()
    .references(() => sessions.id, { onDelete: "cascade" }),
  breadth: integer("breadth").notNull(),
  abstraction: integer("abstraction").notNull(),
  connection: integer("connection").notNull(),
  novelty: integer("novelty").notNull(),
  needAuthenticity: integer("need_authenticity").notNull(),
  rationaleJson: text("rationale_json").notNull(),
  improvementsJson: text("improvements_json").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const validationTasks = sqliteTable("validation_tasks", {
  id: text("id").primaryKey(),
  sessionId: text("session_id")
    .notNull()
    .references(() => sessions.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  title: text("title").notNull(),
  stepsJson: text("steps_json").notNull(),
  questionsJson: text("questions_json").notNull().default("[]"),
  findings: text("findings").notNull().default(""),
  coachReview: text("coach_review").notNull().default(""),
  status: text("status").notNull().default("pending"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});
