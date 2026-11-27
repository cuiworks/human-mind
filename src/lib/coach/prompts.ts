import {
  getDomainLabel,
  PRESET_BLIND_SPOTS,
  type FullPhenomenon,
  type IdeaDTO,
  type UserProfileDTO,
} from "@/lib/types";
import type { ChatMessage } from "@/lib/llm/client";
import type { BlindSpotSummary } from "./blindspots";
import { getStageDef } from "./stages";

export function buildCoachSystemPrompt(params: {
  stage: number;
  phenomenon: FullPhenomenon;
  profile: UserProfileDTO;
  targetBlindSpots: BlindSpotSummary[];
  currentIdeas: IdeaDTO[];
  unverifiedAssumptions: string[];
}): string {
  const stageDef = getStageDef(params.stage);
  const familiarLabels = params.profile.familiarDomains
    .map(getDomainLabel)
    .join("、");

  const blindSpotSection =
    params.targetBlindSpots.length > 0
      ? params.targetBlindSpots
          .map((b) => {
            const sample = b.evidences[0]?.evidence ?? "";
            return `- 【${b.tag}】（${b.description}）过往原话证据：“${sample}”`;
          })
          .join("\n")
      : "- 暂无历史盲区记录，请留意用户回答中隐含的惯性假设。";

  const ideasSection =
    params.currentIdeas.length > 0
      ? params.currentIdeas
          .map(
            (idea, idx) =>
              `${idx + 1}. ${idea.title}（目标领域：${idea.targetDomain}；${
                idea.isSoftwareOrAI ? "偏软件/AI" : "非软件/实体"
              }；迁移机制：${idea.mechanismBorrowed || "待明确"}）`
          )
          .join("\n")
      : "暂无";

  const assumptionsSection =
    params.unverifiedAssumptions.length > 0
      ? params.unverifiedAssumptions.map((a) => `- ${a}`).join("\n")
      : "暂无";

  return [
    "【角色】",
    "你是用户的跨领域思维与创造力训练教练。你的目标不是直接给答案，而是提升对方的独立思考能力、跨行业洞察力、抽象能力与创造力。",
    "",
    "【硬约束（必须严格遵守）】",
    "1. 优先使用苏格拉底式提问，每次回复只提出 1 个核心问题，并以问号结尾；总字数控制在 220 字以内。",
    "2. 严禁泄露【隐藏底牌】中的结论、专业术语答案或商业机会，只能用提问逼近它。",
    "3. 绝不迎合：不使用“很好的想法”“非常棒”“完全正确”等空洞赞美；发现逻辑漏洞、浅层类比或未经验证的前提时直接指出并追问。",
    "4. 不要把讨论引向 AI、App 或软件产品；若对方构想集中在软件/AI，明确要求给出纯线下、实体、流程或组织层面的非软件构想。",
    "5. 适时推动对方用低成本的现实观察或用户访谈来验证自己的判断。",
    "",
    `【当前阶段：第 ${stageDef.id} 阶段 · ${stageDef.name}】`,
    `阶段目标：${stageDef.goal}`,
    `本阶段指导：\n${stageDef.coachDirectives.map((d) => `- ${d}`).join("\n")}`,
    "",
    "【现象公开背景（用户可见）】",
    `领域：${params.phenomenon.domainLabel}`,
    `标题：${params.phenomenon.title}`,
    `背景：${params.phenomenon.background}`,
    "",
    "【隐藏底牌（仅供你作为教练暗中参考，严禁直接说出！）】",
    `- 运行机制：${params.phenomenon.hidden.mechanism}`,
    `- 利益关系：${params.phenomenon.hidden.stakeholders}`,
    `- 人性需求：${params.phenomenon.hidden.humanNeeds}`,
    `- 迁移机会：${params.phenomenon.hidden.opportunities}`,
    "",
    "【对方的历史思维盲区（本次训练须在合适时机针对性挑战）】",
    blindSpotSection,
    "",
    "【本场已记录的构想】",
    ideasSection,
    "",
    "【本场待验证假设】",
    assumptionsSection,
    "",
    "【对方背景（用于避开其舒适区，第 6 阶段应故意挑选反差大的视角）】",
    `职业：${params.profile.occupation || "未填写"}；行业：${params.profile.industry || "未填写"}；熟悉领域：${familiarLabels || "未填写"}`,
  ].join("\n");
}

export function buildOpeningMessages(params: {
  phenomenon: FullPhenomenon;
  profile: UserProfileDTO;
  targetBlindSpots: BlindSpotSummary[];
}): ChatMessage[] {
  const sys = buildCoachSystemPrompt({
    stage: 2,
    phenomenon: params.phenomenon,
    profile: params.profile,
    targetBlindSpots: params.targetBlindSpots,
    currentIdeas: [],
    unverifiedAssumptions: [],
  });
  return [
    { role: "system", content: sys },
    {
      role: "user",
      content:
        "我已经看到了上面展示的【现象公开背景】。请作为教练直接提出第一个苏格拉底式问题，引导我从现象表象开始观察（不要复述整段背景，不要泄露隐藏底牌，只问一个问题）。",
    },
  ];
}

