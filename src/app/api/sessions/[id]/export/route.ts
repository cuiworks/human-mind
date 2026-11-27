import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { getSessionDetail } from "@/lib/coach/engine";
import { exportSessionToMarkdown } from "@/lib/coach/export";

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
    const md = exportSessionToMarkdown(detail);
    const safeFileName = `mind-gym-${id}.md`;

    return new Response(md, {
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeFileName}"`,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "导出失败" },
      { status: 500 }
    );
  }
}
