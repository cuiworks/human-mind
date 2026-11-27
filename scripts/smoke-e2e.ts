/**
 * End-to-end smoke test in Mock LLM mode.
 * Exercises a complete 8-stage training session, evaluation, validation task review,
 * blind-spot profile persistence, and Markdown export.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { closeDb, getDb } from "../src/db/client";
import { getLLMConfig } from "../src/lib/settings";
import { createLLMClient } from "../src/lib/llm/client";
import {
  advanceTrainingStage,
  createTrainingSession,
  getHistoricalBlindSpotsForPrompt,
  getSessionDetail,
  processTurnStream,
} from "../src/lib/coach/engine";
import { exportSessionToMarkdown } from "../src/lib/coach/export";

async function main() {
  process.env.MOCK_LLM = "1";
  const tmpDb = path.resolve("./data/smoke-test.db");
  if (fs.existsSync(tmpDb)) fs.unlinkSync(tmpDb);
  process.env.DATABASE_PATH = tmpDb;

  const db = getDb(tmpDb);
  const llm = createLLMClient(getLLMConfig(db));

  console.log("1. Creating training session...");
  const s = await createTrainingSession({ db, llm });
  assert.equal(s.stage, 2);
  assert.equal("hidden" in s.phenomenon, false, "Hidden answer must not leak before completion");

  const runTurn = async (text: string) => {
    let chunks = 0;
    for await (const ev of processTurnStream({
      db,
      llm,
      sessionId: s.id,
      userContent: text,
    })) {
      if (ev.type === "delta") chunks++;
    }
    assert.ok(chunks > 0, "Expected streaming coach chunks");
  };

  console.log("2. Walking through stages 2 -> 7...");
  await runTurn("这个现象最反常的地方在于，大家愿意接受更严格的前置约束。");
  await advanceTrainingStage({ db, llm, sessionId: s.id });

  await runTurn("运行机制是通过公开与顺序约束把监督成本分散到参与者内部。");
  await runTurn("各方利益对齐，底层人性是对声誉损失的敏感以及对公平秩序的渴望。");
  await advanceTrainingStage({ db, llm, sessionId: s.id });

  await runTurn(
    "1. 社区老年互助工具借用柜；2. 线下手工作坊半成品共创包；3. 县城农机共享预约排班牌；4. 辅助 AI 调度软件。"
  );
  const s4 = getSessionDetail(db, s.id)!;
  assert.ok(s4.ideas.length >= 3, `Expected >= 3 ideas, got ${s4.ideas.length}`);
  assert.ok(s4.stageGate.canAdvance, "Stage 4 gate should pass");
  await advanceTrainingStage({ db, llm, sessionId: s.id });

  await runTurn("我假设大家肯定都会爱惜工具，这其实未经验证。");
  await runTurn("我可以先在社区物业借伞架旁观察一周，记录真实归还率。");
  await advanceTrainingStage({ db, llm, sessionId: s.id });

  await runTurn("五十岁以上的维修师傅可能会反感繁琐登记，觉得不信任自己。");
  await runTurn("租房刚毕业的年轻人则最担心押金纠纷，宁愿买廉价一次性工具。");
  await advanceTrainingStage({ db, llm, sessionId: s.id });

  await runTurn("二阶影响是有人借走好工具后用旧零件调包，导致优质资源劣币驱逐良币。");
  await runTurn("三阶影响是长期来看社区信任如果建立起来，可能衍生出技能交换而不是只借物品。");

  console.log("3. Advancing to stage 8 (evaluation + hidden reveal + tasks)...");
  const finalSession = await advanceTrainingStage({ db, llm, sessionId: s.id });
  assert.equal(finalSession.status, "completed");
  assert.equal("hidden" in finalSession.phenomenon, true, "Hidden answer must be revealed at stage 8");
  assert.ok(finalSession.evaluation, "Evaluation must exist");
  assert.ok(finalSession.tasks.length >= 2, "Validation tasks must be generated");

  console.log("4. Verifying blind-spot carryover into next session prompt...");
  const carried = getHistoricalBlindSpotsForPrompt(db);
  assert.ok(carried.length > 0, "Expected recorded blind spots to carry into next session");

  console.log("5. Verifying Markdown export...");
  const md = exportSessionToMarkdown(finalSession);
  assert.ok(md.includes("隐藏底牌揭晓"));
  assert.ok(md.includes("五维能力评估"));

  closeDb();
  if (fs.existsSync(tmpDb)) fs.unlinkSync(tmpDb);
  console.log("✅ E2E smoke test passed!");
}

main().catch((err) => {
  console.error("❌ Smoke test failed:", err);
  closeDb();
  process.exit(1);
});
