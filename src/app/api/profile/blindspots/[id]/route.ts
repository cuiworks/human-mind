import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { blindSpotObservations } from "@/db/schema";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const verdict = body?.verdict;
    if (verdict !== "agree" && verdict !== "disagree" && verdict !== null) {
      return NextResponse.json({ error: "无效的裁定值" }, { status: 400 });
    }
    const db = getDb();
    const existing = db
      .select()
      .from(blindSpotObservations)
      .where(eq(blindSpotObservations.id, id))
      .get();
    if (!existing) {
      return NextResponse.json({ error: "盲区记录不存在" }, { status: 404 });
    }
    db.update(blindSpotObservations)
      .set({ userVerdict: verdict })
      .where(eq(blindSpotObservations.id, id))
      .run();
    return NextResponse.json({ id, userVerdict: verdict });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "更新裁定失败" },
      { status: 500 }
    );
  }
}
