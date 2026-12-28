import { z } from "zod";
import { nanoid } from "nanoid";
import type { AppDatabase } from "@/db/client";
import { quizQuestions } from "@/db/schema";
import type { LLMClient } from "@/lib/llm/client";
import {
  DIFFICULTIES,
  DISCIPLINES,
  OPTION_KEYS,
  getDisciplineLabel,
  type DifficultyPreference,
  type DisciplineKey,
} from "@/lib/types";

const VALID_DISCIPLINE_KEYS = new Set<string>(DISCIPLINES.map((d) => d.key));
const VALID_DIFFICULTIES = new Set<string>(DIFFICULTIES.map((d) => d.key));

const GeneratedOptionSchema = z.object({
  key: z.enum(OPTION_KEYS),
  text: z.string().min(2),
});

const GeneratedQuestionSchema = z.object({
  discipline: z.string(),
  concept: z.string().min(2),
  difficulty: z.string().default("intermediate"),
  scenario: z.string().min(12),
  question: z.string().min(6),
  options: z.array(GeneratedOptionSchema).length(4),
  correctOption: z.enum(OPTION_KEYS),
  explanation: z.object({
    coreInsight: z.string().min(4),
    whyCorrect: z.string().min(10),
    misconceptions: z.string().min(6),
    crossDisciplineLink: z.string().min(6),
    furtherReading: z.array(z.string().min(2)).min(1).max(4),
  }),
});

export const GeneratedQuestionsResponseSchema = z.object({
  questions: z.array(GeneratedQuestionSchema).min(1),
});

export type GeneratedQuestionInput = z.infer<typeof GeneratedQuestionSchema>;

export function normalizeGeneratedQuestion(
  q: GeneratedQuestionInput,
  fallbackDiscipline: DisciplineKey
) {
  const discipline = VALID_DISCIPLINE_KEYS.has(q.discipline)
    ? q.discipline
    : fallbackDiscipline;
  const difficulty = VALID_DIFFICULTIES.has(q.difficulty)
    ? q.difficulty
    : "intermediate";

  // Ensure options strictly have A, B, C, D in canonical order
  const keyMap = new Map(q.options.map((o) => [o.key, o.text.trim()]));
  if (keyMap.size !== 4) {
    throw new Error("生成的选项缺少完整的 A/B/C/D 四个选项");
  }
  const normalizedOptions = OPTION_KEYS.map((key) => ({
    key,
    text: keyMap.get(key)!,
  }));

  return {
    discipline,
    concept: q.concept.trim(),
    difficulty,
    scenario: q.scenario.trim(),
    question: q.question.trim(),
    options: normalizedOptions,
    correctOption: q.correctOption,
    explanation: {
      coreInsight: q.explanation.coreInsight.trim(),
      whyCorrect: q.explanation.whyCorrect.trim(),
      misconceptions: q.explanation.misconceptions.trim(),
      crossDisciplineLink: q.explanation.crossDisciplineLink.trim(),
      furtherReading: q.explanation.furtherReading.map((r) => r.trim()),
    },
  };
}

