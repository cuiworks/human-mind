# 跨界思维教练（Mind Gym）· Web 应用实施方案

## 目标

把你给的「跨领域思维与创造力训练教练」规则做成一个**个人自用、本地运行**的 Web 应用。核心不是聊天框，而是一个**由服务端状态机约束的 8 阶段训练流程**：模型只负责当前阶段的苏格拉底式提问，阶段推进、"不剧透"、"每次只问一个问题"、"至少三个构想"、"针对历史盲区挑战"这些规则由系统强制执行，而不是只靠提示词。

技术选型（已确认）：Next.js 15 App Router + TypeScript + SQLite（Drizzle ORM + better-sqlite3），大模型使用 **OpenAI 兼容接口**（base_url / api_key / model 可配置，DeepSeek、通义、豆包、OpenAI 都能用）。

---

## User Review Required

> [!IMPORTANT]
> **"不剧透"的实现方式**：每次训练的现象由模型生成两部分：**公开背景**（展示给你）和**隐藏底牌**（运行机制、利益关系、人性需求、商业机会）。隐藏底牌只存在服务端数据库，只给教练模型做参考，**训练结束（第 8 阶段完成）后才在复盘页揭晓**。前端接口不会返回这部分数据。

> [!IMPORTANT]
> **每轮对话发起两次模型调用**：① 教练回复（流式输出给你）；② 后台"观察员"调用（JSON 输出，你看不到），用于判断本阶段是否达标、提取你的构想、记录思维盲区证据。这样可以保证规则执行可靠，代价是 token 消耗约为纯聊天的 1.6–2 倍。

> [!WARNING]
> **现象真实性**：模型生成的"真实现象"可能存在事实错误。方案对此的处理：① 内置约 24 个人工整理的种子现象（覆盖 8 个领域）作为优先/兜底来源；② 模型生成的现象必须附带"可核实关键词/出处线索"，界面标注"建议自行核实"。这也符合你"通过现实观察验证判断"的要求。

> [!NOTE]
> `npm install` 需要联网，执行时这一步会单独申请网络权限，其余构建、测试都在本地完成。字体使用 macOS 系统中文字体（宋体 / 苹方），不依赖 Google Fonts，可完全离线运行（除了模型调用本身）。

---

## Open Questions

1. **个人背景档案**：首次使用时是否让你填写职业、行业、熟悉的领域？（用于"抽取你**不熟悉**的领域"，以及第 6 阶段多视角审视时避开你的自身视角。）方案默认：**有一个可选的引导页**，可跳过，之后可在"我的档案"中修改。
2. **单次训练时长**：8 个阶段全部走完大约需要 40–90 分钟。是否需要支持"中断后继续"？方案默认：**支持**，所有会话可随时暂停和恢复。
3. **离线演示模式**：是否需要一个不调用真实模型的 Mock 模式（用于没配 Key 时体验界面、以及自动化测试）？方案默认：**提供**，环境变量 `MOCK_LLM=1` 开启。

---

## 系统总览

```mermaid
flowchart LR
  U["你（浏览器）"] -->|"回答"| API["/api/sessions/:id/turn"]
  API --> SM["阶段状态机"]
  SM --> PB["提示词组装器"]
  PB -->|"阶段指令 + 隐藏底牌 + 盲区档案"| COACH["教练调用（流式）"]
  COACH -->|"SSE 流"| U
  API --> OBS["观察员调用（JSON）"]
  OBS -->|"达标判断 / 构想 / 盲区证据"| DB[("SQLite")]
  SM <--> DB
  DB --> PROF["盲区档案聚合"]
  PROF -->|"Top N 活跃盲区"| PB
```

### 8 阶段状态机

