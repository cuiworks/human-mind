import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { evaluations, phenomena, sessions } from "@/db/schema";
import { getLLMConfig } from "@/lib/settings";
import { createLLMClient } from "@/lib/llm/client";
import { createTrainingSession } from "@/lib/coach/engine";
import { getDomainLabel } from "@/lib/types";

export async function GET() {
  try {
    const db = getDb();
    const rows = db
      .select({
        id: sessions.id,
        stage: sessions.stage,
        status: sessions.status,
        startedAt: sessions.startedAt,
        updatedAt: sessions.updatedAt,
        completedAt: sessions.completedAt,
        phenomenonTitle: phenomena.title,
        domain: phenomena.domain,
        breadth: evaluations.breadth,
        abstraction: evaluations.abstraction,
        connection: evaluations.connection,
        novelty: evaluations.novelty,
        needAuthenticity: evaluations.needAuthenticity,
      })
      .from(sessions)
      .innerJoin(phenomena, eq(sessions.phenomenonId, phenomena.id))
      .leftJoin(evaluations, eq(evaluations.sessionId, sessions.id))
      .orderBy(desc(sessions.updatedAt))
      .all();

    const list = rows.map((r) => ({
      id: r.id,
      stage: r.stage,
      status: r.status,
      startedAt: r.startedAt,
      updatedAt: r.updatedAt,
      completedAt: r.completedAt,
      phenomenonTitle: r.phenomenonTitle,
      domain: r.domain,
      domainLabel: getDomainLabel(r.domain),
      avgScore:
        r.breadth !== null &&
        r.abstraction !== null &&
        r.connection !== null &&
        r.novelty !== null &&
        r.needAuthenticity !== null
          ? Math.round(
              ((r.breadth +
                r.abstraction +
                r.connection +
                r.novelty +
                r.needAuthenticity) /
                5) *
                10
            ) / 10
          : null,
    }));

    return NextResponse.json({ sessions: list });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "加载训练列表失败" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const db = getDb();
    const body = await request.json().catch(() => ({}));
    const requestedDomain =
      typeof body?.domain === "string" && body.domain.trim()
        ? body.domain.trim()
        : undefined;

    const llm = createLLMClient(getLLMConfig(db));
    const detail = await createTrainingSession({
      db,
      llm,
      requestedDomain,
    });

    return NextResponse.json(detail, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "创建训练失败";
    const status = msg.includes("API Key") ? 400 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
