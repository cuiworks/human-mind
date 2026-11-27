import type { AppDatabase } from "@/db/client";
import { settings, userProfile } from "@/db/schema";
import { eq } from "drizzle-orm";
import type { UserProfileDTO } from "./types";

export interface LLMConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature: number;
  mockMode: boolean;
}

export function getLLMConfig(db: AppDatabase): LLMConfig {
  const rows = db.select().from(settings).all();
  const map = new Map(rows.map((r) => [r.key, r.value]));

  const envMock = process.env.MOCK_LLM === "1" || process.env.MOCK_LLM === "true";
  const dbMock = map.get("mock_llm");
  const mockMode = dbMock !== undefined ? dbMock === "1" || dbMock === "true" : envMock;

  const baseUrl =
    map.get("llm_base_url")?.trim() ||
    process.env.LLM_BASE_URL?.trim() ||
    "https://api.deepseek.com/v1";
  const apiKey =
    map.get("llm_api_key")?.trim() || process.env.LLM_API_KEY?.trim() || "";
  const model =
    map.get("llm_model")?.trim() ||
    process.env.LLM_MODEL?.trim() ||
    "deepseek-chat";
  const tempRaw =
    map.get("llm_temperature") ?? process.env.LLM_TEMPERATURE ?? "0.7";
  const parsedTemp = Number.parseFloat(tempRaw);
  const temperature = Number.isFinite(parsedTemp)
    ? Math.min(1.5, Math.max(0, parsedTemp))
    : 0.7;

  return {
    baseUrl,
    apiKey,
    model,
    temperature,
    mockMode,
  };
}

export function saveLLMConfig(
  db: AppDatabase,
  input: Partial<{
    baseUrl: string;
    apiKey: string;
    model: string;
    temperature: number;
    mockMode: boolean;
  }>
): void {
  const now = Date.now();
  const entries: [string, string][] = [];
  if (input.baseUrl !== undefined) entries.push(["llm_base_url", input.baseUrl.trim()]);
  if (input.apiKey !== undefined && input.apiKey !== "__KEEP__") {
    entries.push(["llm_api_key", input.apiKey.trim()]);
  }
  if (input.model !== undefined) entries.push(["llm_model", input.model.trim()]);
  if (input.temperature !== undefined) {
    entries.push(["llm_temperature", String(input.temperature)]);
  }
  if (input.mockMode !== undefined) {
    entries.push(["mock_llm", input.mockMode ? "1" : "0"]);
  }

  for (const [key, value] of entries) {
    db.insert(settings)
      .values({ key, value, updatedAt: now })
      .onConflictDoUpdate({
        target: settings.key,
        set: { value, updatedAt: now },
      })
      .run();
  }
}

export function maskApiKey(key: string): string {
  if (!key) return "";
  if (key.length <= 8) return "****";
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

export function getUserProfile(db: AppDatabase): UserProfileDTO {
  const row = db
    .select()
    .from(userProfile)
    .where(eq(userProfile.id, 1))
    .get();
  if (!row) {
    return {
      occupation: "",
      industry: "",
      familiarDomains: [],
      notes: "",
      onboarded: false,
    };
  }
  let familiarDomains: string[] = [];
  try {
    const parsed = JSON.parse(row.familiarDomains);
    if (Array.isArray(parsed)) {
      familiarDomains = parsed.filter((x): x is string => typeof x === "string");
    }
  } catch {
    familiarDomains = [];
  }
  return {
    occupation: row.occupation,
    industry: row.industry,
    familiarDomains,
    notes: row.notes,
    onboarded: row.onboarded === 1,
  };
}

export function saveUserProfile(
  db: AppDatabase,
  input: Partial<UserProfileDTO>
): UserProfileDTO {
  const current = getUserProfile(db);
  const next: UserProfileDTO = {
    occupation: input.occupation ?? current.occupation,
    industry: input.industry ?? current.industry,
    familiarDomains: input.familiarDomains ?? current.familiarDomains,
    notes: input.notes ?? current.notes,
    onboarded: input.onboarded ?? current.onboarded,
  };
  const now = Date.now();
  db.insert(userProfile)
    .values({
      id: 1,
      occupation: next.occupation,
      industry: next.industry,
      familiarDomains: JSON.stringify(next.familiarDomains),
      notes: next.notes,
      onboarded: next.onboarded ? 1 : 0,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: userProfile.id,
      set: {
        occupation: next.occupation,
        industry: next.industry,
        familiarDomains: JSON.stringify(next.familiarDomains),
        notes: next.notes,
        onboarded: next.onboarded ? 1 : 0,
        updatedAt: now,
      },
    })
    .run();
  return next;
}