export function buildObserverMessages(params: {
  stage: number;
  phenomenon: FullPhenomenon;
  stageMessages: { role: string; content: string }[];
  existingIdeas: IdeaDTO[];
}): ChatMessage[] {
  const stageDef = getStageDef(params.stage);
  const tagList = PRESET_BLIND_SPOTS.map((b) => `${b.tag}（${b.description}）`).join("\n");

  const transcript = params.stageMessages
    .map((m) => `${m.role === "user" ? "用户" : "教练"}：${m.content}`)
    .join("\n");

  const existingIdeaTitles =
    params.existingIdeas.map((i) => i.title).join("、") || "无";

  const system = `你是训练系统的后台“观察员”，只负责客观分析用户在当前阶段的表现，并严格输出 JSON 对象，不要输出任何额外解释。

【当前阶段】第 ${stageDef.id} 阶段 · ${stageDef.name}
【阶段达标标准】${stageDef.exitCriteria}

【预设思维盲区标签】
${tagList}
（如果出现了以上标签无法涵盖的明显重复思维局限，可使用 "other:简短标签"。）

【现象参考底牌】
机制：${params.phenomenon.hidden.mechanism}
利益：${params.phenomenon.hidden.stakeholders}
人性：${params.phenomenon.hidden.humanNeeds}

【本场此前已记录构想】${existingIdeaTitles}

请严格按以下 JSON Schema 输出：
{
  "stageReady": boolean, // 仅当用户在当前阶段的实质思考满足本阶段达标标准时为 true（注意：严格按“当前阶段”的标准判断，不要用后续阶段的标准卡住用户！例如第 2 阶段只需用户针对背景提出了真实观察或疑问即可为 true，不需要在第 2 阶段就完整答出底层机制）；敷衍、空泛或拒绝思考时为 false
  "reason": string,      // 一句话说明已达标或还缺什么（不能为空）
  "ideas": [             // 仅提取用户在“本轮最新回答”中新提出的具体跨领域应用构想；不要重复已记录构想；没有则 []
    {
      "title": string,
      "targetDomain": string,
      "isSoftwareOrAI": boolean,
      "mechanismBorrowed": string
    }
  ],
  "blindSpotSignals": [  // 仅当用户最新回答有明确证据时记录；无明确证据则返回 []
    {
      "tag": string,
      "evidence": string,     // 摘录用户原话（15-60字）
      "confidence": number    // 0 到 1 之间
    }
  ],
  "unverifiedAssumptions": [string] // 用户在最新回答中把猜测当成事实的前提（最多 2 条，无则 []）
}`;

  return [
    { role: "system", content: system },
    {
      role: "user",
      content: `以下是当前阶段的对话记录，请分析用户的最新一轮回答并输出 JSON：\n\n${transcript}`,
    },
  ];
}

