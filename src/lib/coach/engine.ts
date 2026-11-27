import { z } from "zod";
import { asc, desc, eq } from "drizzle-orm";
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
import type { LLMClient, ChatMessage } from "@/lib/llm/client";
import type {
  BlindSpotObservationDTO,
  EvaluationDTO,
  FullPhenomenon,
  IdeaDTO,
  PublicPhenomenon,
  ValidationTaskDTO,
} from "@/lib/types";
import { getUserProfile } from "@/lib/settings";
import { aggregateBlindSpots, selectBlindSpotsForPrompt } from "./blindspots";
import { checkCoachOutput } from "./guards";
import { pickOrGeneratePhenomenon, rowToFullPhenomenon } from "./picker";
import {
  buildCoachSystemPrompt,
  buildObserverMessages,
  buildOpeningMessages,
} from "./prompts";
import { evaluateStageGate, getStageDef, type StageGateResult } from "./stages";
import {
  generateAndSaveEvaluation,
  rowToEvaluationDTO,
  rowToTaskDTO,
} from "./evaluator";

const coerceBool = z.preprocess((v) => {
  if (typeof v === "boolean") return v;
  if (typeof v === "string") return v.toLowerCase() === "true";
  return false;
}, z.boolean());

const coerceArray = <T extends z.ZodTypeAny>(item: T) =>
  z.preprocess((v) => (Array.isArray(v) ? v : []), z.array(item));

export const ObserverResultSchema = z.object({
  stageReady: coerceBool.default(false),
  reason: z.preprocess((v) => (typeof v === "string" ? v : ""), z.string()),
  ideas: coerceArray(
    z.object({
      title: z.string().min(1),
      targetDomain: z
        .preprocess((v) => (typeof v === "string" ? v : "跨领域"), z.string())
        .default("跨领域"),
      isSoftwareOrAI: coerceBool.default(false),
      mechanismBorrowed: z
        .preprocess((v) => (typeof v === "string" ? v : ""), z.string())
        .default(""),
    })
  ),
  blindSpotSignals: coerceArray(
    z.object({
      tag: z.string().min(1),
      evidence: z.string().min(1),
      confidence: z.coerce.number().min(0).max(1).default(0.7),
    })
  ),
  unverifiedAssumptions: coerceArray(z.string().min(1)),
});

export interface SessionDetailDTO {
  id: string;
  stage: number;
  status: "active" | "paused" | "completed";
  stageReady: boolean;
  stageReadyReason: string;
  stageGate: StageGateResult;
  unverifiedAssumptions: string[];
  skippedStages: number[];
  startedAt: number;
  updatedAt: number;
  completedAt: number | null;
  phenomenon: PublicPhenomenon | FullPhenomenon;
  messages: {
    id: string;
    stage: number;
    role: "coach" | "user" | "system";
    content: string;
    createdAt: number;
  }[];
  ideas: IdeaDTO[];
  blindSpots: BlindSpotObservationDTO[];
  evaluation: EvaluationDTO | null;
  tasks: ValidationTaskDTO[];
}

export function getHistoricalBlindSpotsForPrompt(db: AppDatabase, excludeSessionId?: string) {
  const recentSessionRows = db
    .select({ id: sessions.id })
    .from(sessions)
    .orderBy(desc(sessions.startedAt))
    .limit(6)
    .all()
    .filter((s) => s.id !== excludeSessionId)
    .slice(0, 5);

  const allObs = db
    .select()
    .from(blindSpotObservations)
    .all()
    .filter((o) => o.sessionId !== excludeSessionId)
    .map((o) => ({
      ...o,
      userVerdict:
        o.userVerdict === "agree" || o.userVerdict === "disagree"
          ? (o.userVerdict as "agree" | "disagree")
          : null,
    }));

  const aggregated = aggregateBlindSpots(
    allObs,
    recentSessionRows.map((s) => s.id)
  );
  return selectBlindSpotsForPrompt(aggregated, 3);
}

/**
 * Strip hidden answer card whenever session is not completed.
 */
