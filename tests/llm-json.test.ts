import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  callCompletionWithFallback,
  extractJsonString,
  parseJsonWithSchema,
} from "@/lib/llm/client";

const SampleSchema = z.object({
  stageReady: z.boolean(),
  count: z.number().int(),
});

describe("LLM JSON extraction, parameter fallback, and schema validation", () => {
  it("extracts JSON inside markdown code fences", () => {
    const raw = `好的，以下是分析结果：\n\`\`\`json\n{"stageReady": true, "count": 3}\n\`\`\`\n完毕。`;
    const parsed = parseJsonWithSchema(raw, SampleSchema);
    expect(parsed).toEqual({ stageReady: true, count: 3 });
  });

  it("extracts JSON surrounded by plain prose", () => {
    const raw = `结果如下：{"stageReady": false, "count": 1} 供参考。`;
    expect(extractJsonString(raw)).toBe(`{"stageReady": false, "count": 1}`);
    const parsed = parseJsonWithSchema(raw, SampleSchema);
    expect(parsed.stageReady).toBe(false);
  });

  it("throws when zod validation fails", () => {
    const bad = `{"stageReady": "yes", "count": 1.5}`;
    expect(() => parseJsonWithSchema(bad, SampleSchema)).toThrow();
  });

  it("retries without temperature and response_format when model rejects them", async () => {
    const calls: { temperature?: number; useResponseFormat: boolean }[] = [];
    const result = await callCompletionWithFallback(
      "test-reasoning-model",
      { temperature: 0.1, useResponseFormat: true },
      async (opts) => {
        calls.push({
          temperature: opts.temperature,
          useResponseFormat: opts.useResponseFormat,
        });
        if (opts.temperature !== undefined) {
          throw new Error(
            "400 Unsupported value: 'temperature' does not support 0.1 with this model. Only the default (1) value is supported."
          );
        }
        if (opts.useResponseFormat) {
          throw new Error("400 response_format json_object is not supported");
        }
        return "ok";
      }
    );
    expect(result).toBe("ok");
    expect(calls).toEqual([
      { temperature: 0.1, useResponseFormat: true },
      { temperature: undefined, useResponseFormat: true },
      { temperature: undefined, useResponseFormat: false },
    ]);
  });
});