```mermaid
stateDiagram-v2
  [*] --> S1_抽取现象
  S1_抽取现象 --> S2_背景介绍
  S2_背景介绍 --> S3_机制分析: 你已开始提问/分析
  S3_机制分析 --> S4_跨领域构想: 覆盖 机制·利益·人性 三面
  S4_跨领域构想 --> S5_挑战前提: 至少 3 个构想 且 不全是软件/AI
  S5_挑战前提 --> S6_多视角审视: 至少回应 2 个被质疑的假设
  S6_多视角审视 --> S7_影响推演: 至少 3 种角色视角
  S7_影响推演 --> S8_评估反馈: 完成二阶 + 三阶推演
  S8_评估反馈 --> [*]: 生成五维评分 + 验证任务 + 揭晓底牌
```

每个阶段有一份配置：

```ts
// src/lib/coach/stages.ts（示意）
export interface StageDef {
  id: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  name: string;                 // "机制分析"
  goal: string;                 // 本阶段要让用户做到什么
  coachDirectives: string[];    // 注入教练 system prompt 的行为指令
  exitCriteria: string;         // 交给观察员判定的达标标准
  minUserTurns: number;         // 最少回答轮数，防止过早推进
  allowManualAdvance: boolean;  // 是否允许"我想进入下一阶段"按钮
}
```

推进规则：观察员判定 `ready=true` **且**满足 `minUserTurns` 时，界面提示"本阶段已达标，可以进入下一阶段"（由你点击确认，不强行跳转）。你也可以点"我想跳过"，但教练会先追问一次理由，跳过行为会作为一条信号记入档案（例如"回避困难问题"）。

---

## 关键机制设计

### 1. 教练提示词组装（规则落地）

每轮的 system prompt 由以下部分拼接，规则以**硬约束**写入：

```text
[角色] 你是跨领域思维教练，目标是提升对方的独立思考能力，而不是给答案。
[硬约束]
- 每次回复只提出一个问题，以问号结尾；回复不超过 250 字。
- 不得揭示【隐藏底牌】中的任何结论，只能用提问引导对方接近它。
- 不迎合：对方观点有漏洞时必须指出，不使用"很好的想法"之类的空洞肯定。
- 不要把讨论引向 AI 或软件产品；对方的构想集中在软件时，要求其给出非软件方案。
- 适时建议对方用现实观察或用户访谈去验证判断。
[当前阶段] {stage.name}：{stage.goal}；{stage.coachDirectives}
[现象公开背景] {phenomenon.background}
[隐藏底牌 · 仅供你参考] {phenomenon.hidden}
[对方的历史盲区 · 本次需针对性挑战] {topBlindSpots with evidence}
[对方档案] 职业/熟悉领域（用于避免顺着其舒适区提问）
```

**输出后校验**（服务端）：若教练回复包含多个问号段落，或与隐藏底牌关键词高度重合（简单关键词命中率检测），则自动重写一次（附加"你违反了 X 约束"）。这是双保险，不是唯一依赖。

### 2. 观察员（后台 JSON 调用）

```ts
// 观察员输出结构（zod 校验，解析失败则降级为"不推进、不记录"）
const ObserverResult = z.object({
  stageReady: z.boolean(),
  reason: z.string(),
  ideas: z.array(z.object({            // 第 4 阶段起提取构想
    title: z.string(), targetDomain: z.string(),
    isSoftwareOrAI: z.boolean(), mechanismBorrowed: z.string(),
  })).default([]),
  blindSpotSignals: z.array(z.object({
    tag: BlindSpotTag,                  // 见下方分类
    evidence: z.string(),               // 用户原话摘录
    confidence: z.number().min(0).max(1),
  })).default([]),
  unverifiedAssumptions: z.array(z.string()).default([]),
});
```

### 3. 思维盲区档案

预置分类（可扩展，观察员也可提出 `other:` 新标签）：

| 标签 | 含义 |
|---|---|
| 技术解决主义 | 习惯把问题导向 AI / App / 平台 |
| 自我投射 | 把自己的需求当成用户需求 |
| 一阶思维 | 只看直接影响，不推演连锁反应 |
| 忽视激励结构 | 不分析谁获益、谁付费、谁受损 |
| 精英视角 | 默认高收入、城市、年轻用户 |
| 浅层类比 | 只借用表面形式，未迁移底层机制 |
| 未经验证假设 | 把猜测当事实，不提验证方法 |
| 规模迷思 | 默认"能做大"才有价值 |
| 确认偏误 | 只采纳支持自己观点的信息 |
| 回避困难 | 跳过阶段或答非所问 |