export async function generateAcademicQuestions(params: {
  db: AppDatabase;
  llm: LLMClient;
  disciplines: DisciplineKey[];
  count: number;
  difficulty: DifficultyPreference;
  excludeConcepts?: string[];
}): Promise<string[]> {
  const { db, llm, disciplines, count, difficulty, excludeConcepts = [] } =
    params;
  if (count <= 0) return [];

  const targetDisciplines: DisciplineKey[] =
    disciplines.length > 0
      ? disciplines
      : (DISCIPLINES.map((d) => d.key) as DisciplineKey[]);

  const disciplineDesc = targetDisciplines
    .map((k) => `${k}（${getDisciplineLabel(k)}）`)
    .join("、");

  const difficultyInstruction =
    difficulty === "mixed"
      ? "难度可涵盖 intro（入门通识）、intermediate（进阶机制）、deep（深度跨界）"
      : `难度统一为 ${difficulty}`;

  const excludeBlock =
    excludeConcepts.length > 0
      ? `\n已出现过的概念（请务必避开，不要重复出题）：\n${excludeConcepts
          .slice(0, 40)
          .map((c) => `- ${c}`)
          .join("\n")}`
      : "";

  const systemPrompt = `你是一位博学严谨的跨学科通识教育教授，擅长用真实反直觉现象、经典学术实验与思想实验设计高质量单项选择题，帮助成年人开阔眼界、掌握各学科最核心的底层概念与理论框架。

出题铁律：
1. 拒绝死记硬背的年份/人名填空题，每道题必须围绕一个极具解释力的学科核心概念、定理、原理或经典范式。
2. scenario（情境引入）用 2-4 句精炼生动的中文呈现一个真实案例、悖论或思想实验。
3. options 必须恰好 4 个（A/B/C/D），四个选项长度相近、都有表面合理性；干扰项应代表常见直觉误区或概念混淆，不能一眼看出是凑数的；正确选项字母请随机均匀分布在 A/B/C/D，不要总是选 B。
4. explanation 必须严谨且有启发力：
   - coreInsight：一句话提炼最震撼的底层洞见
   - whyCorrect：清晰讲透正确选项背后的学科机制
   - misconceptions：点破常见误解或干扰项为何错
   - crossDisciplineLink：指出该原理在另一个完全不同学科中的呼应或迁移（帮读者真正打通眼界）
   - furtherReading：给出 2 条真实存在的经典著作、论文或代表学者名称（严禁编造虚假书名）
5. 严格只输出一个合法 JSON 对象，格式为 {"questions": [...]}，不要包含任何多余说明。`;

  const userPrompt = `请生成 ${count} 道高质量学术通识选择题。
目标学科（discipline 字段必须从以下 key 中精确选择）：${disciplineDesc}
${difficultyInstruction}
${excludeBlock}

JSON Schema 示例：
{
  "questions": [
    {
      "discipline": "${targetDisciplines[0]}",
      "concept": "概念中文名（English Name）",
      "difficulty": "intro | intermediate | deep",
      "scenario": "情境引入文本...",
      "question": "清晰的题干问题？",
      "options": [
        { "key": "A", "text": "选项 A 内容" },
        { "key": "B", "text": "选项 B 内容" },
        { "key": "C", "text": "选项 C 内容" },
        { "key": "D", "text": "选项 D 内容" }
      ],
      "correctOption": "C",
      "explanation": {
        "coreInsight": "一句话核心洞见",
        "whyCorrect": "原理解析",
        "misconceptions": "常见直觉误区拆解",
        "crossDisciplineLink": "跨学科关联与迁移",
        "furtherReading": ["作者《书名或论文名》", "作者《延伸读物》"]
      }
    }
  ]
}`;

  const parsed = await llm.chatJSON(
    [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    GeneratedQuestionsResponseSchema,
    { temperature: 0.7, purpose: "generate-quiz-questions" }
  );

  const now = Date.now();
  const insertedIds: string[] = [];

  for (let i = 0; i < Math.min(count, parsed.questions.length); i++) {
    const rawQ = parsed.questions[i];
    const fallbackDisc = targetDisciplines[i % targetDisciplines.length];
    const norm = normalizeGeneratedQuestion(rawQ, fallbackDisc);
    const id = `gen-${nanoid(10)}`;

    db.insert(quizQuestions)
      .values({
        id,
        discipline: norm.discipline,
        concept: norm.concept,
        difficulty: norm.difficulty,
        scenario: norm.scenario,
        question: norm.question,
        optionsJson: JSON.stringify(norm.options),
        correctOption: norm.correctOption,
        explanationJson: JSON.stringify(norm.explanation),
        source: "generated",
        createdAt: now + i,
      })
      .run();

    insertedIds.push(id);
  }

  return insertedIds;
}
