import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { phenomena, sessions, validationTasks } from "@/db/schema";
import { rowToTaskDTO } from "@/lib/coach/evaluator";

export async function GET() {
  try {
    const db = getDb();
    const rows = db
      .select({
        task: validationTasks,
        sessionTitle: phenomena.title,
      })
      .from(validationTasks)
      .innerJoin(sessions, eq(validationTasks.sessionId, sessions.id))
      .innerJoin(phenomena, eq(sessions.phenomenonId, phenomena.id))
      .orderBy(desc(validationTasks.createdAt))
      .all();

    return NextResponse.json({
      tasks: rows.map((r) => rowToTaskDTO(r.task, r.sessionTitle)),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "读取任务失败" },
      { status: 500 }
    );
  }
}
