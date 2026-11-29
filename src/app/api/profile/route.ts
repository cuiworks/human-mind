import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { getUserProfile, saveUserProfile } from "@/lib/settings";
import { getAtlasStats } from "@/lib/quiz/engine";

export async function GET() {
  try {
    const db = getDb();
    const profile = getUserProfile(db);
    const atlas = getAtlasStats(db);
    return NextResponse.json({
      profile,
      summary: atlas.summary,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "读取档案失败" },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const db = getDb();
    const updated = saveUserProfile(db, {
      occupation:
        typeof body?.occupation === "string"
          ? body.occupation.trim()
          : undefined,
      industry:
        typeof body?.industry === "string" ? body.industry.trim() : undefined,
      familiarDomains: Array.isArray(body?.familiarDomains)
        ? body.familiarDomains.filter(
            (x: unknown): x is string => typeof x === "string"
          )
        : undefined,
      notes: typeof body?.notes === "string" ? body.notes.trim() : undefined,
      onboarded:
        typeof body?.onboarded === "boolean" ? body.onboarded : true,
    });
    return NextResponse.json({ profile: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "保存档案失败" },
      { status: 500 }
    );
  }
}
