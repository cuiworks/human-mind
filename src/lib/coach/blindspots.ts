import {
  PRESET_BLIND_SPOTS,
  type ActiveBlindSpot,
  type BlindSpotObservationDTO,
} from "@/lib/types";

const DESCRIPTION_MAP = new Map<string, string>(
  PRESET_BLIND_SPOTS.map((item) => [item.tag, item.description])
);

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const DECAY_CONSTANT_DAYS = 30;

export function getBlindSpotDescription(tag: string): string {
  const preset = DESCRIPTION_MAP.get(tag);
  if (preset) return preset;
  if (tag.startsWith("other:")) {
    return `自定义识别的反复思维模式：${tag.slice(6).trim()}`;
  }
  return "训练中观察到的反复思维模式";
}

export function computeTimeDecay(createdAt: number, now: number): number {
  const ageDays = Math.max(0, (now - createdAt) / MS_PER_DAY);
  return Math.exp(-ageDays / DECAY_CONSTANT_DAYS);
}

export function verdictWeight(verdict: "agree" | "disagree" | null): number {
  if (verdict === "agree") return 1.25;
  if (verdict === "disagree") return 0.35;
  return 1.0;
}

export interface BlindSpotSummary extends ActiveBlindSpot {
  isActive: boolean;
}

/**
 * Aggregate blind-spot observations with time decay and user verdict weighting.
 * A tag is marked `isActive` when it appears in >= 2 of the last 5 sessions.
 */
export function aggregateBlindSpots(
  observations: BlindSpotObservationDTO[],
  recentSessionIds: string[],
  now: number = Date.now()
): BlindSpotSummary[] {
  const recentSet = new Set(recentSessionIds.slice(0, 5));
  const grouped = new Map<string, BlindSpotObservationDTO[]>();

  for (const obs of observations) {
    const arr = grouped.get(obs.tag) ?? [];
    arr.push(obs);
    grouped.set(obs.tag, arr);
  }

  const summaries: BlindSpotSummary[] = [];

  for (const [tag, list] of grouped.entries()) {
    let score = 0;
    const recentSessionsHit = new Set<string>();

    for (const obs of list) {
      const decay = computeTimeDecay(obs.createdAt, now);
      score += obs.confidence * decay * verdictWeight(obs.userVerdict);
      if (recentSet.has(obs.sessionId)) {
        recentSessionsHit.add(obs.sessionId);
      }
    }

    const sortedEvidences = [...list]
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((o) => ({
        id: o.id,
        sessionId: o.sessionId,
        evidence: o.evidence,
        confidence: o.confidence,
        userVerdict: o.userVerdict,
        createdAt: o.createdAt,
      }));

    summaries.push({
      tag,
      description: getBlindSpotDescription(tag),
      score: Math.round(score * 100) / 100,
      count: list.length,
      recentSessionCount: recentSessionsHit.size,
      isActive: recentSessionsHit.size >= 2,
      evidences: sortedEvidences,
    });
  }

  return summaries.sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    return b.score - a.score;
  });
}

/**
 * Select Top N blind spots to inject into the next training session's coach prompt.
 * Prioritizes active blind spots (>= 2 of last 5 sessions); if fewer than `limit` exist
 * (e.g. user's 2nd session overall), backfills with high-scoring recent observations so
 * the coach immediately challenges patterns recorded in the previous session.
 */
export function selectBlindSpotsForPrompt(
  summaries: BlindSpotSummary[],
  limit: number = 3
): BlindSpotSummary[] {
  const active = summaries.filter((s) => s.isActive);
  if (active.length >= limit) {
    return active.slice(0, limit);
  }
  const rest = summaries.filter((s) => !s.isActive && s.score >= 0.45);
  return [...active, ...rest].slice(0, limit);
}
