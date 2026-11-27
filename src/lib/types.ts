export const DOMAINS = [
  { key: "economics", label: "经济学" },
  { key: "psychology", label: "心理学" },
  { key: "sociology", label: "社会学" },
  { key: "biology", label: "生物学" },
  { key: "art", label: "艺术" },
  { key: "history", label: "历史" },
  { key: "business", label: "商业" },
  { key: "manufacturing", label: "制造业" },
] as const;

export type DomainKey = (typeof DOMAINS)[number]["key"];

export const DOMAIN_LABELS: Record<DomainKey, string> = Object.fromEntries(
  DOMAINS.map((d) => [d.key, d.label])
) as Record<DomainKey, string>;

export function getDomainLabel(key: string): string {
  return DOMAIN_LABELS[key as DomainKey] ?? key;
}

export type StageId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface HiddenAnswer {
  mechanism: string;
  stakeholders: string;
  humanNeeds: string;
  opportunities: string;
}

export interface PublicPhenomenon {
  id: string;
  domain: string;
  domainLabel: string;
  title: string;
  background: string;
  verifyHints: string[];
  source: "seed" | "generated";
}

export interface FullPhenomenon extends PublicPhenomenon {
  hidden: HiddenAnswer;
}

export const PRESET_BLIND_SPOTS = [
  { tag: "技术解决主义", description: "习惯把问题导向 AI、App 或软件平台，忽略非技术解法" },
  { tag: "自我投射", description: "把自己的偏好、体验或习惯当成普遍的用户需求" },
  { tag: "一阶思维", description: "只看直接、眼前的结果，不推演连锁反应与系统反弹" },
  { tag: "忽视激励结构", description: "只谈理想状态，不分析谁获益、谁付费、谁受损、谁有动力破坏" },
  { tag: "精英视角", description: "默认高收入、一二线城市、年轻、高数字素养人群" },
  { tag: "浅层类比", description: "只借用表层形式或外观，没有抽离并迁移底层运行机制" },
  { tag: "未经验证假设", description: "把未经实证的猜测当事实，不设计现实观察或访谈去证伪" },
  { tag: "规模迷思", description: "默认只有能快速规模化或垄断才有价值，忽视小而稳的生态位" },
  { tag: "确认偏误", description: "只采纳支持既有想法的论据，回避或淡化反例" },
  { tag: "回避困难", description: "跳过关键挑战阶段，或在追问下答非所问、转移话题" },
] as const;

export type PresetBlindSpotTag = (typeof PRESET_BLIND_SPOTS)[number]["tag"];

export interface IdeaDTO {
  id: string;
  sessionId: string;
  title: string;
  targetDomain: string;
  isSoftwareOrAI: boolean;
  mechanismBorrowed: string;
  createdAt: number;
}

export interface BlindSpotObservationDTO {
  id: string;
  sessionId: string;
  messageId: string | null;
  tag: string;
  evidence: string;
  confidence: number;
  userVerdict: "agree" | "disagree" | null;
  createdAt: number;
}

export interface ActiveBlindSpot {
  tag: string;
  description: string;
  score: number;
  count: number;
  recentSessionCount: number;
  evidences: {
    id: string;
    sessionId: string;
    evidence: string;
    confidence: number;
    userVerdict: "agree" | "disagree" | null;
    createdAt: number;
  }[];
}

export interface EvaluationDTO {
  id: string;
  sessionId: string;
  scores: {
    breadth: number;
    abstraction: number;
    connection: number;
    novelty: number;
    needAuthenticity: number;
  };
  rationale: {
    breadth: string;
    abstraction: string;
    connection: string;
    novelty: string;
    needAuthenticity: string;
  };
  improvements: string[];
  createdAt: number;
}

export interface ValidationTaskDTO {
  id: string;
  sessionId: string;
  sessionTitle?: string;
  type: "observation" | "interview";
  title: string;
  steps: string[];
  questions: string[];
  findings: string;
  coachReview: string;
  status: "pending" | "completed";
  createdAt: number;
  updatedAt: number;
}

export interface UserProfileDTO {
  occupation: string;
  industry: string;
  familiarDomains: string[];
  notes: string;
  onboarded: boolean;
}
