import type { ChatMessage } from "./client";

function extractLastUserText(messages: ChatMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === "user") {
      return messages[i].content;
    }
  }
  return "";
}

function extractTranscriptUserLines(transcript: string): string[] {
  const lines = transcript.split("\n");
  const userLines: string[] = [];
  for (const line of lines) {
    if (line.startsWith("用户：")) {
      userLines.push(line.slice(3).trim());
    }
  }
  return userLines;
}

function countUserTurnsInCurrentStage(messages: ChatMessage[]): number {
  const last = extractLastUserText(messages);
  const transcriptLines = extractTranscriptUserLines(last);
  if (transcriptLines.length > 0) {
    return transcriptLines.length;
  }
  return messages.filter((m) => m.role === "user").length;
}

function extractLatestUserUtteranceForObserver(messages: ChatMessage[]): string {
  const last = extractLastUserText(messages);
  const transcriptLines = extractTranscriptUserLines(last);
  if (transcriptLines.length > 0) {
    return transcriptLines[transcriptLines.length - 1];
  }
  return last;
}

export async function* mockChatStream(
  messages: ChatMessage[],
  options?: { purpose?: string; stage?: number }
): AsyncGenerator<string> {
  const stage = options?.stage ?? 2;
  const purpose = options?.purpose ?? "coach";
  const lastUser = extractLastUserText(messages);

  let text = "";

  if (purpose === "opening") {
    text =
      "先别急着下结论。读完这个真实背景后，你第一眼觉得最反常、或者最不符合直觉的细节是什么？";
  } else if (purpose === "task-review") {
    text =
      "你这次实地观察拿到了具体的一手证据，而不是停留在桌面推演。不过还要注意一点：你接触到的样本是否偏向同一类人群？如果换一个时间段或非核心客群再观察一次，你觉得刚才被证实的那条假设还会成立吗？";
  } else {
    switch (stage) {
      case 2:
        text =
          "你抓到了一个表象。如果把画面拉近到当事人的日常处境，你觉得在这个现象里，谁付出了最容易被忽略的代价？";
        break;
      case 3:
        text =
          "你提到了运行方式的一角，但还缺少利益和人性两层。站在参与各方的角度，是什么具体激励让这套做法能够持续运转而不被破坏？";
        break;
      case 4:
        if (/AI|软件|App|平台|算法|小程序/i.test(lastUser)) {
          text =
            "注意到你的设想偏向软件或 AI 路径。如果完全不允许写代码、不做任何线上产品，你能把这个底层机制迁移到哪个纯线下或实体行业？";
        } else {
          text =
            "这个迁移方向有意思，但还停留在单一场景。请把背后的核心机制抽象成一句话，再独立提出另外两个跨行业、非软件的应用构想，你会选哪两个领域？";
        }
        break;
      case 5:
        text =
          "你的方案默认了一个未经检验的前提：目标对象愿意改变现有习惯并为此买单。如果现实中对方根本不在乎你认为的痛点，你准备用什么低成本的现实观察去证伪这个前提？";
        break;
      case 6:
        text =
          "刚才的推演更贴近城市年轻白领的视角。如果把使用者换成一位五十五岁、收入有限且对新规则高度警惕的县城小商户，他第一反应会拒绝这个方案的哪个环节？";
        break;
      case 7:
        text =
          "这是直接的一阶效果。假设这个方案真在局部跑通了，竞争对手模仿、参与者开始钻空子之后，半年到两年内最可能出现哪种意料之外的二阶或三阶反弹？";
        break;
      default:
        text =
          "回顾整场推演，你认为自己今天最依赖、却还没有经过现实访谈检验的那个核心判断是什么？";
    }
  }

  // Stream in small chunks to exercise real SSE behavior
  const chunkSize = 8;
  for (let i = 0; i < text.length; i += chunkSize) {
    yield text.slice(i, i + chunkSize);
  }
}

