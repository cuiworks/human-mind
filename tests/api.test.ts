import { describe, expect, it } from "vitest";
import { createTestDb } from "@/db/client";
import { createLLMClient } from "@/lib/llm/client";
import {
  advanceTrainingStage,
  createTrainingSession,
  getSessionDetail,
  processTurnStream,
} from "@/lib/coach/engine";
import { exportSessionToMarkdown } from "@/lib/coach/export";

function createMockLlm() {
  return createLLMClient({
    baseUrl: "http://mock",
    apiKey: "",
    model: "mock",
    temperature: 0.7,
    mockMode: true,
  });
}

describe("session lifecycle, anti-spoiler enforcement, and export", () => {
  it("strictly omits hidden answer card before completion and reveals it after stage 8", async () => {
    const { db, sqlite } = createTestDb();
    const llm = createMockLlm();

    try {
      const created = await createTrainingSession({ db, llm });
      expect(created.stage).toBe(2);
      expect(created.status).toBe("active");
      expect("hidden" in created.phenomenon).toBe(false);

      // Export before completion must NOT contain hidden answer section
      const midMd = exportSessionToMarkdown(created);
      expect(midMd).not.toContain("隐藏底牌揭晓");

      // Walk through stages 2 -> 8
      const runTurn = async (text: string) => {
        for await (const _ev of processTurnStream({
          db,
          llm,
          sessionId: created.id,
          userContent: text,
        })) {
          void _ev;
        }
      };

      // Stage 2 (min 1)
      await runTurn("我觉得最反常的是他们宁愿提前花钱也要保留这套笨重流程。");
      let detail = getSessionDetail(db, created.id)!;
      expect(detail.stageGate.canAdvance).toBe(true);
      await advanceTrainingStage({ db, llm, sessionId: created.id });

      // Stage 3 (min 2)
      await runTurn("运行机制上是把决策与审核前置，降低后端出错成本。");
      await runTurn("各方利益在于执行者减少摩擦，人性需求是避免尴尬与不确定性。");
      await advanceTrainingStage({ db, llm, sessionId: created.id });

      // Stage 4: first try only software ideas -> gate must block!
      await runTurn("1. 做一个 AI 智能排班软件；2. 做一个小程序点餐平台；3. 做一个 SaaS 工具。");
      detail = getSessionDetail(db, created.id)!;
      expect(detail.ideas.length).toBeGreaterThanOrEqual(3);
      expect(detail.stageGate.canAdvance).toBe(false);

      // Add a non-software idea -> now gate allows advancing
      await runTurn("4. 在社区维修铺门口设置标准化透明定价筹码箱，先拿牌后修车。");
      detail = getSessionDetail(db, created.id)!;
      expect(detail.stageGate.canAdvance).toBe(true);
      await advanceTrainingStage({ db, llm, sessionId: created.id });

      // Stage 5 (min 2)
      await runTurn("我假设用户一定愿意先拿筹码，其实老年人可能更习惯直接开口问价。");
      await runTurn("我准备先在楼下修车铺观察半小时，看大家进门第一句话问什么。");
      await advanceTrainingStage({ db, llm, sessionId: created.id });

      // Stage 6 (min 2)
      await runTurn("55 岁县城小店主会觉得筹码太死板，失去讨价还价留熟客的弹性。");
      await runTurn("低收入临时工和外来游客则可能欢迎明码标价避免被宰，但老人需要口头协助。");
      await advanceTrainingStage({ db, llm, sessionId: created.id });

      // Stage 7 (min 2)
      await runTurn("二阶影响是同行模仿之后，大家开始把复杂故障拆分收费来钻空子。");
      await runTurn("三阶影响是两年后顾客和店主之间的信任从熟人关系变成契约关系，定制服务萎缩。");

      // Still active before stage 8 -> hidden still absent!
      const beforeFinal = getSessionDetail(db, created.id)!;
      expect("hidden" in beforeFinal.phenomenon).toBe(false);

      // Advance to stage 8 -> completes session, generates evaluation + tasks, reveals hidden!
      const completed = await advanceTrainingStage({
        db,
        llm,
        sessionId: created.id,
      });
      expect(completed.stage).toBe(8);
      expect(completed.status).toBe("completed");
      expect("hidden" in completed.phenomenon).toBe(true);
      expect(completed.evaluation).not.toBeNull();
      expect(completed.tasks.length).toBeGreaterThanOrEqual(2);
      expect(completed.blindSpots.length).toBeGreaterThanOrEqual(1);

      const finalMd = exportSessionToMarkdown(completed);
      expect(finalMd).toContain("隐藏底牌揭晓");
      expect(finalMd).toContain("五维能力评估");
    } finally {
      sqlite.close();
    }
  });

  it("records 回避困难 blind spot when force-skipping an incomplete stage", async () => {
    const { db, sqlite } = createTestDb();
    const llm = createMockLlm();
    try {
      const created = await createTrainingSession({ db, llm });
      await expect(
        advanceTrainingStage({ db, llm, sessionId: created.id, forceSkip: false })
      ).rejects.toThrow("尚未达标");

      const skipped = await advanceTrainingStage({
        db,
        llm,
        sessionId: created.id,
        forceSkip: true,
        skipReason: "先往后看",
      });
      expect(skipped.stage).toBe(3);
      expect(skipped.skippedStages).toContain(2);
      expect(skipped.blindSpots.some((b) => b.tag === "回避困难")).toBe(true);
    } finally {
      sqlite.close();
    }
  });
});
