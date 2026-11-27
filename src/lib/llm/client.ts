import OpenAI from "openai";
import { z } from "zod";
import type { LLMConfig } from "../settings";
import { mockChatStream, mockChatJSON } from "./mock";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LLMClient {
  chatStream(
    messages: ChatMessage[],
    options?: { temperature?: number; purpose?: string; stage?: number }
  ): AsyncGenerator<string, string, unknown>;
  chatText(
    messages: ChatMessage[],
    options?: { temperature?: number; purpose?: string; stage?: number }
  ): Promise<string>;
  chatJSON<T>(
    messages: ChatMessage[],
    schema: z.ZodType<T, z.ZodTypeDef, unknown>,
    options?: { temperature?: number; purpose?: string; stage?: number }
  ): Promise<T>;
  testConnection(): Promise<{ ok: boolean; latencyMs: number; message: string }>;
}

/**
 * Remember per-model parameter quirks in memory so we don't waste a failed
 * round-trip on every subsequent observer / coach / evaluator call.
 */
const noCustomTemperatureModels = new Set<string>();
const noResponseFormatModels = new Set<string>();
const noMaxTokensModels = new Set<string>();

export function classifyParamError(err: unknown): {
  temperatureRejected: boolean;
  responseFormatRejected: boolean;
  maxTokensRejected: boolean;
} {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return {
    temperatureRejected:
      msg.includes("temperature") &&
      (msg.includes("unsupported") ||
        msg.includes("not support") ||
        msg.includes("invalid") ||
        msg.includes("only the default") ||
        msg.includes("must be")),
    responseFormatRejected:
      msg.includes("response_format") ||
      msg.includes("json_object") ||
      msg.includes("structured output"),
    maxTokensRejected:
      msg.includes("max_tokens") &&
      (msg.includes("unsupported") ||
        msg.includes("max_completion_tokens") ||
        msg.includes("not support")),
  };
}

/**
 * Extract JSON object/array from raw model text (handles markdown code fences or prose wrapping).
 */
export function extractJsonString(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    return fenceMatch[1].trim();
  }
  const firstObj = trimmed.indexOf("{");
  const lastObj = trimmed.lastIndexOf("}");
  if (firstObj !== -1 && lastObj > firstObj) {
    return trimmed.slice(firstObj, lastObj + 1);
  }
  const firstArr = trimmed.indexOf("[");
  const lastArr = trimmed.lastIndexOf("]");
  if (firstArr !== -1 && lastArr > firstArr) {
    return trimmed.slice(firstArr, lastArr + 1);
  }
  return trimmed;
}

export function parseJsonWithSchema<T>(
  raw: string,
  schema: z.ZodType<T, z.ZodTypeDef, unknown>
): T {
  const jsonStr = extractJsonString(raw);
  const parsed = JSON.parse(jsonStr);
  return schema.parse(parsed);
}

/**
 * Execute an OpenAI-compatible chat completion with automatic fallback when a model
 * rejects `temperature`, `response_format`, or `max_tokens` (common on reasoning models).
 */
export async function callCompletionWithFallback<TResult>(
  modelKey: string,
  initialOpts: {
    temperature?: number;
    useResponseFormat?: boolean;
    maxTokens?: number;
  },
  invoke: (opts: {
    temperature?: number;
    useResponseFormat: boolean;
    maxTokens?: number;
    useMaxCompletionTokens: boolean;
  }) => Promise<TResult>
): Promise<TResult> {
  let temperature = noCustomTemperatureModels.has(modelKey)
    ? undefined
    : initialOpts.temperature;
  let useResponseFormat = noResponseFormatModels.has(modelKey)
    ? false
    : Boolean(initialOpts.useResponseFormat);
  let useMaxCompletionTokens = noMaxTokensModels.has(modelKey);
  let maxTokens = initialOpts.maxTokens;

  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      return await invoke({
        temperature,
        useResponseFormat,
        maxTokens,
        useMaxCompletionTokens,
      });
    } catch (err) {
      const kind = classifyParamError(err);
      let adjusted = false;

      if (kind.temperatureRejected && temperature !== undefined) {
        noCustomTemperatureModels.add(modelKey);
        temperature = undefined;
        adjusted = true;
      }
      if (kind.responseFormatRejected && useResponseFormat) {
        noResponseFormatModels.add(modelKey);
        useResponseFormat = false;
        adjusted = true;
      }
      if (kind.maxTokensRejected && maxTokens !== undefined) {
        noMaxTokensModels.add(modelKey);
        if (!useMaxCompletionTokens) {
          useMaxCompletionTokens = true;
        } else {
          maxTokens = undefined;
        }
        adjusted = true;
      }

      // Generic fallback if response_format failed with an opaque provider error
      if (!adjusted && useResponseFormat) {
        noResponseFormatModels.add(modelKey);
        useResponseFormat = false;
        adjusted = true;
      }

      if (!adjusted) {
        throw err;
      }
    }
  }

  return invoke({
    temperature: undefined,
    useResponseFormat: false,
    maxTokens: undefined,
    useMaxCompletionTokens: false,
  });
}

