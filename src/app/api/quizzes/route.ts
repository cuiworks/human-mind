import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { getLLMConfig } from "@/lib/settings";
import { createLLMClient } from "@/lib/llm/client";
import { createQuizSession, listQuizSessions } from "@/lib/quiz/engine";
import type { DifficultyPreference, QuizMode } from "@/lib/types";

const VALID_MODES = new Set<QuizMode>([
  "explore",
  "discipline",
  "review_wrong",
  "review_saved",
]);

const VALID_DIFFS = new Set<DifficultyPreference>([
  "mixed",
  "intro",
  "intermediate",
  "deep",
]);

export async function GET() {
  try {
    const db = getDb();
    const sessions = listQuizSessions(db);
    return NextResponse.json({ sessions });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "读取探索记录失败" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const db = getDb();
    const llm = createLLMClient(getLLMConfig(db));

    const disciplines: string[] = Array.isArray(body?.disciplines)
      ? body.disciplines.filter((x: unknown): x is string => typeof x === "string")
      : typeof body?.discipline === "string" && body.discipline.trim()
        ? [body.discipline.trim()]
        : [];

    const mode: QuizMode = VALID_MODES.has(body?.mode)
      ? body.mode
      : disciplines.length > 0
        ? "discipline"
        : "explore";

    const difficulty: DifficultyPreference = VALID_DIFFS.has(body?.difficulty)
      ? body.difficulty
      : "mixed";

    const count =
      typeof body?.count === "number" && Number.isFinite(body.count)
        ? Math.min(12, Math.max(1, Math.round(body.count)))
        : 5;

    const useAiGeneration = Boolean(body?.useAiGeneration);

    const created = await createQuizSession({
      db,
      llm,
      mode,
      disciplines,
      difficulty,
      count,
      useAiGeneration,
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "创建测验失败";
    const status =
      msg.includes("没有") || msg.includes("尚未") || msg.includes("需要先")
        ? 400
        : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
