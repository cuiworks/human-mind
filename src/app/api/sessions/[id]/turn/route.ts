import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { getLLMConfig } from "@/lib/settings";
import { createLLMClient } from "@/lib/llm/client";
import { processTurnStream } from "@/lib/coach/engine";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await request.json().catch(() => ({}));
  const content = typeof body?.content === "string" ? body.content.trim() : "";

  if (!content) {
    return NextResponse.json({ error: "回答内容不能为空" }, { status: 400 });
  }

  const db = getDb();
  const llm = createLLMClient(getLLMConfig(db));

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
        );
      };

      try {
        for await (const ev of processTurnStream({
          db,
          llm,
          sessionId: id,
          userContent: content,
        })) {
          send(ev.type, ev);
        }
      } catch (err) {
        send("error", {
          message: err instanceof Error ? err.message : "本轮处理失败",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