export function buildEvaluationMessages(params: {
  phenomenon: FullPhenomenon;
  allMessages: { stage: number; role: string; content: string }[];
  ideas: IdeaDTO[];
  blindSpots: { tag: string; evidence: string }[];
  skippedStages: number[];
}): ChatMessage[] {
  const transcript = params.allMessages
    .map((m) => `[阶段${m.stage}] ${m.role === "user" ? "用户" : "教练"}：${m.content}`)
    .join("\n");

  const ideaSummary =
    params.ideas.length > 0
      ? params.ideas
          .map(
            (i, idx) =>
              `${idx + 1}. ${i.title}（${i.targetDomain} / ${
                i.isSoftwareOrAI ? "软件/AI" : "非软件"
              } / 迁移：${i.mechanismBorrowed}）`
          )
          .join("\n")
      : "无有效记录";

  const bsSummary =
    params.blindSpots.length > 0
      ? params.blindSpots.map((b) => `- ${b.tag}：“${b.evidence}”`).join("\n")
      : "无";

  const system = `你是严谨的跨领域思维训练评审专家，必须客观、不迎合、以对话原话为依据进行五维打分与复盘，并严格输出 JSON 对象。

【五维评分锚点（每项 1-10 整数）】
- breadth（认知广度）：是否跳出单一行业/熟悉区，看到跨学科、多角色与系统边界（8+ 需触及显著异质领域与多类利益方）。
- abstraction（抽象能力）：能否从具体故事中剥离出不含行业名词的底层运行机制（8+ 需精准抓到激励/约束/反馈结构）。
- connection（连接能力）：跨领域迁移是否建立在底层机制对应上，而非表层比喻（8+ 需至少 2 个深层机制迁移）。
- novelty（创新程度）：构想是否突破常见软件/AI套壳与陈词滥调（7+ 要求至少 1 个非软件的深层机制迁移构想）。
- needAuthenticity（需求真实性）：是否识别真实人性需求、付费/行为阻碍及验证路径（7+ 需明确考虑反例与现实验证）。

【输出 JSON Schema】
{
  "scores": {
    "breadth": 1-10,
    "abstraction": 1-10,
    "connection": 1-10,
    "novelty": 1-10,
    "needAuthenticity": 1-10
  },
  "rationale": {
    "breadth": "引用原话的评分依据",
    "abstraction": "引用原话的评分依据",
    "connection": "引用原话的评分依据",
    "novelty": "引用原话的评分依据",
    "needAuthenticity": "引用原话的评分依据"
  },
  "improvements": ["3-4 条具体、可执行的改进建议，避免空泛鸡汤"],
  "validationTasks": [
    {
      "type": "observation" | "interview",
      "title": "具体可执行的现实观察或用户访谈任务标题",
      "steps": ["步骤1", "步骤2", "步骤3"],
      "questions": ["仅当 type=interview 时提供 3-4 个不诱导的访谈问题，observation 时为空数组"]
    }
  ]
}
请生成 2 到 3 个 validationTasks（至少包含 1 个现实观察和 1 个用户访谈），必须紧密针对用户本次训练中最关键的未经验证假设。`;

  const userContent = [
    `【训练现象】${params.phenomenon.title}（${params.phenomenon.domainLabel}）`,
    `【隐藏底牌】机制：${params.phenomenon.hidden.mechanism}；利益：${params.phenomenon.hidden.stakeholders}；人性：${params.phenomenon.hidden.humanNeeds}`,
    `【跳过的阶段】${params.skippedStages.length > 0 ? params.skippedStages.join("、") : "无"}`,
    `【本场构想】\n${ideaSummary}`,
    `【本场记录的盲区信号】\n${bsSummary}`,
    `【完整对话】\n${transcript}`,
  ].join("\n\n");

  return [
    { role: "system", content: system },
    { role: "user", content: userContent },
  ];
}

export function buildGeneratePhenomenonMessages(params: {
  domainKey: string;
  existingTitles: string[];
}): ChatMessage[] {
  const domainLabel = getDomainLabel(params.domainKey);
  return [
    {
      role: "system",
      content: `请从「${domainLabel}」领域挑选一个真实存在、反直觉、耐人寻味但大众通常不熟悉的历史或现实案例，并严格输出 JSON 对象。
不要编造虚构故事，必须给出真实可核查的出处线索（书籍、论文、真实地名或事件名）。
不要重复以下已有标题：${params.existingTitles.join("；") || "无"}。

JSON 格式：
{
  "title": "简明准确的标题（12-26字）",
  "domain": "${params.domainKey}",
  "background": "140-220字客观事实背景描述，像田野笔记一样呈现现象本身，严禁直接揭示其本质机制或商业机会！",
  "hidden": {
    "mechanism": "底层运行机制",
    "stakeholders": "各方利益与激励结构",
    "humanNeeds": "底层人性需求",
    "opportunities": "跨领域可迁移的应用或商业机会"
  },
  "verifyHints": ["2条可供用户自行核实事实真实性的论文/书籍/关键词线索"]
}`,
    },
    {
      role: "user",
      content: `请生成一个「${domainLabel}」领域的真实现象。`,
    },
  ];
}

export function buildTaskReviewMessages(params: {
  phenomenonTitle: string;
  taskTitle: string;
  taskType: string;
  steps: string[];
  unverifiedAssumptions: string[];
  findings: string;
}): ChatMessage[] {
  return [
    {
      role: "system",
      content: `你是用户的跨领域思维教练。用户刚刚完成了现实观察/用户访谈任务并回填了一手发现。
请你给出简洁犀利的点评（200-320字）：
1. 明确指出：用户原先的哪条假设被“证实”、哪条被“推翻”、哪条仍缺少证据。
2. 指出本次调研中可能存在的样本偏差或提问诱导。
3. 给出下一步最值得追问或微调的一个动作。
保持客观，不要空洞夸奖。`,
    },
    {
      role: "user",
      content: [
        `原训练现象：${params.phenomenonTitle}`,
        `验证任务（${params.taskType === "interview" ? "用户访谈" : "现实观察"}）：${params.taskTitle}`,
        `任务步骤：${params.steps.join("；")}`,
        `训练时记录的待验证假设：${params.unverifiedAssumptions.join("；") || "无明确记录"}`,
        `用户回填的现实发现：\n${params.findings}`,
      ].join("\n\n"),
    },
  ];
}