export function serializePhenomenonForClient(
  full: FullPhenomenon,
  isCompleted: boolean
): PublicPhenomenon | FullPhenomenon {
  if (isCompleted) return full;
  return {
    id: full.id,
    domain: full.domain,
    domainLabel: full.domainLabel,
    title: full.title,
    background: full.background,
    verifyHints: full.verifyHints,
    source: full.source,
  };
}

export function getSessionDetail(
  db: AppDatabase,
  sessionId: string
): SessionDetailDTO | null {
  const row = db
    .select()
    .from(sessions)
    .where(eq(sessions.id, sessionId))
    .get();
  if (!row) return null;

  const phenRow = db
    .select()
    .from(phenomena)
    .where(eq(phenomena.id, row.phenomenonId))
    .get();
  if (!phenRow) return null;

  const fullPhen = rowToFullPhenomenon(phenRow);
  const isCompleted = row.status === "completed";

  const msgRows = db
    .select()
    .from(messages)
    .where(eq(messages.sessionId, sessionId))
    .orderBy(asc(messages.createdAt))
    .all();

  const ideaRows = db
    .select()
    .from(ideas)
    .where(eq(ideas.sessionId, sessionId))
    .orderBy(asc(ideas.createdAt))
    .all()
    .map((i) => ({
      ...i,
      isSoftwareOrAI: i.isSoftwareOrAI === 1,
    }));

  const bsRows = db
    .select()
    .from(blindSpotObservations)
    .where(eq(blindSpotObservations.sessionId, sessionId))
    .orderBy(desc(blindSpotObservations.createdAt))
    .all()
    .map((b) => ({
      ...b,
      userVerdict:
        b.userVerdict === "agree" || b.userVerdict === "disagree"
          ? (b.userVerdict as "agree" | "disagree")
          : null,
    }));

  const evalRow = db
    .select()
    .from(evaluations)
    .where(eq(evaluations.sessionId, sessionId))
    .get();

  const taskRows = db
    .select()
    .from(validationTasks)
    .where(eq(validationTasks.sessionId, sessionId))
    .orderBy(asc(validationTasks.createdAt))
    .all();

  let unverifiedAssumptions: string[] = [];
  let skippedStages: number[] = [];
  try {
    unverifiedAssumptions = JSON.parse(row.unverifiedAssumptionsJson);
  } catch {
    unverifiedAssumptions = [];
  }
  try {
    skippedStages = JSON.parse(row.skippedStagesJson);
  } catch {
    skippedStages = [];
  }

  const userTurnsInStage = msgRows.filter(
    (m) => m.stage === row.stage && m.role === "user"
  ).length;

  const stageGate = evaluateStageGate({
    stage: row.stage,
    userTurnsInStage,
    observerReady: row.stageReady === 1,
    observerReason: row.stageReadyReason,
    ideas: ideaRows,
  });

  return {
    id: row.id,
    stage: row.stage,
    status:
      row.status === "completed" || row.status === "paused"
        ? row.status
        : "active",
    stageReady: stageGate.canAdvance,
    stageReadyReason: stageGate.reason,
    stageGate,
    unverifiedAssumptions,
    skippedStages,
    startedAt: row.startedAt,
    updatedAt: row.updatedAt,
    completedAt: row.completedAt ?? null,
    phenomenon: serializePhenomenonForClient(fullPhen, isCompleted),
    messages: msgRows.map((m) => ({
      id: m.id,
      stage: m.stage,
      role:
        m.role === "user" || m.role === "system" ? m.role : "coach",
      content: m.content,
      createdAt: m.createdAt,
    })),
    ideas: ideaRows,
    blindSpots: bsRows,
    evaluation: evalRow ? rowToEvaluationDTO(evalRow) : null,
    tasks: taskRows.map((t) => rowToTaskDTO(t, fullPhen.title)),
  };
}

