import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { submitQuizAnswer } from "@/lib/quiz/engine";
import { OPTION_KEYS, type OptionKey } from "@/lib/types";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const itemId = typeof body?.itemId === "string" ? body.itemId.trim() : "";
    const selectedOption = body?.selectedOption as OptionKey;

    if (!itemId) {
      return NextResponse.json({ error: "缺少题目 itemId" }, { status: 400 });
    }
    if (!OPTION_KEYS.includes(selectedOption)) {
      return NextResponse.json(
        { error: "选项必须为 A、B、C 或 D" },
        { status: 400 }
      );
    }

    const db = getDb();
    const result = submitQuizAnswer({
      db,
      sessionId: id,
      itemId,
      selectedOption,
    });

    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "提交答案失败";
    const status = msg.includes("未找到") ? 404 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
