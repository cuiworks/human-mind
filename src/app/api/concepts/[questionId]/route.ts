import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { updateConceptNoteFlags } from "@/lib/quiz/engine";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ questionId: string }> }
) {
  try {
    const { questionId } = await context.params;
    const body = await request.json().catch(() => ({}));
    const db = getDb();
    const updated = updateConceptNoteFlags(db, questionId, {
      bookmarked:
        typeof body?.bookmarked === "boolean" ? body.bookmarked : undefined,
      mastered:
        typeof body?.mastered === "boolean" ? body.mastered : undefined,
    });
    return NextResponse.json(updated);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "更新概念状态失败" },
      { status: 400 }
    );
  }
}
