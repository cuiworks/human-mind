import type { QuizSessionDetailDTO } from "@/lib/types";

export function exportQuizSessionToMarkdown(
  session: QuizSessionDetailDTO
): string {
  const lines: string[] = [];
  const dt = new Date(session.startedAt);
  const dateStr = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(dt.getDate()).padStart(2, "0")}`;

  lines.push(`# 思层 · 跨学科通识探索笔记（${dateStr}）`);
  lines.push("");
  lines.push(
    `- **进度**：已答 ${session.answeredCount} / ${session.totalQuestions} 题`
  );
  lines.push(
    `- **答对**：${session.correctCount} 题${
      session.accuracy !== null ? `（正确率 ${session.accuracy}%）` : ""
    }`
  );
  lines.push(
    `- **涉及学科**：${Array.from(
      new Set(session.items.map((i) => i.disciplineLabel))
    ).join(" / ")}`
  );
  lines.push("");

  for (const item of session.items) {
    lines.push(`---`);
    lines.push("");
    lines.push(
      `## 第 ${item.orderIndex + 1} 题 · [${item.disciplineLabel}] ${item.concept}`
    );
    lines.push("");
    lines.push(`> ${item.scenario}`);
    lines.push("");
    lines.push(`**问题**：${item.question}`);
    lines.push("");
    for (const opt of item.options) {
      const marks: string[] = [];
      if (item.selectedOption === opt.key) marks.push("你的选择");
      if (item.correctOption === opt.key) marks.push("正确答案");
      const suffix = marks.length > 0 ? ` ← **${marks.join(" · ")}**` : "";
      lines.push(`- **${opt.key}.** ${opt.text}${suffix}`);
    }
    lines.push("");

    if (item.selectedOption !== null && item.explanation) {
      lines.push(
        `**作答结果**：${item.isCorrect ? "✅ 回答正确" : `❌ 选了 ${item.selectedOption}，正确答案为 ${item.correctOption}`}`
      );
      lines.push("");
      lines.push(`### 核心洞见`);
      lines.push(item.explanation.coreInsight);
      lines.push("");
      lines.push(`### 原理解析`);
      lines.push(item.explanation.whyCorrect);
      lines.push("");
      lines.push(`### 常见误区`);
      lines.push(item.explanation.misconceptions);
      lines.push("");
      lines.push(`### 跨学科关联`);
      lines.push(item.explanation.crossDisciplineLink);
      lines.push("");
      if (item.explanation.furtherReading.length > 0) {
        lines.push(`### 延伸阅读线索`);
        for (const r of item.explanation.furtherReading) {
          lines.push(`- ${r}`);
        }
        lines.push("");
      }
    } else {
      lines.push("*（尚未作答，解析与答案已隐藏以防剧透）*");
      lines.push("");
    }
  }

  return lines.join("\n");
}