export async function createTrainingSession(params: {
  db: AppDatabase;
  llm: LLMClient;
  requestedDomain?: string;
}): Promise<SessionDetailDTO> {
  const { db, llm, requestedDomain } = params;
  const profile = getUserProfile(db);

  const phen = await pickOrGeneratePhenomenon({
    db,
    llm,
    requestedDomain,
    familiarDomains: profile.familiarDomains,
  });

  const sessionId = `sess-${nanoid(10)}`;
  const now = Date.now();

  db.insert(sessions)
    .values({
      id: sessionId,
      phenomenonId: phen.id,
      stage: 2,
      status: "active",
      stageReady: 0,
      stageReadyReason: "",
      unverifiedAssumptionsJson: "[]",
      skippedStagesJson: "[]",
      startedAt: now,
      updatedAt: now,
      completedAt: null,
    })
    .run();

  const targetBlindSpots = getHistoricalBlindSpotsForPrompt(db, sessionId);
  let opening = await llm.chatText(
    buildOpeningMessages({
      phenomenon: phen,
      profile,
      targetBlindSpots,
    }),
    { purpose: "opening", stage: 2 }
  );

  // Guard-check opening message
  const check = checkCoachOutput(opening, phen.hidden, { stage: 2 });
  if (!check.ok) {
    try {
      opening = await llm.chatText(
        [
          ...buildOpeningMessages({
            phenomenon: phen,
            profile,
            targetBlindSpots,
          }),
          { role: "assistant", content: opening },
          {
            role: "user",
            content: `你刚才的开场提问违反了教练规则：${check.violations
              .map((v) => v.detail)
              .join("；")}。请重写，只输出重写后的 1 个问题。`,
          },
        ],
        { purpose: "opening", stage: 2 }
      );
    } catch {
      // Keep original if rewrite fails
    }
  }

  db.insert(messages)
    .values({
      id: `msg-${nanoid(10)}`,
      sessionId,
      stage: 2,
      role: "coach",
      content:
        opening.trim() ||
        "读完这段公开背景后，你第一眼觉得最反常、或者最不符合直觉的细节是什么？",
      createdAt: Date.now(),
    })
    .run();

  const detail = getSessionDetail(db, sessionId);
  if (!detail) throw new Error("创建训练会话失败");
  return detail;
}

export type TurnStreamEvent =
  | { type: "delta"; text: string }
  | { type: "replace"; text: string; reason: string }
  | {
      type: "meta";
      coachMessageId: string;
      userMessageId: string;
      stage: number;
      stageReady: boolean;
      stageReadyReason: string;
      stageGate: StageGateResult;
      newIdeas: IdeaDTO[];
      newBlindSpots: BlindSpotObservationDTO[];
      unverifiedAssumptions: string[];
      observerWarning?: string;
    };