聚合规则：每条信号带置信度和原话证据；`活跃度 = Σ(置信度 × 时间衰减)`，最近 5 次训练中出现 ≥2 次的标签进入"活跃盲区"，Top 3 注入下次训练的提示词。你可以在档案页对每个盲区标记"同意 / 不同意"，不同意的会降权（但教练仍会在复盘中给出证据，避免"迎合"）。

### 4. 现象库与抽取

- 8 个领域：经济学、心理学、社会学、生物学、艺术、历史、商业、制造业。
- 抽取权重：排除你标记为"熟悉"的领域；最近 3 次训练用过的领域降权；种子库中未用过的现象优先，种子用完后由模型生成。
- 你可以选择"完全随机"或"指定领域"。
- 模型生成现象的结构：`{ title, domain, background, hidden: { mechanism, stakeholders, humanNeeds, opportunities }, verifyHints: string[] }`。

### 5. 五维评估（第 8 阶段）

单独一次评估调用，读取整场对话 + 构想列表 + 本场盲区信号，输出：

```ts
{ scores: { breadth, abstraction, connection, novelty, needAuthenticity }, // 各 1–10
  rationale: Record<Dimension, string>,   // 每项给出引用原话的依据
  improvements: string[],                 // 具体、可执行的改进建议
  validationTasks: { type: "observation" | "interview", title, steps, interviewQuestions? }[] }
```

评分标准写入评估提示词（例如"新颖度 7 分以上要求至少一个构想迁移的是底层机制而非表面形式"），减少分数随意性。

### 6. 现实验证任务

第 8 阶段生成 2–3 个任务（观察 / 用户访谈，带访谈提纲）。你在"验证任务"页回填发现，可以请教练点评：判断你原先的哪条假设被证实、被推翻或仍未验证，结果回写到该次训练的复盘中，"未经验证假设"类盲区也会据此更新。

---

## 界面设计

**设计方向："思维的地层"。** 训练是一次从表层现象向深层机制、再向连锁影响下钻的过程。整个应用最有辨识度的元素是左侧的**阶段深度轨**：8 个阶段自上而下排列，越往下颜色越深（从浅灰蓝到深靛蓝），当前位置标示你"下潜"到了哪一层。其他部分保持克制。

| 令牌 | 值 | 用途 |
|---|---|---|
| 纸面 | `#E9EDF1` | 冷灰背景（刻意避开米色） |
| 墨色 | `#1C2533` | 正文 |
| 地层浅 → 深 | `#C9D6E3` → `#2E3F73` | 8 阶段渐变，只用在深度轨和阶段标记上 |
| 警示 | `#B4492F` | 只用于"盲区被触发"提示 |
| 确认 | `#3F6B4F` | 阶段达标、任务完成 |

字体：**教练的话用宋体（Songti SC）**，**你的回答用苹方（PingFang SC）**。用字体区分两种声音，不用气泡颜色区分。数字使用系统等宽字体之外的 tabular-nums。

```text
┌──────────┬──────────────────────────────────────┬──────────────┐
│ 阶段深度轨 │  现象卡（公开背景，可折叠）              │ 本场记录       │
│ ░ 1 抽取  │ ──────────────────────────────────── │ · 我的构想 (2/3)│
│ ░ 2 背景  │  教练（宋体）：……？                    │ · 待验证假设    │
│ ▒ 3 机制◀ │  你（苹方）：……                        │ · 本场触发盲区  │
│ ▓ 4 构想  │  教练：……？                           │              │
│ ▓ 5 挑战  │                                      │              │
│ █ 6 视角  │ ┌──────────────────────────────────┐ │              │
│ █ 7 推演  │ │ 写下你的思考…        [提交回答]   │ │              │
│ █ 8 评估  │ └──────────────────────────────────┘ │              │
└──────────┴──────────────────────────────────────┴──────────────┘
```

