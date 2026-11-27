import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { validationTasks } from "@/db/schema";
import { rowToTaskDTO } from "@/lib/coach/evaluator";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const db = getDb();
    const existing = db
      .select()
      .from(validationTasks)
      .where(eq(validationTasks.id, id))
      .get();
    if (!existing) {
      return NextResponse.json({ error: "验证任务不存在" }, { status: 404 });
    }

    const findings =
      typeof body?.findings === "string" ? body.findings : existing.findings;
    const status =
      body?.status === "completed" || body?.status === "pending"
        ? body.status
        : findings.trim()
          ? "completed"
          : existing.status;

    const now = Date.now();
    db.update(validationTasks)
      .set({ findings, status, updatedAt: now })
      .where(eq(validationTasks.id, id))
      .run();

    const updated = db
      .select()
      .from(validationTasks)
      .where(eq(validationTasks.id, id))
      .get();
    return NextResponse.json({ task: rowToTaskDTO(updated!) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "保存发现失败" },
      { status: 500 }
    );
  }
}
