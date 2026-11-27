import { describe, expect, it } from "vitest";
import { evaluateStageGate } from "@/lib/coach/stages";

describe("evaluateStageGate", () => {
  it("blocks advancing when userTurnsInStage is below minUserTurns", () => {
    const res = evaluateStageGate({
      stage: 3, // minUserTurns = 2
      userTurnsInStage: 1,
      observerReady: true,
      observerReason: "分析不错",
      ideas: [],
    });
    expect(res.canAdvance).toBe(false);
    expect(res.missingRequirements[0]).toContain("至少需要完成 2 轮");
  });

  it("blocks stage 4 when fewer than 3 ideas are recorded even if observer says ready", () => {
    const res = evaluateStageGate({
      stage: 4,
      userTurnsInStage: 2,
      observerReady: true,
      observerReason: "构想不错",
      ideas: [
        { title: "社区工具共享柜", isSoftwareOrAI: false },
        { title: "菜市场预售券", isSoftwareOrAI: false },
      ],
    });
    expect(res.canAdvance).toBe(false);
    expect(res.missingRequirements.some((m) => m.includes("至少需要独立提出 3 个"))).toBe(true);
  });

  it("blocks stage 4 when all 3 ideas are software/AI", () => {
    const res = evaluateStageGate({
      stage: 4,
      userTurnsInStage: 2,
      observerReady: true,
      observerReason: "已满3个",
      ideas: [
        { title: "AI 问答助手", isSoftwareOrAI: true },
        { title: "智能推荐 App", isSoftwareOrAI: true },
        { title: "SaaS 协同平台", isSoftwareOrAI: true },
      ],
    });
    expect(res.canAdvance).toBe(false);
    expect(res.missingRequirements.some((m) => m.includes("非软件"))).toBe(true);
  });

  it("allows stage 4 when >= 3 ideas include at least one non-software idea and observerReady is true", () => {
    const res = evaluateStageGate({
      stage: 4,
      userTurnsInStage: 1,
      observerReady: true,
      observerReason: "已提出多个跨领域构想",
      ideas: [
        { title: "社区诊所前置分诊筹码", isSoftwareOrAI: false },
        { title: "手作体验馆半成品礼盒", isSoftwareOrAI: false },
        { title: "预约排队小程序", isSoftwareOrAI: true },
      ],
    });
    expect(res.canAdvance).toBe(true);
    expect(res.missingRequirements).toHaveLength(0);
  });

  it("blocks advancing when observerReady is false", () => {
    const res = evaluateStageGate({
      stage: 5,
      userTurnsInStage: 3,
      observerReady: false,
      observerReason: "尚未正面回应核心假设质疑",
      ideas: [],
    });
    expect(res.canAdvance).toBe(false);
    expect(res.reason).toContain("尚未正面回应");
  });
});
