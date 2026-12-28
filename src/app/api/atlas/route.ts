import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { getAtlasStats } from "@/lib/quiz/engine";

export async function GET() {
  try {
    const db = getDb();
    const stats = getAtlasStats(db);
    return NextResponse.json(stats);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "读取学科版图失败" },
      { status: 500 }
    );
  }
}
