import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { listConceptNotes } from "@/lib/quiz/engine";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const discipline = searchParams.get("discipline") || undefined;
    const rawStatus = searchParams.get("status") || "all";
    const status =
      rawStatus === "wrong" ||
      rawStatus === "bookmarked" ||
      rawStatus === "mastered"
        ? rawStatus
        : "all";
    const query = searchParams.get("q") || undefined;

    const db = getDb();
    const concepts = listConceptNotes(db, { discipline, status, query });
    return NextResponse.json({ concepts });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "读取概念本失败" },
      { status: 500 }
    );
  }
}
