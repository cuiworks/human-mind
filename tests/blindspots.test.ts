import { describe, expect, it } from "vitest";
import {
  aggregateBlindSpots,
  computeTimeDecay,
  selectBlindSpotsForPrompt,
} from "@/lib/coach/blindspots";
import type { BlindSpotObservationDTO } from "@/lib/types";

const DAY = 24 * 60 * 60 * 1000;

describe("blindspots aggregation", () => {
  it("applies exponential time decay properly", () => {
    const now = Date.now();
    const fresh = computeTimeDecay(now, now);
    const old30 = computeTimeDecay(now - 30 * DAY, now);
    expect(fresh).toBeCloseTo(1, 5);
    expect(old30).toBeLessThan(0.4);
    expect(old30).toBeGreaterThan(0.35);
  });

  it("marks tags appearing in >= 2 of last 5 sessions as active and down-weights disagree verdicts", () => {
    const now = Date.now();
    const recentSessions = ["s5", "s4", "s3", "s2", "s1"];
    const obs: BlindSpotObservationDTO[] = [
      {
        id: "1",
        sessionId: "s5",
        messageId: null,
        tag: "技术解决主义",
        evidence: "做一个 AI 助手就能解决",
        confidence: 0.9,
        userVerdict: null,
        createdAt: now - 1 * DAY,
      },
      {
        id: "2",
        sessionId: "s4",
        messageId: null,
        tag: "技术解决主义",
        evidence: "开发一个小程序平台",
        confidence: 0.85,
        userVerdict: "agree",
        createdAt: now - 2 * DAY,
      },
      {
        id: "3",
        sessionId: "s5",
        messageId: null,
        tag: "精英视角",
        evidence: "白领下班都会愿意付费",
        confidence: 0.9,
        userVerdict: "disagree",
        createdAt: now - 1 * DAY,
      },
      {
        id: "4",
        sessionId: "s4",
        messageId: null,
        tag: "精英视角",
        evidence: "大家都有高端手机",
        confidence: 0.9,
        userVerdict: "disagree",
        createdAt: now - 2 * DAY,
      },
      {
        id: "5",
        sessionId: "s5",
        messageId: null,
        tag: "一阶思维",
        evidence: "直接涨价就行",
        confidence: 0.8,
        userVerdict: null,
        createdAt: now - 1 * DAY,
      },
    ];

    const summary = aggregateBlindSpots(obs, recentSessions, now);
    const tech = summary.find((s) => s.tag === "技术解决主义")!;
    const elite = summary.find((s) => s.tag === "精英视角")!;
    const firstOrder = summary.find((s) => s.tag === "一阶思维")!;

    expect(tech.isActive).toBe(true);
    expect(elite.isActive).toBe(true);
    expect(firstOrder.isActive).toBe(false);
    // Disagree heavily reduces score compared to agree/null
    expect(tech.score).toBeGreaterThan(elite.score * 2);
  });

  it("backfills recent high-scoring blind spots on early sessions", () => {
    const now = Date.now();
    const obs: BlindSpotObservationDTO[] = [
      {
        id: "1",
        sessionId: "s1",
        messageId: null,
        tag: "技术解决主义",
        evidence: "做个 App",
        confidence: 0.85,
        userVerdict: null,
        createdAt: now,
      },
    ];
    const summary = aggregateBlindSpots(obs, ["s1"], now);
    expect(summary[0].isActive).toBe(false);
    const forPrompt = selectBlindSpotsForPrompt(summary, 3);
    expect(forPrompt).toHaveLength(1);
    expect(forPrompt[0].tag).toBe("技术解决主义");
  });
});
