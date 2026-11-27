import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { getLLMConfig, maskApiKey, saveLLMConfig } from "@/lib/settings";

export async function GET() {
  try {
    const db = getDb();
    const cfg = getLLMConfig(db);
    return NextResponse.json({
      baseUrl: cfg.baseUrl,
      apiKeyMasked: maskApiKey(cfg.apiKey),
      hasApiKey: Boolean(cfg.apiKey),
      model: cfg.model,
      temperature: cfg.temperature,
      mockMode: cfg.mockMode,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "读取设置失败" },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const db = getDb();
    saveLLMConfig(db, {
      baseUrl: typeof body?.baseUrl === "string" ? body.baseUrl : undefined,
      apiKey: typeof body?.apiKey === "string" ? body.apiKey : undefined,
      model: typeof body?.model === "string" ? body.model : undefined,
      temperature:
        typeof body?.temperature === "number" ? body.temperature : undefined,
      mockMode: typeof body?.mockMode === "boolean" ? body.mockMode : undefined,
    });
    const cfg = getLLMConfig(db);
    return NextResponse.json({
      baseUrl: cfg.baseUrl,
      apiKeyMasked: maskApiKey(cfg.apiKey),
      hasApiKey: Boolean(cfg.apiKey),
      model: cfg.model,
      temperature: cfg.temperature,
      mockMode: cfg.mockMode,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "保存设置失败" },
      { status: 500 }
    );
  }
}
