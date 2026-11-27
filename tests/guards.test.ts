import { describe, expect, it } from "vitest";
import { checkCoachOutput, countQuestions } from "@/lib/coach/guards";
import type { HiddenAnswer } from "@/lib/types";

const SAMPLE_HIDDEN: HiddenAnswer = {
  mechanism:
    "将收银、记账、卫生隔离与排队决策全部前置：厨师双手无需接触现金，小票构成防止员工私吞现金的物理审计凭据。",
  stakeholders: "店主省去收银员；厨师专注出餐；食客减少社交摩擦。",
  humanNeeds: "高密度城市中快节奏、低社交负担的用餐体验。",
  opportunities:
    "在社区理发、诊所基础项目、手工坊，把支付与选项决策前置到物理入口提升坪效。",
};

describe("coach output guards", () => {
  it("counts questions correctly", () => {
    expect(countQuestions("你觉得最反常的是什么？")).toBe(1);
    expect(countQuestions("谁获益？谁受损？")).toBe(2);
    expect(countQuestions("这是一句陈述。")).toBe(0);
  });

  it("passes a clean single Socratic question without spoilers", () => {
    const res = checkCoachOutput(
      "你只注意到了机器本身的价格。如果站在只有两三个人手的小店老板角度，买这台昂贵机器帮他省掉了哪项隐形成本？",
      SAMPLE_HIDDEN,
      { stage: 3 }
    );
    expect(res.ok).toBe(true);
    expect(res.violations).toHaveLength(0);
  });

  it("flags multiple questions", () => {
    const res = checkCoachOutput(
      "你觉得老板图什么？顾客又为什么不反感先付钱？",
      SAMPLE_HIDDEN,
      { stage: 3 }
    );
    expect(res.ok).toBe(false);
    expect(res.violations.some((v) => v.code === "multiple_questions")).toBe(true);
  });

  it("flags missing question", () => {
    const res = checkCoachOutput(
      "请从运营成本的角度再思考一下这个现象。",
      SAMPLE_HIDDEN,
      { stage: 3 }
    );
    expect(res.ok).toBe(false);
    expect(res.violations.some((v) => v.code === "missing_question")).toBe(true);
  });

  it("flags empty flattery", () => {
    const res = checkCoachOutput(
      "非常棒的想法！你觉得下一步怎么落地？",
      SAMPLE_HIDDEN,
      { stage: 4 }
    );
    expect(res.ok).toBe(false);
    expect(res.violations.some((v) => v.code === "flattery")).toBe(true);
  });

  it("flags spoiler leaks from hidden answer card in early stages", () => {
    const res = checkCoachOutput(
      "其实核心在于卫生隔离与排队决策全部前置，厨师双手无需接触现金，还能防止员工私吞现金，你觉得呢？",
      SAMPLE_HIDDEN,
      { stage: 2 }
    );
    expect(res.ok).toBe(false);
    expect(res.violations.some((v) => v.code === "spoiler_leak")).toBe(true);
  });
});