export function createLLMClient(config: LLMConfig): LLMClient {
  if (config.mockMode) {
    return {
      async *chatStream(messages, options) {
        let full = "";
        for await (const chunk of mockChatStream(messages, options)) {
          full += chunk;
          yield chunk;
        }
        return full;
      },
      async chatText(messages, options) {
        let full = "";
        for await (const chunk of mockChatStream(messages, options)) {
          full += chunk;
        }
        return full;
      },
      async chatJSON(messages, schema, options) {
        const raw = mockChatJSON(messages, options);
        return schema.parse(raw);
      },
      async testConnection() {
        return {
          ok: true,
          latencyMs: 12,
          message: "当前处于离线演示模式（MOCK_LLM=1），无需真实 API Key。",
        };
      },
    };
  }

  const modelKey = `${config.baseUrl}::${config.model}`;

  const getOpenAI = () => {
    if (!config.apiKey) {
      throw new Error(
        "未配置模型 API Key。请前往「设置」页填写 API Key，或开启离线演示模式（MOCK_LLM=1）。"
      );
    }
    return new OpenAI({
      apiKey: config.apiKey,
      baseURL: config.baseUrl,
    });
  };

  return {
    async *chatStream(messages, options) {
      const client = getOpenAI();
      const stream = await callCompletionWithFallback(
        modelKey,
        { temperature: options?.temperature ?? config.temperature },
        ({ temperature }) =>
          client.chat.completions.create({
            model: config.model,
            messages,
            ...(temperature !== undefined ? { temperature } : {}),
            stream: true,
          })
      );

      let full = "";
      for await (const part of stream) {
        const delta = part.choices?.[0]?.delta?.content ?? "";
        if (delta) {
          full += delta;
          yield delta;
        }
      }
      return full;
    },

    async chatText(messages, options) {
      const client = getOpenAI();
      const res = await callCompletionWithFallback(
        modelKey,
        { temperature: options?.temperature ?? config.temperature },
        ({ temperature }) =>
          client.chat.completions.create({
            model: config.model,
            messages,
            ...(temperature !== undefined ? { temperature } : {}),
          })
      );
      return res.choices?.[0]?.message?.content?.trim() ?? "";
    },

    async chatJSON<T>(
      messages: ChatMessage[],
      schema: z.ZodType<T, z.ZodTypeDef, unknown>,
      options?: { temperature?: number; purpose?: string; stage?: number }
    ): Promise<T> {
      const client = getOpenAI();
      const requestedTemp = options?.temperature ?? 0.2;

      const attempt = async (
        msgs: ChatMessage[],
        useResponseFormat: boolean
      ): Promise<string> => {
        const res = await callCompletionWithFallback(
          modelKey,
          { temperature: requestedTemp, useResponseFormat },
          ({ temperature, useResponseFormat: useRF }) =>
            client.chat.completions.create({
              model: config.model,
              messages: msgs,
              ...(temperature !== undefined ? { temperature } : {}),
              ...(useRF
                ? { response_format: { type: "json_object" as const } }
                : {}),
            })
        );
        return res.choices?.[0]?.message?.content ?? "";
      };

      let lastError: unknown = null;
      const firstRaw = await attempt(messages, true);
      try {
        return parseJsonWithSchema(firstRaw, schema);
      } catch (err) {
        lastError = err;
      }

      // Retry once with explicit repair instruction
      const retryMessages: ChatMessage[] = [
        ...messages,
        { role: "assistant", content: firstRaw },
        {
          role: "user",
          content: `你刚才输出的 JSON 无法通过结构校验（错误：${
            lastError instanceof Error ? lastError.message : String(lastError)
          }）。请严格只输出一个合法 JSON 对象，不要包含多余说明文字或注释。`,
        },
      ];
      const secondRaw = await attempt(retryMessages, false);
      return parseJsonWithSchema(secondRaw, schema);
    },

    async testConnection() {
      const start = Date.now();
      try {
        const client = getOpenAI();
        const res = await callCompletionWithFallback(
          modelKey,
          { temperature: config.temperature, maxTokens: 32 },
          ({ temperature, maxTokens, useMaxCompletionTokens }) =>
            client.chat.completions.create({
              model: config.model,
              messages: [{ role: "user", content: "回复 OK 两个字母即可。" }],
              ...(temperature !== undefined ? { temperature } : {}),
              ...(maxTokens !== undefined
                ? useMaxCompletionTokens
                  ? { max_completion_tokens: maxTokens }
                  : { max_tokens: maxTokens }
                : {}),
            })
        );
        const content = res.choices?.[0]?.message?.content?.trim() ?? "";
        return {
          ok: true,
          latencyMs: Date.now() - start,
          message: `连接成功（模型返回：${content || "空"}）`,
        };
      } catch (err) {
        return {
          ok: false,
          latencyMs: Date.now() - start,
          message:
            err instanceof Error ? err.message : "连接失败，请检查接口地址与密钥。",
        };
      }
    },
  };
}
