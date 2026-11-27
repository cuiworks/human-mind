import type { IdeaDTO, StageId } from "@/lib/types";

export interface StageDef {
  id: StageId;
  shortName: string;
  name: string;
  subtitle: string;
  goal: string;
  coachDirectives: string[];
  exitCriteria: string;
  minUserTurns: number;
  allowManualAdvance: boolean;
}

export const STAGES: readonly StageDef[] = [
  {
    id: 1,
    shortName: "抽取",
    name: "抽取现象",
    subtitle: "跳出熟悉领域",
    goal: "从你不熟悉的领域中抽取一个真实现象作为训练素材。",
    coachDirectives: ["选定一个跨领域真实现象。"],
    exitCriteria: "已确定本次训练的真实现象。",
    minUserTurns: 0,
    allowManualAdvance: false,
  },
  {
    id: 2,
    shortName: "背景",
    name: "背景介绍",
    subtitle: "悬置判断，先观察事实",
    goal: "理解现象的公开事实背景，提出你的第一直觉观察或疑问，暂不急于下结论。",
    coachDirectives: [
      "只围绕公开背景提问，绝对不要泄露隐藏底牌里的机制或机会。",
      "引导对方注意背景中反直觉、反常规的细节。",
    ],
    exitCriteria: "用户已开始针对背景细节发问或表达初步观察，而非简单回复“知道了”。",
    minUserTurns: 1,
    allowManualAdvance: true,
  },
  {
    id: 3,
    shortName: "机制",
    name: "机制分析",
    subtitle: "剥离表象：机制·利益·人性",
    goal: "拆解现象背后的运行机制、各方利益激励关系以及底层人性需求。",
    coachDirectives: [
      "逐层追问运行机制、利益相关方激励（谁获益、谁付费、谁受损）、底层人性需求三个层面。",
      "若对方只停留在表面描述，要求他用不含原行业名词的话抽象出运作规则。",
      "仍然严禁直接说出隐藏底牌的答案。",
    ],
    exitCriteria: "用户已实质性覆盖运行机制、利益关系、人性需求三个层面（至少都有具体阐述）。",
    minUserTurns: 2,
    allowManualAdvance: true,
  },
  {
    id: 4,
    shortName: "构想",
    name: "跨领域构想",
    subtitle: "迁移机制，提出至少 3 个构想",
    goal: "将抽象出的底层机制迁移到其他行业，独立提出至少 3 个跨领域应用构想，且不能全部是 AI 或软件产品。",
    coachDirectives: [
      "要求用户独立提出至少 3 个跨领域应用构想，说明迁移了什么底层机制。",
      "如果用户的构想全部或主要偏向 AI、App、软件或平台，明确叫停并要求给出纯线下、实体、流程或组织层面的非软件构想。",
      "不要替用户想点子，只在构想流于表面类比时追问底层机制对应关系。",
    ],
    exitCriteria: "用户独立提出了至少 3 个不同场景的跨领域应用构想，且至少包含非 AI/非软件构想。",
    minUserTurns: 1,
    allowManualAdvance: true,
  },
  {
    id: 5,
    shortName: "挑战",
    name: "挑战前提",
    subtitle: "戳破盲区与未经验证的假设",
    goal: "直面构想中隐含的脆弱前提、思维盲区与惯性假设，并思考如何用现实观察证伪。",
    coachDirectives: [
      "直接挑出用户构想中最脆弱、最想当然的一条前提进行质疑，不要客套迎合。",
      "结合用户的历史思维盲区记录，针对性地刺探其惯性思维。",
      "鼓励用户提出低成本的现实观察或用户访谈方法来检验该前提。",
    ],
    exitCriteria: "用户至少正面回应并修正或辩护了 2 个被质疑的核心假设，而不是回避问题。",
    minUserTurns: 2,
    allowManualAdvance: true,
  },
  {
    id: 6,
    shortName: "视角",
    name: "多视角审视",
    subtitle: "换位：不同职业、年龄、收入与角色",
    goal: "跳出自身生活经验，从至少 3 种与你差异明显的社会角色视角重新审视并挑战你的构想。",
    coachDirectives: [
      "指定与用户自身背景反差较大的具体人群（不同职业、年龄层、收入水平、地域或利益对立角色）。",
      "每次只切入一个具体角色追问：这个人为什么会拒绝、抵制或根本不关心你的方案？",
    ],
    exitCriteria: "用户已从至少 3 种不同社会角色视角重新审视了自己的构想，并指出了具体阻力或调整。",
    minUserTurns: 2,
    allowManualAdvance: true,
  },
  {
    id: 7,
    shortName: "推演",
    name: "影响推演",
    subtitle: "二阶与三阶连锁反应",
    goal: "推演方案落地之后引发的二阶（模仿、套利、激励扭曲）与三阶（生态演化、意外后果）长期影响。",
    coachDirectives: [
      "追问二阶影响：如果方案有效，谁会模仿？谁会钻空子？原有利益受损方会如何反制？",
      "追问三阶影响：一到三年后，行业结构、人际规范或用户行为会发生什么意料之外的长期变化？",
    ],
    exitCriteria: "用户已完成至少一层二阶影响和一层三阶连锁影响的具体推演。",
    minUserTurns: 2,
    allowManualAdvance: true,
  },
  {
    id: 8,
    shortName: "评估",
    name: "评估反馈",
    subtitle: "五维复盘、底牌揭晓与现实验证",
    goal: "完成五维能力评估、获取具体改进建议与现实观察/访谈任务，并揭晓现象隐藏底牌。",
    coachDirectives: [
      "客观总结本次训练表现，不迎合、不空洞夸奖，给出可落地的验证行动。",
    ],
    exitCriteria: "训练已完成并生成五维评估报告。",
    minUserTurns: 0,
    allowManualAdvance: false,
  },
];

