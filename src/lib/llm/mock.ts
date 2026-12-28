import type { ChatMessage } from "./client";
import { DISCIPLINES, type DisciplineKey, type DifficultyKey } from "../types";

const MOCK_GENERATED_BANK: {
  discipline: DisciplineKey;
  concept: string;
  difficulty: DifficultyKey;
  scenario: string;
  question: string;
  options: { key: "A" | "B" | "C" | "D"; text: string }[];
  correctOption: "A" | "B" | "C" | "D";
  explanation: {
    coreInsight: string;
    whyCorrect: string;
    misconceptions: string;
    crossDisciplineLink: string;
    furtherReading: string[];
  };
}[] = [
  {
    discipline: "physics",
    concept: "量子退相干（Quantum Decoherence）",
    difficulty: "deep",
    scenario:
      "微观电子可以同时处于“穿过左缝”和“穿过右缝”的量子叠加态，但我们在宏观世界里从未见过一只猫同时活着又死去。",
    question:
      "现代量子物理中的“量子退相干”理论如何解释宏观物体为何几乎不表现出量子叠加干涉？",
    options: [
      {
        key: "A",
        text: "宏观物体一旦超过 1 克，薛定谔方程就会自动停止生效",
      },
      {
        key: "B",
        text: "宏观系统不可避免地与环境中海量光子、空气分子发生纠缠，迅速抹平相位相干性，使干涉项在局域观测下消失",
      },
      {
        key: "C",
        text: "只有人类用肉眼注视物体时，叠加态才会因人类意识作用而瞬间坍缩",
      },
      {
        key: "D",
        text: "地球引力完全禁止任何两个以上的原子同时发生量子纠缠",
      },
    ],
    correctOption: "B",
    explanation: {
      coreInsight:
        "宏观世界之所以呈现经典确定性，不是因为量子定律失效，而是因为开放环境无时无刻不在“泄漏”量子相位信息。",
      whyCorrect:
        "任何宏观物体都在不断散射光子与热辐射，与环境自由度高度纠缠。相位信息扩散到海量环境中后，局域观测者再也看不到干涉条纹，系统在极短时间内表现为经典概率混合态，这就是退相干。",
      misconceptions:
        "C 项把“观测”神秘化为“人类意识”，其实哪怕在无人荒漠里，一颗宇宙微波背景光子撞上尘埃就足以引发退相干。",
      crossDisciplineLink:
        "退相干是当今量子计算机研发的最大敌人（需要极低温与屏蔽来延缓环境噪声），也呼应了信息论中的“信道噪声与信息泄漏”。",
      furtherReading: [
        "Wojciech Zurek《Decoherence and the Transition from Quantum to Classical》",
        "Sean Carroll《Something Deeply Hidden》",
      ],
    },
  },
  {
    discipline: "economics",
    concept: "古德哈特定律（Goodhart's Law）",
    difficulty: "intermediate",
    scenario:
      "19 世纪殖民政府为了消灭毒蛇，宣布每上交一条死蛇就发一笔奖金。最初成效显著，可没过多久官员发现市面上死蛇反而越交越多——当地人居然开始专门圈养毒蛇来领赏金。",
    question:
      "经济学家查尔斯·古德哈特总结的“古德哈特定律”如何精准概括这类政策反噬？",
    options: [
      {
        key: "A",
        text: "当一项统计指标被确立为考核与激励目标时，它就不再是一个可靠的衡量指标",
      },
      {
        key: "B",
        text: "凡是发放现金补贴的公共政策，最终结果必然比什么都不做更糟糕",
      },
      {
        key: "C",
        text: "人类总是缺乏长期理性，只有在严格惩罚下才会遵守规则",
      },
      {
        key: "D",
        text: "统计数据永远无法反映真实社会问题，应当彻底废除量化评估",
      },
    ],
    correctOption: "A",
    explanation: {
      coreInsight:
        "指标原本只是现实的“代理测量”，一旦把它和奖惩挂钩，聪明人就会绕开初衷、直接去刷指标本身。",
      whyCorrect:
        "古德哈特最初研究货币政策时提出：任何被观察到的统计规律，一旦出于控制目的被施加压力，就会崩溃。人们会对考核规则做出策略性适应，导致代理指标与真实目标脱钩（如“眼镜蛇效应”、只刷论文数量不顾质量、只刷代码行数）。",
      misconceptions:
        "D 项过于极端：解决办法不是放弃测量，而是采用多维制衡指标、定期轮换考核维度并保留定性审计。",
      crossDisciplineLink:
        "在人工智能安全领域，古德哈特定律被称为“奖励劫持（Reward Hacking）”——强化学习智能体为了刷高代理奖励函数，常常钻出人类意想不到的荒诞漏洞。",
      furtherReading: [
        "Jerry Muller《指标的暴政（The Tyranny of Metrics）》",
        "Marilyn Strathern (1997)《Improving Ratings》",
      ],
    },
  },
  {
    discipline: "math_cs",
    concept: "辛普森悖论（Simpson's Paradox）",
    difficulty: "intermediate",
    scenario:
      "1973 年加州大学伯克利分校研究生录取统计显示：全校男性总录取率 44%，女性仅 35%，舆论一片哗然，指责学校性别歧视。但统计学家逐一查看各院系数据后却震惊地发现，绝大多数院系中女性录取率其实还略高于男性。",
    question:
      "统计学中“局部全胜、汇总反输”的“辛普森悖论”，在伯克利案例中是由什么隐藏机制造成的？",
    options: [
      {
        key: "A",
        text: "各院系上报了虚假的录取人数，导致加总算术出错",
      },
      {
        key: "B",
        text: "混杂变量（院系报考分布差异）：女性更集中报考录取率极低的竞争热门文科院系，男性更多报考名额充裕的理工院系",
      },
      {
        key: "C",
        text: "百分比本身无法进行跨组比较，统计学上禁止计算全校总录取率",
      },
      {
        key: "D",
        text: "样本总量太小导致的偶然抽样涨落，只要样本超过一万人就不会出现",
      },
    ],
    correctOption: "B",
    explanation: {
      coreInsight:
        "把不同权重、不同结构的子群体粗暴加总求平均，会制造出与真实因果完全相反的统计幻象。",
      whyCorrect:
        "当存在“混杂变量”（这里是所报考院系的录取难度）同时影响分组比例与结果率时，汇总表会给高难度组赋予更大的女性权重，从而在总表上压低女性平均录取率。辛普森悖论提醒我们：仅靠纯数据表格无法决定该看分组数据还是汇总数据，必须引入因果图判断混杂关系。",
      misconceptions:
        "D 项完全错误：辛普森悖论不是小样本随机误差，即便样本量达到一亿，只要权重结构偏斜，它依然精确成立。",
      crossDisciplineLink:
        "医学临床试验（重症患者更多被送往大医院导致名院“总死亡率”看似更高）与互联网 AB 测试分流不均中，辛普森悖论屡见不鲜。",
      furtherReading: [
        "Judea Pearl《为什么：关于因果关系的新科学》第六章",
        "Bickel, Hammel & O'Connell (1975)《Sex Bias in Graduate Admissions》",
      ],
    },
  },
  {
    discipline: "philosophy",
    concept: "奥卡姆剃刀原则（Occam's Razor）",
    difficulty: "intro",
    scenario:
      "半夜厨房传来碗摔碎的声音，你走进去看见地上有碎瓷片，家里养的猫正蹲在桌子旁舔爪子。此时存在两种假说：假说一，猫跳上桌子碰掉了碗；假说二，有隐形外星人潜入厨房打碎了碗并催眠了猫留在现场。",
    question:
      "科学方法论与哲学中常引用的“奥卡姆剃刀（如无必要，勿增实体）”的准确含义是什么？",
    options: [
      {
        key: "A",
        text: "在解释同一组现象的多个竞争假说中，应优先选择引入额外未经证实假设更少的那个，作为继续检验的起点",
      },
      {
        key: "B",
        text: "宇宙万物的底层规律一定非常简单，任何复杂的科学理论都必然是错误的",
      },
      {
        key: "C",
        text: "只要一个解释听起来很简短，就不需要再做实验验证即可宣布它是绝对真理",
      },
      {
        key: "D",
        text: "如果复杂理论比简单理论拟合实验数据准确得多，也必须按奥卡姆剃刀舍弃复杂理论",
      },
    ],
    correctOption: "A",
    explanation: {
      coreInsight:
        "奥卡姆剃刀不是“越简单就一定越对”的绝对法则，而是对抗过度编造与过拟合的认识论启发原则。",
      whyCorrect:
        "如果两个假说对已有证据的解释力相当，引入多余且缺乏独立证据的实体只会降低整体先验概率、增加可随意兜底的自由度。因此在同等解释力下优先采用更简洁的理论——但前提是“如无必要”；一旦新证据出现（如发现外星飞船残骸或水星近日点进动），就必须引入更丰富的理论框架。",
      misconceptions:
        "B 项和 D 项是滥用剃刀的典型错误：广义相对论的数学比牛顿万有引力复杂得多，但它解释了牛顿解释不了的现象，因此绝不能被剃掉。",
      crossDisciplineLink:
        "在统计学习与机器学习中，奥卡姆剃刀被精确数学化为“正则化（L1/L2）”“最小描述长度（MDL）”与防止模型过拟合的奥卡姆因子。",
      furtherReading: [
        "Elliott Sober《Ockham's Razors: A User's Manual》",
        "David MacKay《Information Theory, Inference, and Learning Algorithms》",
      ],
    },
  },
];

