import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { sessions } from "@/db/schema";
import { getSessionDetail } from "@/lib/coach/engine";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const detail = getSessionDetail(db, id);
    if (!detail) {
      return NextResponse.json({ error: "训练会话不存在" }, { status: 404 });
    }
    return NextResponse.json(detail);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "加载会话失败" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const status = body?.status;
    if (status !== "active" && status !== "paused") {
      return NextResponse.json({ error: "无效的状态值" }, { status: 400 });
    }
    const db = getDb();
    const existing = db
      .select()
      .from(sessions)
      .where(eq(sessions.id, id))
      .get();
    if (!existing) {
      return NextResponse.json({ error: "训练会话不存在" }, { status: 404 });
    }
    if (existing.status === "completed") {
      return NextResponse.json({ error: "已完成会话不可修改状态" }, { status: 400 });
    }
    db.update(sessions)
      .set({ status, updatedAt: Date.now() })
      .where(eq(sessions.id, id))
      .run();
    const detail = getSessionDetail(db, id);
    return NextResponse.json(detail);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "更新会话状态失败" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const db = getDb();
    db.delete(sessions).where(eq(sessions.id, id)).run();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "删除会话失败" },
      { status: 500 }
    );
  }
}
