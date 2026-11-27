import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  blindSpotObservations,
  evaluations,
  phenomena,
  sessions,
  validationTasks,
} from "@/db/schema";
import { getDomainLabel } from "@/lib/types";
import { aggregateBlindSpots } from "@/lib/coach/blindspots";

export async function GET() {
  try {
    const db = getDb();

    const evalRows = db
      .select({
        sessionId: evaluations.sessionId,
        breadth: evaluations.breadth,
        abstraction: evaluations.abstraction,
        connection: evaluations.connection,
        novelty: evaluations.novelty,
        needAuthenticity: evaluations.needAuthenticity,
        createdAt: evaluations.createdAt,
        title: phenomena.title,
        domain: phenomena.domain,
      })
      .from(evaluations)
      .innerJoin(sessions, eq(evaluations.sessionId, sessions.id))
      .innerJoin(phenomena, eq(sessions.phenomenonId, phenomena.id))
      .orderBy(asc(evaluations.createdAt))
      .all();

    const timeline = evalRows.map((r, idx) => ({
      index: idx + 1,
      sessionId: r.sessionId,
      label: `#${idx + 1}`,
      title: r.title,
      domain: r.domain,
      domainLabel: getDomainLabel(r.domain),
      date: r.createdAt,
      breadth: r.breadth,
      abstraction: r.abstraction,
      connection: r.connection,
      novelty: r.novelty,
      needAuthenticity: r.needAuthenticity,
      average:
        Math.round(
          ((r.breadth +
            r.abstraction +
            r.connection +
            r.novelty +
            r.needAuthenticity) /
            5) *
            10
        ) / 10,
    }));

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

    const blindSpotTrend = aggregateBlindSpots(
      allObs,
      recentSessions.map((s) => s.id)
    ).map((b) => ({
      tag: b.tag,
      count: b.count,
      score: b.score,
      isActive: b.isActive,
      recentSessionCount: b.recentSessionCount,
    }));

    const allTasks = db.select().from(validationTasks).all();
    const completedTasks = allTasks.filter((t) => t.status === "completed").length;

    return NextResponse.json({
      timeline,
      blindSpotTrend,
      stats: {
        completedSessions: evalRows.length,
        totalSessions: db.select({ id: sessions.id }).from(sessions).all().length,
        totalTasks: allTasks.length,
        completedTasks,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "加载成长数据失败" },
      { status: 500 }
    );
  }
}
