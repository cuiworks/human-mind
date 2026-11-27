import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { getLLMConfig } from "@/lib/settings";
import { createLLMClient } from "@/lib/llm/client";
import { advanceTrainingStage } from "@/lib/coach/engine";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const forceSkip = Boolean(body?.forceSkip);
    const skipReason =
      typeof body?.skipReason === "string" ? body.skipReason : "";

    const db = getDb();
    const llm = createLLMClient(getLLMConfig(db));

    const updated = await advanceTrainingStage({
      db,
      llm,
      sessionId: id,
      forceSkip,
      skipReason,
    });
    return NextResponse.json(updated);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "推进阶段失败";
    const status = msg.includes("尚未达标") || msg.includes("不存在") ? 400 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
