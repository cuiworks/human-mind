import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { deleteQuizSession, getQuizSessionDetail } from "@/lib/quiz/engine";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const detail = getQuizSessionDetail(db, id);
    if (!detail) {
      return NextResponse.json({ error: "未找到该测验会话" }, { status: 404 });
    }
    return NextResponse.json(detail);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "读取测验失败" },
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
    const ok = deleteQuizSession(db, id);
    if (!ok) {
      return NextResponse.json({ error: "未找到该测验会话" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "删除失败" },
      { status: 500 }
    );
  }
}
