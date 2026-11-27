import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { getDb } from "@/db/client";
import { blindSpotObservations, sessions } from "@/db/schema";
import { getUserProfile, saveUserProfile } from "@/lib/settings";
import { aggregateBlindSpots } from "@/lib/coach/blindspots";

export async function GET() {
  try {
    const db = getDb();
    const profile = getUserProfile(db);
    const recentSessions = db
      .select({ id: sessions.id })
      .from(sessions)
      .orderBy(desc(sessions.startedAt))
      .limit(5)
      .all();

    const allObs = db
      .select()
      .from(blindSpotObservations)
      .all()
      .map((o) => ({
        ...o,
        userVerdict:
          o.userVerdict === "agree" || o.userVerdict === "disagree"
            ? (o.userVerdict as "agree" | "disagree")
            : null,
      }));

    const blindSpots = aggregateBlindSpots(
      allObs,
      recentSessions.map((s) => s.id)
    );

    return NextResponse.json({
      profile,
      blindSpots,
      totalSessions: db.select({ id: sessions.id }).from(sessions).all().length,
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
        typeof body?.occupation === "string" ? body.occupation.trim() : undefined,
      industry:
        typeof body?.industry === "string" ? body.industry.trim() : undefined,
      familiarDomains: Array.isArray(body?.familiarDomains)
        ? body.familiarDomains.filter((x: unknown): x is string => typeof x === "string")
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