移动端：深度轨收为顶部一条 8 段进度条，右侧记录收进抽屉。支持键盘操作（⌘+Enter 提交）、可见焦点、尊重 `prefers-reduced-motion`。

页面清单：

| 路由 | 内容 |
|---|---|
| `/` | 开始新训练（随机 / 指定领域）、继续未完成的训练、活跃盲区 Top 3、最近评分 |
| `/onboarding` | 可选的个人背景（职业、行业、熟悉领域） |
| `/train/[id]` | 训练主界面（如上图） |
| `/sessions` | 历史训练列表 |
| `/sessions/[id]` | 复盘：揭晓隐藏底牌、五维雷达图、构想列表、盲区证据、导出 Markdown |
| `/growth` | 五维成长折线图、盲区频次变化 |
| `/profile` | 盲区档案（证据、同意/不同意）、熟悉领域 |
| `/tasks` | 验证任务清单与回填 |
| `/settings` | base_url / api_key / model / temperature，"测试连接"按钮 |

---

## Proposed Changes

全部为新建文件，项目根目录 `/Users/eeo/Documents/aiProject/human-mind`。

### 工程基础

#### [NEW] package.json / tsconfig.json / next.config.ts / drizzle.config.ts / vitest.config.ts / .env.example / README.md
依赖：`next@15`、`react@19`、`drizzle-orm`、`better-sqlite3`、`openai`（仅用其兼容客户端，配置 baseURL）、`zod`、`recharts`、`nanoid`；开发依赖：`drizzle-kit`、`vitest`、`typescript`、`eslint`。样式使用 CSS Modules + CSS 变量令牌（不引入 UI 组件库，保证视觉不落入模板化）。

```bash
# .env.example
DATABASE_PATH=./data/mind-gym.db
MOCK_LLM=0               # 1 = 不调用真实模型，使用内置脚本回复
# 模型配置也可在 /settings 页面填写（优先级：页面设置 > 环境变量）
LLM_BASE_URL=https://api.deepseek.com/v1
LLM_API_KEY=
LLM_MODEL=deepseek-chat
```

---

### 数据层 `src/db`

#### [NEW] schema.ts

```ts
settings(key PK, value)
userProfile(id=1, occupation, industry, familiarDomains json, notes)
phenomena(id, domain, title, background, hiddenJson, verifyHints json, source: "seed"|"generated", usedAt)
sessions(id, phenomenonId, stage int, status: "active"|"paused"|"completed", startedAt, completedAt)
messages(id, sessionId, stage, role: "coach"|"user"|"system", content, createdAt)
ideas(id, sessionId, title, targetDomain, isSoftwareOrAI, mechanismBorrowed)
blindSpotObservations(id, sessionId, messageId, tag, evidence, confidence, userVerdict: null|"agree"|"disagree")
evaluations(id, sessionId, breadth, abstraction, connection, novelty, needAuthenticity, rationaleJson, improvementsJson)
validationTasks(id, sessionId, type, title, stepsJson, questionsJson, findings, coachReview, status)
```

#### [NEW] client.ts、migrate.ts、seed.ts
启动时自动建表；`seed.ts` 写入种子现象。

#### [NEW] src/data/seed-phenomena.ts
约 24 个人工整理的真实现象（每领域 3 个），例如：日本"拉面店券售机"的劳动力替代与点单心理、蜜蜂"摇摆舞"的分布式决策、荷兰郁金香期货合约机制、丰田安灯拉绳、"宜家效应"、中世纪行会学徒制、无花果与榕小蜂的共生锁定等。每个都包含公开背景和隐藏底牌。

---

### 教练引擎 `src/lib/coach`

#### [NEW] stages.ts — 8 个阶段定义（目标、指令、达标标准、最少轮数）
#### [NEW] prompts.ts — 教练 / 观察员 / 评估 / 现象生成 / 任务点评 五套提示词组装函数
#### [NEW] engine.ts — 处理一轮回答：存消息 → 组装提示词 → 流式教练回复 → 输出校验（必要时重写）→ 观察员调用 → 写入构想与盲区 → 返回阶段状态
#### [NEW] guards.ts — 输出校验：单问题检测、底牌泄露关键词检测、长度限制
#### [NEW] blindspots.ts — 盲区分类、活跃度计算（置信度 × 时间衰减）、Top N 选取
#### [NEW] picker.ts — 领域与现象抽取（排除熟悉领域、近期降权、种子优先）
#### [NEW] evaluator.ts — 五维评分 + 改进建议 + 验证任务生成
#### [NEW] export.ts — 会话导出 Markdown