export async function* processTurnStream(params: {
  db: AppDatabase;
  llm: LLMClient;
  sessionId: string;
  userContent: string;
}): AsyncGenerator<TurnStreamEvent> {
  const { db, llm, sessionId, userContent } = params;
  const trimmedUser = userContent.trim();
  if (!trimmedUser) {
    throw new Error("请输入你的思考后再提交。");
  }

  const sessionRow = db
    .select()
    .from(sessions)
    .where(eq(sessions.id, sessionId))
    .get();
  if (!sessionRow) throw new Error("训练会话不存在");
  if (sessionRow.status === "completed") {
    throw new Error("本次训练已完成，无法继续提交回答。");
  }

  const phenRow = db
    .select()
    .from(phenomena)
    .where(eq(phenomena.id, sessionRow.phenomenonId))
    .get();
  if (!phenRow) throw new Error("关联现象不存在");
  const fullPhen = rowToFullPhenomenon(phenRow);

  const currentStage = sessionRow.stage;
  const now = Date.now();
  const userMessageId = `msg-${nanoid(10)}`;

  // 1. Persist user message and ensure session status is active
  db.insert(messages)
    .values({
      id: userMessageId,
      sessionId,
      stage: currentStage,
      role: "user",
      content: trimmedUser,
      createdAt: now,
    })
    .run();

  if (sessionRow.status === "paused") {
    db.update(sessions)
      .set({ status: "active", updatedAt: now })
      .where(eq(sessions.id, sessionId))
      .run();
  }

  // 2. Load context for prompt assembly
  const profile = getUserProfile(db);
  const targetBlindSpots = getHistoricalBlindSpotsForPrompt(db, sessionId);
  const allMessages = db
    .select()
    .from(messages)
    .where(eq(messages.sessionId, sessionId))
    .orderBy(asc(messages.createdAt))
    .all();

  const existingIdeas: IdeaDTO[] = db
    .select()
    .from(ideas)
    .where(eq(ideas.sessionId, sessionId))
    .all()
    .map((i) => ({ ...i, isSoftwareOrAI: i.isSoftwareOrAI === 1 }));

  let unverifiedAssumptions: string[] = [];
  try {
    unverifiedAssumptions = JSON.parse(sessionRow.unverifiedAssumptionsJson);
  } catch {
    unverifiedAssumptions = [];
  }

  const systemPrompt = buildCoachSystemPrompt({
    stage: currentStage,
    phenomenon: fullPhen,
    profile,
    targetBlindSpots,
    currentIdeas: existingIdeas,
    unverifiedAssumptions,
  });

  // Include recent conversation history (last 16 messages) for coherent coaching
  const chatHistory: ChatMessage[] = [
    { role: "system", content: systemPrompt },
    ...allMessages.slice(-16).map((m) => ({
      role: (m.role === "user" ? "user" : "assistant") as "user" | "assistant",
      content: m.content,
    })),
  ];

  // 3. Stream coach reply
  let coachReply = "";
  for await (const chunk of llm.chatStream(chatHistory, {
    purpose: "coach",
    stage: currentStage,
  })) {
    coachReply += chunk;
    yield { type: "delta", text: chunk };
  }
  coachReply = coachReply.trim();

  // 4. Post-generation guard validation + optional single rewrite
  const guard = checkCoachOutput(coachReply, fullPhen.hidden, {
    stage: currentStage,
    allowNoQuestion: currentStage >= 8,
  });
  if (!guard.ok) {
    try {
      const violationNote = guard.violations.map((v) => v.detail).join("；");
      const rewritten = await llm.chatText(
        [
          ...chatHistory,
          { role: "assistant", content: coachReply },
          {
            role: "user",
            content: `【系统规则校验未通过】你刚才的回复违反了约束：${violationNote}。请立即重写，严格遵守：只提 1 个问题、以问号结尾、不超过 220 字、不迎合、不泄露隐藏底牌。只输出重写后的教练回复。`,
          },
        ],
        { purpose: "coach", stage: currentStage, temperature: 0.4 }
      );
      if (rewritten.trim()) {
        coachReply = rewritten.trim();
        yield {
          type: "replace",
          text: coachReply,
          reason: violationNote,
        };
      }
    } catch {
      // Keep streamed reply if rewrite call errors
    }
  }

  // 5. Save coach message
  const coachMessageId = `msg-${nanoid(10)}`;
  db.insert(messages)
    .values({
      id: coachMessageId,
      sessionId,
      stage: currentStage,
      role: "coach",
      content: coachReply,
      createdAt: Date.now(),
    })
    .run();

  // 6. Observer JSON call (graceful degradation on failure)
  const stageMessages = [
    ...allMessages.filter((m) => m.stage === currentStage),
    { role: "coach", content: coachReply },
  ];

  let observer = {
    stageReady: false,
    reason: "",
    ideas: [] as z.infer<typeof ObserverResultSchema>["ideas"],
    blindSpotSignals: [] as z.infer<
      typeof ObserverResultSchema
    >["blindSpotSignals"],
    unverifiedAssumptions: [] as string[],
  };

  let observerWarning: string | undefined;
  try {
    observer = await llm.chatJSON(
      buildObserverMessages({
        stage: currentStage,
        phenomenon: fullPhen,
        stageMessages,
        existingIdeas,
      }),
      ObserverResultSchema,
      { temperature: 0.1, purpose: "observer", stage: currentStage }
    );
  } catch (err) {
    console.error("[mind-gym] observer call failed:", err);
    observerWarning = `后台阶段判定调用失败（${
      err instanceof Error ? err.message : "未知错误"
    }），本轮暂未更新阶段达标状态。`;
  }

  // 7. Persist extracted ideas (dedupe by normalized title)
  const existingTitles = new Set(
    existingIdeas.map((i) => i.title.trim().toLowerCase())
  );
  const newIdeas: IdeaDTO[] = [];
  for (const item of observer.ideas) {
    const key = item.title.trim().toLowerCase();
    if (!key || existingTitles.has(key)) continue;
    existingTitles.add(key);
    const createdAt = Date.now();
    const ideaRecord = {
      id: `idea-${nanoid(10)}`,
      sessionId,
      title: item.title.trim(),
      targetDomain: item.targetDomain.trim() || "跨领域",
      isSoftwareOrAI: item.isSoftwareOrAI ? 1 : 0,
      mechanismBorrowed: item.mechanismBorrowed.trim(),
      createdAt,
    };
    db.insert(ideas).values(ideaRecord).run();
    newIdeas.push({
      ...ideaRecord,
      isSoftwareOrAI: item.isSoftwareOrAI,
    });
  }

  // 8. Persist blind-spot signals
  const newBlindSpots: BlindSpotObservationDTO[] = [];
  for (const sig of observer.blindSpotSignals) {
    const createdAt = Date.now();
    const rec = {
      id: `bs-${nanoid(10)}`,
      sessionId,
      messageId: userMessageId,
      tag: sig.tag.trim(),
      evidence: sig.evidence.trim(),
      confidence: Math.min(1, Math.max(0.1, sig.confidence)),
      userVerdict: null,
      createdAt,
    };
    db.insert(blindSpotObservations).values(rec).run();
    newBlindSpots.push({ ...rec, userVerdict: null });
  }

  // 9. Merge unverified assumptions
  const assumptionSet = new Set(unverifiedAssumptions);
  for (const a of observer.unverifiedAssumptions) {
    const clean = a.trim();
    if (clean && assumptionSet.size < 12) {
      assumptionSet.add(clean);
    }
  }
  const mergedAssumptions = Array.from(assumptionSet);

  // 10. Evaluate server-side stage gate
  const allIdeasNow = [...existingIdeas, ...newIdeas];
  const userTurnsInStage = allMessages.filter(
    (m) => m.stage === currentStage && m.role === "user"
  ).length;

  const gate = evaluateStageGate({
    stage: currentStage,
    userTurnsInStage,
    observerReady: observer.stageReady || sessionRow.stageReady === 1,
    observerReason: observer.reason || sessionRow.stageReadyReason,
    ideas: allIdeasNow,
  });

  db.update(sessions)
    .set({
      stageReady: gate.canAdvance ? 1 : 0,
      stageReadyReason: gate.reason,
      unverifiedAssumptionsJson: JSON.stringify(mergedAssumptions),
      updatedAt: Date.now(),
    })
    .where(eq(sessions.id, sessionId))
    .run();

  yield {
    type: "meta",
    coachMessageId,
    userMessageId,
    stage: currentStage,
    stageReady: gate.canAdvance,
    stageReadyReason: gate.reason,
    stageGate: gate,
    newIdeas,
    newBlindSpots,
    unverifiedAssumptions: mergedAssumptions,
    observerWarning,
  };
}