export function getStageDef(stage: number): StageDef {
  const found = STAGES.find((s) => s.id === stage);
  return found ?? STAGES[1];
}

export interface StageGateInput {
  stage: number;
  userTurnsInStage: number;
  observerReady: boolean;
  observerReason: string;
  ideas: Pick<IdeaDTO, "title" | "isSoftwareOrAI">[];
}

export interface StageGateResult {
  canAdvance: boolean;
  reason: string;
  missingRequirements: string[];
}

export function evaluateStageGate(input: StageGateInput): StageGateResult {
  const def = getStageDef(input.stage);
  const missing: string[] = [];

  if (input.stage >= 8) {
    return {
      canAdvance: false,
      reason: "训练已进入最终评估阶段。",
      missingRequirements: [],
    };
  }

  if (input.userTurnsInStage < def.minUserTurns) {
    missing.push(
      `本阶段至少需要完成 ${def.minUserTurns} 轮有效思考（当前 ${input.userTurnsInStage} 轮）。`
    );
  }

  if (input.stage === 4) {
    if (input.ideas.length < 3) {
      missing.push(
        `至少需要独立提出 3 个跨领域构想（目前已记录 ${input.ideas.length} 个）。`
      );
    }
    const nonSoftwareCount = input.ideas.filter((i) => !i.isSoftwareOrAI).length;
    if (input.ideas.length > 0 && nonSoftwareCount === 0) {
      missing.push("当前构想全部偏向 AI 或软件产品，至少需要提出 1 个非软件/实体场景构想。");
    }
  }

  if (!input.observerReady) {
    missing.push(input.observerReason || `尚未达到「${def.name}」的推进标准：${def.exitCriteria}`);
  }

  if (missing.length > 0) {
    return {
      canAdvance: false,
      reason: missing[0],
      missingRequirements: missing,
    };
  }

  return {
    canAdvance: true,
    reason: input.observerReason || `已完成「${def.name}」，可以进入下一阶段。`,
    missingRequirements: [],
  };
}