### 模型适配 `src/lib/llm`

#### [NEW] client.ts — OpenAI 兼容客户端；`chatStream()` 和 `chatJSON<T>(schema)`（带 zod 校验、解析失败重试 1 次、尝试 `response_format: json_object`，不支持时降级为从文本中提取 JSON）
#### [NEW] mock.ts — `MOCK_LLM=1` 时的确定性脚本回复，供演示与测试使用

---

### API 路由 `src/app/api`

| 路由 | 方法 | 作用 |
|---|---|---|
| `sessions` | POST | 创建训练（参数：`domain?`），抽取/生成现象，教练发出开场白 |
| `sessions` | GET | 列表 |
| `sessions/[id]` | GET | 会话详情（**未完成时不返回隐藏底牌**） |
| `sessions/[id]/turn` | POST | 提交回答，SSE 返回教练回复流 + 最后一帧阶段状态 |
| `sessions/[id]/advance` | POST | 进入下一阶段（服务端再次校验条件） |
| `sessions/[id]/export` | GET | 下载 Markdown |
| `profile`、`profile/blindspots/[id]` | GET/PUT | 档案与盲区裁定 |
| `tasks/[id]`、`tasks/[id]/review` | PUT/POST | 回填发现、请求教练点评 |
| `growth` | GET | 成长曲线数据 |
| `settings`、`settings/test` | GET/PUT/POST | 模型配置与连接测试（api_key 只返回掩码） |

---

### 页面与组件 `src/app`、`src/components`

#### [NEW] app/layout.tsx、app/globals.css（设计令牌）
#### [NEW] 页面：`page.tsx`、`onboarding`、`train/[id]`、`sessions`、`sessions/[id]`、`growth`、`profile`、`tasks`、`settings`
#### [NEW] 组件：`StageRail`（阶段深度轨）、`PhenomenonCard`、`Conversation`（流式渲染）、`AnswerBox`、`SessionLedger`（右侧记录）、`AdvanceBanner`、`RevealPanel`（底牌揭晓）、`ScoreRadar`、`GrowthChart`、`BlindSpotList`、`TaskCard`

---

## Verification Plan

### Automated Tests

```bash
npm run typecheck      # tsc --noEmit
npm run lint
npm test               # vitest
npm run build
```

单元测试覆盖：
- `stages.test.ts`：阶段推进条件（最少轮数、第 4 阶段 <3 个构想或全为软件/AI 时不可推进）
- `guards.test.ts`：多问题检测、底牌泄露检测
- `blindspots.test.ts`：时间衰减、活跃盲区选取、"不同意"降权
- `picker.test.ts`：熟悉领域被排除、近期领域降权
- `llm-json.test.ts`：JSON 解析降级与 zod 校验失败处理
- `api.test.ts`：`GET /sessions/:id` 在未完成时不包含 `hidden` 字段

端到端冒烟（Mock 模式）：`MOCK_LLM=1 npm run dev` 后用脚本跑完一次 8 阶段完整训练（创建 → 多轮 turn → advance → 评估 → 导出），断言评分、任务、盲区记录均已写入。

### Manual Verification
1. 在 `/settings` 填入你的 base_url / key / model，点击"测试连接"。
2. 开始一次随机训练，确认：教练每次只问一个问题、不剧透、构想全是软件时会被追问非软件方案。
3. 完成训练后在复盘页查看底牌揭晓、五维雷达图，导出 Markdown。
4. 再开始第二次训练，确认教练会针对第一次记录的盲区发起挑战。
5. 我会在完成后用浏览器截图检查主要页面（桌面 + 移动端宽度），写入 walkthrough。
