import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  blindSpotObservations,
  phenomena,
  sessions,
  validationTasks,
} from "@/db/schema";
import { getLLMConfig } from "@/lib/settings";
import { createLLMClient } from "@/lib/llm/client";
import { buildTaskReviewMessages } from "@/lib/coach/prompts";
import { rowToTaskDTO } from "@/lib/coach/evaluator";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const db = getDb();

    const taskRow = db
      .select()
      .from(validationTasks)
      .where(eq(validationTasks.id, id))
      .get();
    if (!taskRow) {
      return NextResponse.json({ error: "验证任务不存在" }, { status: 404 });
    }

    const findings =
      typeof body?.findings === "string" && body.findings.trim()
        ? body.findings.trim()
        : taskRow.findings.trim();

    if (!findings) {
      return NextResponse.json(
        { error: "请先填写你的现实观察或访谈发现，再请求教练点评。" },
        { status: 400 }
      );
    }

    const sessRow = db
      .select()
      .from(sessions)
      .where(eq(sessions.id, taskRow.sessionId))
      .get();
    const phenRow = sessRow
      ? db
          .select()
          .from(phenomena)
          .where(eq(phenomena.id, sessRow.phenomenonId))
          .get()
      : null;

    let steps: string[] = [];
    let assumptions: string[] = [];
    try {
      steps = JSON.parse(taskRow.stepsJson);
    } catch {
      steps = [];
    }
    try {
      assumptions = sessRow ? JSON.parse(sessRow.unverifiedAssumptionsJson) : [];
    } catch {
      assumptions = [];
    }

    const llm = createLLMClient(getLLMConfig(db));
    const review = await llm.chatText(
      buildTaskReviewMessages({
        phenomenonTitle: phenRow?.title ?? "本次训练",
        taskTitle: taskRow.title,
        taskType: taskRow.type,
        steps,
        unverifiedAssumptions: assumptions,
        findings,
      }),
      { purpose: "task-review", temperature: 0.4 }
    );

    const now = Date.now();
    db.update(validationTasks)
      .set({
        findings,
        coachReview: review.trim(),
        status: "completed",
        updatedAt: now,
      })
      .where(eq(validationTasks.id, id))
      .run();

    // Completing real-world validation softly attenuates "未经验证假设" in this session
    const unverifiedObs = db
      .select()
      .from(blindSpotObservations)
      .where(eq(blindSpotObservations.sessionId, taskRow.sessionId))
      .all()
      .filter((o) => o.tag === "未经验证假设" && o.confidence > 0.4);

    for (const obs of unverifiedObs) {
      db.update(blindSpotObservations)
        .set({ confidence: Math.max(0.35, Math.round(obs.confidence * 0.7 * 100) / 100) })
        .where(eq(blindSpotObservations.id, obs.id))
        .run();
    }

    const updated = db
      .select()
      .from(validationTasks)
      .where(eq(validationTasks.id, id))
      .get();

    return NextResponse.json({
      task: rowToTaskDTO(updated!, phenRow?.title),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "生成教练点评失败" },
      { status: 500 }
    );
  }
}
