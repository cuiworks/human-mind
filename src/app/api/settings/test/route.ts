import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { getLLMConfig } from "@/lib/settings";
import { createLLMClient } from "@/lib/llm/client";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const db = getDb();
    const saved = getLLMConfig(db);

    const testCfg = {
      baseUrl:
        typeof body?.baseUrl === "string" && body.baseUrl.trim()
          ? body.baseUrl.trim()
          : saved.baseUrl,
      apiKey:
        typeof body?.apiKey === "string" &&
        body.apiKey.trim() &&
        body.apiKey !== "__KEEP__"
          ? body.apiKey.trim()
          : saved.apiKey,
      model:
        typeof body?.model === "string" && body.model.trim()
          ? body.model.trim()
          : saved.model,
      temperature:
        typeof body?.temperature === "number"
          ? body.temperature
          : saved.temperature,
      mockMode:
        typeof body?.mockMode === "boolean" ? body.mockMode : saved.mockMode,
    };

    const client = createLLMClient(testCfg);
    const result = await client.testConnection();
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        latencyMs: 0,
        message: err instanceof Error ? err.message : "连接测试异常",
      },
      { status: 500 }
    );
  }
}