export async function advanceTrainingStage(params: {
  db: AppDatabase;
  llm: LLMClient;
  sessionId: string;
  forceSkip?: boolean;
  skipReason?: string;
}): Promise<SessionDetailDTO> {
  const { db, llm, sessionId, forceSkip = false, skipReason = "" } = params;

  const detail = getSessionDetail(db, sessionId);
  if (!detail) throw new Error("训练会话不存在");
  if (detail.status === "completed") {
    return detail;
  }

  if (!detail.stageGate.canAdvance && !forceSkip) {
    throw new Error(
      `当前阶段尚未达标：${detail.stageGate.missingRequirements.join(" ")}`
    );
  }

  const currentStage = detail.stage;
  const nextStage = Math.min(8, currentStage + 1);
  const now = Date.now();
  const nextSkipped = [...detail.skippedStages];

  if (forceSkip && !detail.stageGate.canAdvance) {
    if (!nextSkipped.includes(currentStage)) {
      nextSkipped.push(currentStage);
    }
    const stageDef = getStageDef(currentStage);
    db.insert(blindSpotObservations)
      .values({
        id: `bs-${nanoid(10)}`,
        sessionId,
        messageId: null,
        tag: "回避困难",
        evidence: `在未达标情况下主动跳过第 ${currentStage} 阶段（${stageDef.name}）${
          skipReason.trim() ? `，理由：“${skipReason.trim()}”` : ""
        }`,
        confidence: 0.85,
        userVerdict: null,
        createdAt: now,
      })
      .run();
  }

  if (nextStage === 8) {
    // Complete session, run evaluation + validation tasks
    db.update(sessions)
      .set({
        stage: 8,
        status: "completed",
        stageReady: 0,
        stageReadyReason: "训练完成，已生成五维评估报告。",
        skippedStagesJson: JSON.stringify(nextSkipped),
        updatedAt: now,
        completedAt: now,
      })
      .where(eq(sessions.id, sessionId))
      .run();

    await generateAndSaveEvaluation({ db, llm, sessionId });

    const finalDetail = getSessionDetail(db, sessionId);
    if (!finalDetail) throw new Error("无法加载完成后的会话");
    return finalDetail;
  }

  // Transition into stage 3..7 and let coach pose the first guiding question of the new stage
  db.update(sessions)
    .set({
      stage: nextStage,
      stageReady: 0,
      stageReadyReason: "",
      skippedStagesJson: JSON.stringify(nextSkipped),
      updatedAt: now,
    })
    .where(eq(sessions.id, sessionId))
    .run();

  const phenRow = db
    .select()
    .from(phenomena)
    .where(eq(phenomena.id, detail.phenomenon.id))
    .get();
  if (!phenRow) throw new Error("关联现象不存在");
  const fullPhen = rowToFullPhenomenon(phenRow);
  const profile = getUserProfile(db);
  const targetBlindSpots = getHistoricalBlindSpotsForPrompt(db, sessionId);
  const nextStageDef = getStageDef(nextStage);

  const systemPrompt = buildCoachSystemPrompt({
    stage: nextStage,
    phenomenon: fullPhen,
    profile,
    targetBlindSpots,
    currentIdeas: detail.ideas,
    unverifiedAssumptions: detail.unverifiedAssumptions,
  });

  const recentMsgs = detail.messages.slice(-10).map((m) => ({
    role: (m.role === "user" ? "user" : "assistant") as "user" | "assistant",
    content: m.content,
  }));

  const transitionPrompt: ChatMessage[] = [
    { role: "system", content: systemPrompt },
    ...recentMsgs,
    {
      role: "user",
      content: `【系统阶段切换】我们现在正式进入第 ${nextStage} 阶段「${nextStageDef.name}」（目标：${nextStageDef.goal}）。请衔接刚才的讨论，提出本阶段的第一个苏格拉底式问题（只问 1 个问题，以问号结尾，不超过 220 字）。`,
    },
  ];

  let transitionQuestion = await llm.chatText(transitionPrompt, {
    purpose: "coach",
    stage: nextStage,
  });
  if (!transitionQuestion.trim()) {
    transitionQuestion = `进入「${nextStageDef.name}」阶段：${nextStageDef.goal} 你先从哪一个切入点开始？`;
  }

  db.insert(messages)
    .values({
      id: `msg-${nanoid(10)}`,
      sessionId,
      stage: nextStage,
      role: "coach",
      content: transitionQuestion.trim(),
      createdAt: Date.now(),
    })
    .run();

  const updated = getSessionDetail(db, sessionId);
  if (!updated) throw new Error("无法加载更新后的会话");
  return updated;
}
