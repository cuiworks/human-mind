import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { getQuizSessionDetail } from "@/lib/quiz/engine";
import { exportQuizSessionToMarkdown } from "@/lib/quiz/export";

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
    const md = exportQuizSessionToMarkdown(detail);
    return new NextResponse(md, {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="mind-gym-notes-${id}.md"`,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "导出失败" },
      { status: 500 }
    );
  }
}
