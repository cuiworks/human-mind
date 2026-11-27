import { z } from "zod";
import { desc, eq, isNull } from "drizzle-orm";
import { nanoid } from "nanoid";
import type { AppDatabase } from "@/db/client";
import { phenomena, sessions } from "@/db/schema";
import {
  DOMAINS,
  getDomainLabel,
  type DomainKey,
  type FullPhenomenon,
  type HiddenAnswer,
} from "@/lib/types";
import type { LLMClient } from "@/lib/llm/client";
import { buildGeneratePhenomenonMessages } from "./prompts";

const GeneratedPhenomenonSchema = z.object({
  title: z.string().min(4),
  domain: z.string().min(2),
  background: z.string().min(30),
  hidden: z.object({
    mechanism: z.string().min(10),
    stakeholders: z.string().min(5),
    humanNeeds: z.string().min(5),
    opportunities: z.string().min(5),
  }),
  verifyHints: z.array(z.string()).min(1),
});

export interface DomainWeight {
  domain: DomainKey;
  weight: number;
}

/**
 * Compute domain selection weights:
 * - Excludes user's familiar domains (unless every domain is marked familiar).
 * - Heavily down-weights domains used in the most recent 3 sessions.
 */
export function computeDomainWeights(params: {
  familiarDomains: string[];
  recentDomains: string[];
}): DomainWeight[] {
  const familiarSet = new Set(params.familiarDomains);
  const allKeys = DOMAINS.map((d) => d.key);

  const eligible = allKeys.filter((d) => !familiarSet.has(d));
  const pool = eligible.length > 0 ? eligible : allKeys;

  const recentThree = params.recentDomains.slice(0, 3);

  return pool.map((domain) => {
    const recentIdx = recentThree.indexOf(domain);
    let weight = 10;
    if (recentIdx === 0) weight = 1; // most recent
    else if (recentIdx === 1) weight = 2;
    else if (recentIdx === 2) weight = 4;
    return { domain, weight };
  });
}

export function pickWeightedDomain(
  weights: DomainWeight[],
  rng: () => number = Math.random
): DomainKey {
  const total = weights.reduce((acc, w) => acc + w.weight, 0);
  let r = rng() * total;
  for (const item of weights) {
    r -= item.weight;
    if (r <= 0) return item.domain;
  }
  return weights[weights.length - 1].domain;
}

export function rowToFullPhenomenon(
  row: typeof phenomena.$inferSelect
): FullPhenomenon {
  let hidden: HiddenAnswer = {
    mechanism: "",
    stakeholders: "",
    humanNeeds: "",
    opportunities: "",
  };
  let verifyHints: string[] = [];
  try {
    hidden = JSON.parse(row.hiddenJson) as HiddenAnswer;
  } catch {
    // keep default
  }
  try {
    const parsed = JSON.parse(row.verifyHintsJson);
    if (Array.isArray(parsed)) verifyHints = parsed;
  } catch {
    // keep default
  }
  return {
    id: row.id,
    domain: row.domain,
    domainLabel: getDomainLabel(row.domain),
    title: row.title,
    background: row.background,
    hidden,
    verifyHints,
    source: row.source === "generated" ? "generated" : "seed",
  };
}

export async function pickOrGeneratePhenomenon(params: {
  db: AppDatabase;
  llm: LLMClient;
  requestedDomain?: string;
  familiarDomains: string[];
}): Promise<FullPhenomenon> {
  const { db, llm, requestedDomain, familiarDomains } = params;

  // Determine target domain
  let targetDomain: DomainKey;
  if (
    requestedDomain &&
    DOMAINS.some((d) => d.key === requestedDomain)
  ) {
    targetDomain = requestedDomain as DomainKey;
  } else {
    // Query recent 3 sessions' domains
    const recentRows = db
      .select({ domain: phenomena.domain })
      .from(sessions)
      .innerJoin(phenomena, eq(sessions.phenomenonId, phenomena.id))
      .orderBy(desc(sessions.startedAt))
      .limit(3)
      .all();

    const weights = computeDomainWeights({
      familiarDomains,
      recentDomains: recentRows.map((r) => r.domain),
    });
    targetDomain = pickWeightedDomain(weights);
  }

  // 1. Prefer unused seed phenomena in targetDomain
  const unusedSeeds = db
    .select()
    .from(phenomena)
    .where(eq(phenomena.domain, targetDomain))
    .all()
    .filter((p) => p.usedAt === null);

  if (unusedSeeds.length > 0) {
    const chosen = unusedSeeds[Math.floor(Math.random() * unusedSeeds.length)];
    db.update(phenomena)
      .set({ usedAt: Date.now() })
      .where(eq(phenomena.id, chosen.id))
      .run();
    return rowToFullPhenomenon(chosen);
  }

  // 2. Otherwise generate a new phenomenon via LLM
  const existingTitles = db
    .select({ title: phenomena.title })
    .from(phenomena)
    .where(eq(phenomena.domain, targetDomain))
    .all()
    .map((r) => r.title);

  try {
    const generated = await llm.chatJSON(
      buildGeneratePhenomenonMessages({
        domainKey: targetDomain,
        existingTitles,
      }),
      GeneratedPhenomenonSchema,
      { temperature: 0.7, purpose: "generate-phenomenon" }
    );

    const now = Date.now();
    const id = `gen-${nanoid(10)}`;
    const record = {
      id,
      domain: targetDomain,
      title: generated.title,
      background: generated.background,
      hiddenJson: JSON.stringify(generated.hidden),
      verifyHintsJson: JSON.stringify(generated.verifyHints),
      source: "generated" as const,
      usedAt: now,
      createdAt: now,
    };
    db.insert(phenomena).values(record).run();
    return rowToFullPhenomenon(record);
  } catch {
    // 3. Fallback: pick least recently used phenomenon in targetDomain or any unused phenomenon
    const anyUnused = db
      .select()
      .from(phenomena)
      .where(isNull(phenomena.usedAt))
      .all();
    const fallbackPool =
      anyUnused.length > 0
        ? anyUnused
        : db
            .select()
            .from(phenomena)
            .where(eq(phenomena.domain, targetDomain))
            .all();
    fallbackPool.sort((a, b) => (a.usedAt ?? 0) - (b.usedAt ?? 0));
    const chosen = fallbackPool[0];
    db.update(phenomena)
      .set({ usedAt: Date.now() })
      .where(eq(phenomena.id, chosen.id))
      .run();
    return rowToFullPhenomenon(chosen);
  }
}
