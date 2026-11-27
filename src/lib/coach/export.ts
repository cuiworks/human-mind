import type { SessionDetailDTO } from "./engine";
import { getStageDef } from "./stages";
import type { FullPhenomenon } from "@/lib/types";

function formatDate(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes()
  ).padStart(2, "0")}`;
}

export function exportSessionToMarkdown(session: SessionDetailDTO): string {
  const lines: string[] = [];

  lines.push(`# 跨界思维训练复盘：${session.phenomenon.title}`);
  lines.push("");
  lines.push(`- **领域**：${session.phenomenon.domainLabel}`);
  lines.push(`- **状态**：${session.status === "completed" ? "已完成" : `进行中（第 ${session.stage} 阶段）`}`);
  lines.push(`- **开始时间**：${formatDate(session.startedAt)}`);
  if (session.completedAt) {
    lines.push(`- **完成时间**：${formatDate(session.completedAt)}`);
  }
  lines.push("");

  lines.push("## 一、现象公开背景");
  lines.push("");
  lines.push(session.phenomenon.background);
  lines.push("");
  if (session.phenomenon.verifyHints.length > 0) {
    lines.push("**可核实出处线索**：");
    for (const h of session.phenomenon.verifyHints) {
      lines.push(`- ${h}`);
    }
    lines.push("");
  }

  // Only include hidden answer card if session is completed
  if (session.status === "completed" && "hidden" in session.phenomenon) {
    const full = session.phenomenon as FullPhenomenon;
    lines.push("## 二、隐藏底牌揭晓");
    lines.push("");
    lines.push(`- **运行机制**：${full.hidden.mechanism}`);
    lines.push(`- **利益关系**：${full.hidden.stakeholders}`);
    lines.push(`- **人性需求**：${full.hidden.humanNeeds}`);
    lines.push(`- **迁移机会**：${full.hidden.opportunities}`);
    lines.push("");
  }

  lines.push("## 三、跨领域应用构想");
  lines.push("");
  if (session.ideas.length === 0) {
    lines.push("暂无记录。");
  } else {
    session.ideas.forEach((idea, i) => {
      lines.push(
        `${i + 1}. **${idea.title}**（目标领域：${idea.targetDomain}｜${
          idea.isSoftwareOrAI ? "偏软件/AI" : "非软件/实体"
        }）`
      );
      if (idea.mechanismBorrowed) {
        lines.push(`   - 迁移机制：${idea.mechanismBorrowed}`);
      }
    });
  }
  lines.push("");

  if (session.evaluation) {
    const e = session.evaluation;
    lines.push("## 四、五维能力评估");
    lines.push("");
    lines.push("| 维度 | 得分（/10） | 依据 |");
    lines.push("| --- | --- | --- |");
    lines.push(`| 认知广度 | ${e.scores.breadth} | ${e.rationale.breadth} |`);
    lines.push(`| 抽象能力 | ${e.scores.abstraction} | ${e.rationale.abstraction} |`);
    lines.push(`| 连接能力 | ${e.scores.connection} | ${e.rationale.connection} |`);
    lines.push(`| 创新程度 | ${e.scores.novelty} | ${e.rationale.novelty} |`);
    lines.push(`| 需求真实性 | ${e.scores.needAuthenticity} | ${e.rationale.needAuthenticity} |`);
    lines.push("");
    lines.push("### 具体改进建议");
    lines.push("");
    for (const imp of e.improvements) {
      lines.push(`- ${imp}`);
    }
    lines.push("");
  }

  lines.push("## 五、本场触发的思维盲区");
  lines.push("");
  if (session.blindSpots.length === 0) {
    lines.push("本场未记录明显思维盲区信号。");
  } else {
    for (const bs of session.blindSpots) {
      const verdict =
        bs.userVerdict === "agree"
          ? "（已同意）"
          : bs.userVerdict === "disagree"
            ? "（已标记不同意）"
            : "";
      lines.push(`- **${bs.tag}**${verdict}：“${bs.evidence}”`);
    }
  }
  lines.push("");

  if (session.tasks.length > 0) {
    lines.push("## 六、现实验证任务");
    lines.push("");
    for (const t of session.tasks) {
      const label = t.type === "interview" ? "用户访谈" : "现实观察";
      lines.push(`### [${t.status === "completed" ? "已完成" : "待完成"}] ${t.title}（${label}）`);
      lines.push("");
      for (const s of t.steps) {
        lines.push(`- ${s}`);
      }
      if (t.questions.length > 0) {
        lines.push("");
        lines.push("**建议访谈提纲**：");
        for (const q of t.questions) {
          lines.push(`- ${q}`);
        }
      }
      if (t.findings) {
        lines.push("");
        lines.push(`**我的现实发现**：\n\n${t.findings}`);
      }
      if (t.coachReview) {
        lines.push("");
        lines.push(`**教练点评**：\n\n${t.coachReview}`);
      }
      lines.push("");
    }
  }

  lines.push("## 七、完整对话记录");
  lines.push("");
  let lastStage = -1;
  for (const m of session.messages) {
    if (m.stage !== lastStage) {
      const def = getStageDef(m.stage);
      lines.push(`### 第 ${def.id} 阶段 · ${def.name}`);
      lines.push("");
      lastStage = m.stage;
    }
    const speaker = m.role === "user" ? "**我**" : "**教练**";
    lines.push(`${speaker}：${m.content}`);
    lines.push("");
  }

  return lines.join("\n");
}
