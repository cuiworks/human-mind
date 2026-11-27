import { z } from "zod";
import { asc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import type { AppDatabase } from "@/db/client";
import {
  blindSpotObservations,
  evaluations,
  ideas,
  messages,
  phenomena,
  sessions,
  validationTasks,
} from "@/db/schema";
import type { LLMClient } from "@/lib/llm/client";
import type { EvaluationDTO, ValidationTaskDTO } from "@/lib/types";
import { buildEvaluationMessages } from "./prompts";
import { rowToFullPhenomenon } from "./picker";

const ScoreInt = z.number().int().min(1).max(10);

export const EvaluationResultSchema = z.object({
  scores: z.object({
    breadth: ScoreInt,
    abstraction: ScoreInt,
    connection: ScoreInt,
    novelty: ScoreInt,
    needAuthenticity: ScoreInt,
  }),
  rationale: z.object({
    breadth: z.string().min(2),
    abstraction: z.string().min(2),
    connection: z.string().min(2),
    novelty: z.string().min(2),
    needAuthenticity: z.string().min(2),
  }),
  improvements: z.array(z.string().min(2)).min(1),
  validationTasks: z
    .array(
      z.object({
        type: z.enum(["observation", "interview"]),
        title: z.string().min(2),
        steps: z.array(z.string().min(2)).min(1),
        questions: z.array(z.string()).default([]),
      })
    )
    .min(1),
});

export async function generateAndSaveEvaluation(params: {
  db: AppDatabase;
  llm: LLMClient;
  sessionId: string;
}): Promise<{ evaluation: EvaluationDTO; tasks: ValidationTaskDTO[] }> {
  const { db, llm, sessionId } = params;

  const sessionRow = db
    .select()
    .from(sessions)
    .where(eq(sessions.id, sessionId))
    .get();
  if (!sessionRow) {
    throw new Error("训练会话不存在");
  }

  // If evaluation already exists, return it
  const existingEval = db
    .select()
    .from(evaluations)
    .where(eq(evaluations.sessionId, sessionId))
    .get();
  if (existingEval) {
    const existingTasks = db
      .select()
      .from(validationTasks)
      .where(eq(validationTasks.sessionId, sessionId))
      .all();
    return {
      evaluation: rowToEvaluationDTO(existingEval),
      tasks: existingTasks.map((t) => rowToTaskDTO(t)),
    };
  }

  const phenRow = db
    .select()
    .from(phenomena)
    .where(eq(phenomena.id, sessionRow.phenomenonId))
    .get();
  if (!phenRow) throw new Error("关联现象不存在");

  const phen = rowToFullPhenomenon(phenRow);
  const allMessages = db
    .select()
    .from(messages)
    .where(eq(messages.sessionId, sessionId))
    .orderBy(asc(messages.createdAt))
    .all();

  const ideaRows = db
    .select()
    .from(ideas)
    .where(eq(ideas.sessionId, sessionId))
    .all()
    .map((r) => ({
      ...r,
      isSoftwareOrAI: r.isSoftwareOrAI === 1,
    }));

  const bsRows = db
    .select()
    .from(blindSpotObservations)
    .where(eq(blindSpotObservations.sessionId, sessionId))
    .all();

  let skippedStages: number[] = [];
  try {
    skippedStages = JSON.parse(sessionRow.skippedStagesJson);
  } catch {
    skippedStages = [];
  }

  let result: z.infer<typeof EvaluationResultSchema>;
  try {
    result = await llm.chatJSON(
      buildEvaluationMessages({
        phenomenon: phen,
        allMessages,
        ideas: ideaRows,
        blindSpots: bsRows.map((b) => ({ tag: b.tag, evidence: b.evidence })),
        skippedStages,
      }),
      EvaluationResultSchema,
      { temperature: 0.3, purpose: "evaluate", stage: 8 }
    );
  } catch {
    // Graceful deterministic fallback if provider fails JSON schema twice
    result = {
      scores: {
        breadth: 6,
        abstraction: 6,
        connection: ideaRows.length >= 3 ? 7 : 5,
        novelty: ideaRows.some((i) => !i.isSoftwareOrAI) ? 6 : 4,
        needAuthenticity: 5,
      },
      rationale: {
        breadth: "评估模型返回格式异常，已按本场对话记录生成保守基线评分。",
        abstraction: "请结合本场机制分析与揭晓的隐藏底牌自行对照复盘。",
        connection: `本场共记录 ${ideaRows.length} 个跨领域构想。`,
        novelty: "建议重点核查构想是否超越表层形式迁移。",
        needAuthenticity: "建议通过下方现实观察与访谈验证关键假设。",
      },
      improvements: [
        "对照揭晓的隐藏底牌，标出你在机制拆解阶段遗漏的利益相关方。",
        "为每个构想补写一条“最可能让它失败的现实阻碍”。",
        "完成至少一次面对面的现场观察或非同行访谈并回填发现。",
      ],
      validationTasks: [
        {
          type: "observation",
          title: `围绕「${phen.title}」迁移场景做 30 分钟现实观察`,
          steps: [
            "选定你最看好构想对应的真实物理场景，现场观察 30 分钟。",
            "记录至少 5 条参与者的真实行为与你预期不一致的地方。",
            "回到任务页填写观察记录，检验原先的假设。",
          ],
          questions: [],
        },
        {
          type: "interview",
          title: "访谈 2 位真实目标群体（非同行朋友）",
          steps: [
            "不介绍你的方案，只聊对方最近一次遇到的相关难题。",
            "追问对方目前怎么解决、花多少时间或金钱。",
          ],
          questions: [
            "最近一次遇到类似麻烦是什么时候？当时怎么处理的？",
            "你现在最不满意的环节是什么？为什么一直没换更好的办法？",
          ],
        },
      ],
    };
  }

  const now = Date.now();
  const evalId = `eval-${nanoid(10)}`;
  const evalRow = {
    id: evalId,
    sessionId,
    breadth: result.scores.breadth,
    abstraction: result.scores.abstraction,
    connection: result.scores.connection,
    novelty: result.scores.novelty,
    needAuthenticity: result.scores.needAuthenticity,
    rationaleJson: JSON.stringify(result.rationale),
    improvementsJson: JSON.stringify(result.improvements),
    createdAt: now,
  };
  db.insert(evaluations).values(evalRow).run();

  const savedTasks: ValidationTaskDTO[] = [];
  for (const t of result.validationTasks.slice(0, 3)) {
    const taskRow = {
      id: `task-${nanoid(10)}`,
      sessionId,
      type: t.type,
      title: t.title,
      stepsJson: JSON.stringify(t.steps),
      questionsJson: JSON.stringify(t.questions ?? []),
      findings: "",
      coachReview: "",
      status: "pending",
      createdAt: now,
      updatedAt: now,
    };
    db.insert(validationTasks).values(taskRow).run();
    savedTasks.push(rowToTaskDTO(taskRow));
  }

  return {
    evaluation: rowToEvaluationDTO(evalRow),
    tasks: savedTasks,
  };
}

export function rowToEvaluationDTO(
  row: typeof evaluations.$inferSelect
): EvaluationDTO {
  let rationale = {
    breadth: "",
    abstraction: "",
    connection: "",
    novelty: "",
    needAuthenticity: "",
  };
  let improvements: string[] = [];
  try {
    rationale = JSON.parse(row.rationaleJson);
  } catch {
    // ignore
  }
  try {
    improvements = JSON.parse(row.improvementsJson);
  } catch {
    // ignore
  }
  return {
    id: row.id,
    sessionId: row.sessionId,
    scores: {
      breadth: row.breadth,
      abstraction: row.abstraction,
      connection: row.connection,
      novelty: row.novelty,
      needAuthenticity: row.needAuthenticity,
    },
    rationale,
    improvements,
    createdAt: row.createdAt,
  };
}

export function rowToTaskDTO(
  row: typeof validationTasks.$inferSelect,
  sessionTitle?: string
): ValidationTaskDTO {
  let steps: string[] = [];
  let questions: string[] = [];
  try {
    steps = JSON.parse(row.stepsJson);
  } catch {
    // ignore
  }
  try {
    questions = JSON.parse(row.questionsJson);
  } catch {
    // ignore
  }
  return {
    id: row.id,
    sessionId: row.sessionId,
    sessionTitle,
    type: row.type === "interview" ? "interview" : "observation",
    title: row.title,
    steps,
    questions,
    findings: row.findings,
    coachReview: row.coachReview,
    status: row.status === "completed" ? "completed" : "pending",
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