export function mockChatJSON(
  messages: ChatMessage[],
  options?: { purpose?: string; stage?: number }
): unknown {
  const purpose = options?.purpose ?? "observer";
  const stage = options?.stage ?? 2;
  const lastUser = extractLatestUserUtteranceForObserver(messages);

  if (purpose === "generate-phenomenon") {
    return {
      title: "瑞士阿尔卑斯山村延续五百年的公有草场轮牧份额制度",
      domain: "economics",
      background:
        "在瑞士瓦莱州的托尔贝尔村，村民自1483年起共同拥有一片高山夏季牧场。为了防止过度放牧，村里并没有把草地分给私人，而是规定每户夏天能赶上山的牛的数量，严格不得超过该户自家过冬能用干草养活的牛的数量。",
      hidden: {
        mechanism:
          "用硬约束的私人冬季承载力自动锚定公共夏季资源配额，消除了“公地悲剧”中的搭便车冲动，同时保留规模共享放牧的成本优势。",
        stakeholders:
          "本地世居农户共享草场与基础设施维护；新迁入者难以无节制扩张牛群；村务委员会执行极低成本的核查。",
        humanNeeds:
          "群体在共享稀缺资源时对公平规则、可核验约束和长期可持续生计的共同诉求。",
        opportunities:
          "在共享场地、公共算力/设备预约或社区公共空间治理中，将使用配额与用户可验证的贡献或基础承接能力绑定。",
      },
      verifyHints: [
        "Elinor Ostrom《Governing the Commons》第三章对瑞士 Törbel 村公共牧场制度的田野案例研究",
        "Robert Netting《Balancing on an Alp》人类学调查",
      ],
    };
  }

  if (purpose === "evaluate") {
    return {
      scores: {
        breadth: 7,
        abstraction: 7,
        connection: 8,
        novelty: 7,
        needAuthenticity: 6,
      },
      rationale: {
        breadth: "你从原现象出发，结合了运营成本、人际信任与线下流程等跨领域因素，视角较开阔。",
        abstraction: "能够剥离表面形式，尝试提取激励结构与行为约束这两条核心机制。",
        connection: "提出了多个跨行业的实体迁移构想，并将原现象的运作方式映射到新场景。",
        novelty: "构想避开了常见的纯软件/AI 套壳思路，具备一定差异化，但仍有进一步打磨空间。",
        needAuthenticity: "部分构想的需求前提仍建立在个人推断上，缺少对付费意愿和真实阻碍的一手验证。",
      },
      improvements: [
        "在提出构想前，先用一句不含原行业名词的话写下底层机制，防止停留在表层类比。",
        "每次设想新方案时，强迫自己写出“谁会因此利益受损并阻挠落地”。",
        "针对最核心的一条假设，本周内完成至少 3 位真实当事人的 10 分钟访谈，记录反例而非只找认同。",
      ],
      validationTasks: [
        {
          type: "observation",
          title: "记录目标场景中 10 次真实摩擦瞬间",
          steps: [
            "挑选你构想中涉及的一个真实线下场所（如社区店、诊所、菜市场或维修铺），停留 45 分钟。",
            "不打扰当事人，逐条记下排队、犹豫、沟通误解或反复确认的瞬间，至少记录 10 条。",
            "事后对照你在训练中的假设，标出哪些摩擦真实存在、哪些只是你想象出来的。",
          ],
          questions: [],
        },
        {
          type: "interview",
          title: "访谈 3 位非同行的一线从业者或普通使用者",
          steps: [
            "不要推销你的构想，只询问对方最近一周在相关环节里真实发生过的麻烦事。",
            "优先寻找年龄或收入与你不同的受访者。",
            "重点记录对方目前已经在花钱或花时间使用的替代方案。",
          ],
          questions: [
            "最近一次遇到这件事是什么时候？当时具体卡在哪里？",
            "你现在是怎么凑合解决的？为此多花了多少时间或钱？",
            "如果有人按另一种流程来做，你最担心出什么岔子？",
          ],
        },
      ],
    };
  }

  // Default: observer output
  const userTurns = countUserTurnsInCurrentStage(messages);
  const blindSpotSignals: {
    tag: string;
    evidence: string;
    confidence: number;
  }[] = [];

  if (/AI|软件|App|算法|平台|小程序/i.test(lastUser)) {
    blindSpotSignals.push({
      tag: "技术解决主义",
      evidence: lastUser.slice(0, 60),
      confidence: 0.82,
    });
  }
  if (/肯定|一定|大家都会|所有人/i.test(lastUser)) {
    blindSpotSignals.push({
      tag: "未经验证假设",
      evidence: lastUser.slice(0, 60),
      confidence: 0.75,
    });
  }
  if (stage === 7 && !/反弹|作弊|模仿|长期|三阶/i.test(lastUser)) {
    blindSpotSignals.push({
      tag: "一阶思维",
      evidence: lastUser.slice(0, 60),
      confidence: 0.7,
    });
  }

  const ideas: {
    title: string;
    targetDomain: string;
    isSoftwareOrAI: boolean;
    mechanismBorrowed: string;
  }[] = [];

  if (stage === 4) {
    // Parse numbered/bulleted lines or fallback to extracted ideas from user response
    const segments = lastUser
      .split(/[\n；;]+/)
      .map((s) => s.replace(/^[\d一二三四五六七八九十]+[、.．)\s]*/, "").trim())
      .filter((s) => s.length >= 4);

    if (segments.length >= 3) {
      for (const seg of segments.slice(0, 4)) {
        const isSw = /AI|软件|App|算法|平台|小程序|SaaS/i.test(seg);
        ideas.push({
          title: seg.slice(0, 32),
          targetDomain: isSw ? "软件服务" : "实体服务",
          isSoftwareOrAI: isSw,
          mechanismBorrowed: "前置约束与激励对齐",
        });
      }
    } else if (lastUser.trim().length >= 8) {
      const isSw = /AI|软件|App|算法|平台|小程序|SaaS/i.test(lastUser);
      ideas.push({
        title: lastUser.trim().slice(0, 32),
        targetDomain: isSw ? "软件服务" : "跨界实体场景",
        isSoftwareOrAI: isSw,
        mechanismBorrowed: "迁移核心运作机制",
      });
    }
  }

  const unverifiedAssumptions: string[] = [];
  if (lastUser.length > 15 && stage >= 3 && stage <= 5) {
    unverifiedAssumptions.push(`假设「${lastUser.slice(0, 24)}」在真实场景中普遍成立`);
  }

  // Determine stageReady in mock mode sensibly
  let stageReady = false;
  let reason = "继续深入挖掘，尚未达到阶段切换条件。";
  if (stage === 2 && userTurns >= 1) {
    stageReady = true;
    reason = "已围绕背景提出初步观察，可进入机制分析。";
  } else if (stage === 3 && userTurns >= 2) {
    stageReady = true;
    reason = "已初步拆解运行机制、利益关系与人性需求。";
  } else if (stage === 4 && ideas.length >= 1) {
    stageReady = true;
    reason = "已提取构想（最终由服务端核对数量与非软件约束）。";
  } else if (stage === 5 && userTurns >= 2) {
    stageReady = true;
    reason = "已回应核心前提质疑。";
  } else if (stage === 6 && userTurns >= 2) {
    stageReady = true;
    reason = "已从多类社会角色重新审视方案。";
  } else if (stage === 7 && userTurns >= 2) {
    stageReady = true;
    reason = "已完成二阶与三阶连锁影响推演。";
  }

  return {
    stageReady,
    reason,
    ideas,
    blindSpotSignals,
    unverifiedAssumptions,
  };
}
