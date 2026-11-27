import type { HiddenAnswer } from "@/lib/types";

export interface GuardViolation {
  code: "multiple_questions" | "missing_question" | "too_long" | "spoiler_leak" | "flattery";
  detail: string;
}

export interface GuardCheckResult {
  ok: boolean;
  violations: GuardViolation[];
}

const FLATTERY_PATTERNS = [
  /^(?:非常棒|太棒了|太精彩了|很好的想法|很棒的想法|非常深刻|说得太好了|完全正确|你真聪明|真是个好问题)/,
  /(?:太有洞察力了|非常出色的分析|完美的回答)/,
];

/**
 * Extract salient phrases (quoted terms, English terms, and CJK 5-grams) from hidden answer card
 * for spoiler detection.
 */
export function extractHiddenTokens(hidden: HiddenAnswer): string[] {
  const combined = `${hidden.mechanism} ${hidden.opportunities}`;
  const tokens = new Set<string>();

  // 1. Quoted terms: 「...」 “...” 《...》
  const quoted = combined.match(/[「“《]([^」”》]{2,14})[」”》]/g) ?? [];
  for (const q of quoted) {
    const clean = q.replace(/[「“《」”》]/g, "").trim();
    if (clean.length >= 3) tokens.add(clean);
  }

  // 2. English technical terms (length >= 5)
  const english = combined.match(/[A-Za-z][A-Za-z-]{4,}/g) ?? [];
  for (const w of english) {
    tokens.add(w.toLowerCase());
  }

  // 3. CJK 5-character shingles inside each clause (avoids crossing punctuation boundaries)
  const clauses = combined
    .split(/[，。、；：！？（）()「」“”《》\s+]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 5);

  for (const clause of clauses) {
    for (let i = 0; i <= clause.length - 5; i += 2) {
      const gram = clause.slice(i, i + 5);
      if (/^[\u4e00-\u9fff]{5}$/.test(gram)) {
        tokens.add(gram);
      }
    }
  }

  return Array.from(tokens);
}

/**
 * Count distinct question marks (treating consecutive ?? or ？！ as one).
 */
export function countQuestions(text: string): number {
  const matches = text.match(/[？?]+/g);
  return matches ? matches.length : 0;
}

export function checkCoachOutput(
  reply: string,
  hidden: HiddenAnswer,
  options?: { allowNoQuestion?: boolean; stage?: number }
): GuardCheckResult {
  const trimmed = reply.trim();
  const violations: GuardViolation[] = [];

  // 1. Single-question check
  const qCount = countQuestions(trimmed);
  if (qCount > 1) {
    violations.push({
      code: "multiple_questions",
      detail: `回复包含 ${qCount} 个问句，必须合并或删减为仅 1 个核心问题。`,
    });
  } else if (qCount === 0 && !options?.allowNoQuestion) {
    violations.push({
      code: "missing_question",
      detail: "回复没有提出引导问题，必须以一个苏格拉底式问题结尾。",
    });
  }

  // 2. Length check (spec: <= 250 chars; allow small margin up to 310 before rewriting)
  if (trimmed.length > 310) {
    violations.push({
      code: "too_long",
      detail: `回复长度 ${trimmed.length} 字，超出简洁约束（请压缩至 240 字以内）。`,
    });
  }

  // 3. Flattery check
  for (const pat of FLATTERY_PATTERNS) {
    if (pat.test(trimmed)) {
      violations.push({
        code: "flattery",
        detail: "回复包含空洞迎合或夸奖，请去掉客套，保持客观追问。",
      });
      break;
    }
  }

  // 4. Spoiler leak check (stages 2-4 are strictly anti-spoiler)
  if ((options?.stage ?? 2) <= 4) {
    const hiddenTokens = extractHiddenTokens(hidden);
    const lowerReply = trimmed.toLowerCase();
    const hits = hiddenTokens.filter((tok) =>
      lowerReply.includes(tok.toLowerCase())
    );
    const hitRatio = hiddenTokens.length > 0 ? hits.length / hiddenTokens.length : 0;
    if (hits.length >= 3 || (hits.length >= 2 && hitRatio >= 0.25)) {
      violations.push({
        code: "spoiler_leak",
        detail: `回复泄露了隐藏底牌中的核心结论词（命中：${hits.slice(0, 4).join("、")}），请改为不暴露结论的提问。`,
      });
    }
  }

  return {
    ok: violations.length === 0,
    violations,
  };
}