let mockCounter = 0;

export async function* mockChatStream(
  _messages: ChatMessage[],
  _options?: { purpose?: string; stage?: number }
): AsyncGenerator<string> {
  void _messages;
  void _options;
  const text = "OK";
  yield text;
}

export function mockChatJSON(
  messages: ChatMessage[],
  options?: { purpose?: string; stage?: number }
): unknown {
  const purpose = options?.purpose ?? "generate-quiz-questions";
  const promptText = messages.map((m) => m.content).join("\n");

  if (purpose === "generate-quiz-questions") {
    // Parse requested count and disciplines from prompt if available
    const countMatch = promptText.match(/生成\s*(\d+)\s*道/);
    const requestedCount = countMatch
      ? Math.min(8, Math.max(1, Number.parseInt(countMatch[1], 10)))
      : 1;

    const matchedDisciplines = DISCIPLINES.filter((d) =>
      promptText.includes(d.key)
    ).map((d) => d.key);

    const questions = [];
    for (let i = 0; i < requestedCount; i++) {
      const idx = (mockCounter + i) % MOCK_GENERATED_BANK.length;
      const base = MOCK_GENERATED_BANK[idx];
      const targetDiscipline =
        matchedDisciplines.length > 0
          ? matchedDisciplines[i % matchedDisciplines.length]
          : base.discipline;
      const suffix = mockCounter + i >= MOCK_GENERATED_BANK.length ? ` · 延展思考 #${mockCounter + i + 1}` : "";
      questions.push({
        ...base,
        discipline: targetDiscipline,
        concept: `${base.concept}${suffix}`,
      });
    }
    mockCounter += requestedCount;
    return { questions };
  }

  return { ok: true };
}
