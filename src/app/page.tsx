"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DIFFICULTIES,
  DISCIPLINES,
  type AtlasStatsDTO,
  type DifficultyPreference,
  type QuizMode,
  type QuizSessionSummaryDTO,
} from "@/lib/types";

interface SettingsSummary {
  hasApiKey: boolean;
  mockMode: boolean;
  model: string;
}

const QUESTION_COUNTS = [3, 5, 8] as const;

export default function HomePage() {
  const router = useRouter();
  const [mode, setMode] = useState<QuizMode>("explore");
  const [selectedDisciplines, setSelectedDisciplines] = useState<string[]>([]);
  const [count, setCount] = useState<number>(5);
  const [difficulty, setDifficulty] = useState<DifficultyPreference>("mixed");
  const [useAiGeneration, setUseAiGeneration] = useState(false);

  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [sessions, setSessions] = useState<QuizSessionSummaryDTO[]>([]);
  const [atlas, setAtlas] = useState<AtlasStatsDTO | null>(null);
  const [familiarDomains, setFamiliarDomains] = useState<string[]>([]);
  const [settingsInfo, setSettingsInfo] = useState<SettingsSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/quizzes", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/atlas", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/profile", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/settings", { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([sessData, atlasData, profData, setData]) => {
        setSessions(sessData.sessions ?? []);
        setAtlas(atlasData.summary ? atlasData : null);
        setFamiliarDomains(profData.profile?.familiarDomains ?? []);
        setSettingsInfo(setData);
      })
      .finally(() => setLoading(false));
  }, []);

  const toggleDiscipline = (key: string) => {
    setMode("discipline");
    setSelectedDisciplines((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const launchQuiz = async (override?: {
    mode?: QuizMode;
    disciplines?: string[];
    count?: number;
    difficulty?: DifficultyPreference;
    useAiGeneration?: boolean;
  }) => {
    setCreating(true);
    setError("");
    const finalMode = override?.mode ?? mode;
    const finalDisciplines =
      override?.disciplines ??
      (finalMode === "discipline" ? selectedDisciplines : []);
    const finalCount = override?.count ?? count;
    const finalDiff = override?.difficulty ?? difficulty;
    const finalAi = override?.useAiGeneration ?? useAiGeneration;

    if (finalMode === "discipline" && finalDisciplines.length === 0) {
      setError("请至少选择一个学科，或切换到「跨学科盲盒」随机探索。");
      setCreating(false);
      return;
    }

    try {
      const res = await fetch("/api/quizzes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: finalMode,
          disciplines: finalDisciplines,
          count: finalCount,
          difficulty: finalDiff,
          useAiGeneration: finalAi,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "无法创建探索测验");
        return;
      }
      router.push(`/quiz/${data.id}`);
    } catch {
      setError("创建测验失败，请检查网络或模型设置。");
    } finally {
      setCreating(false);
    }
  };

  const unfinished = sessions.filter((s) => s.status !== "completed");
  const completed = sessions.filter((s) => s.status === "completed");
  const atlasMap = new Map(
    (atlas?.disciplines ?? []).map((d) => [d.key, d])
  );
  const canUseAi = Boolean(settingsInfo?.hasApiKey || settingsInfo?.mockMode);

  return (
    <div className="page-shell">
      <div className="page-header">
        <div>
          <h1 className="page-title">用反直觉选择题，打通 12 个学科的核心知识</h1>
          <p className="page-desc">
            告别冗长问答负担：每道题围绕一个真实悖论、经典实验或底层定理，选完立即解锁原理解构、常见误区与跨学科联想，帮你系统开阔认知眼界。
          </p>
        </div>
        <Link href="/profile" className="btn btn-secondary btn-sm">
          标记熟悉学科（优先推陌生领域）
        </Link>
      </div>

      {error && (
        <div className="alert-banner" style={{ marginBottom: 20 }}>
          {error}
        </div>
      )}

      <div className="home-grid">
        {/* Left: Quiz Launcher & Unfinished */}
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <section className="panel">
            <h2 className="section-heading">开启一轮知识探索</h2>

            <div className="mode-tabs" role="tablist" aria-label="探索模式">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "explore"}
                className={`mode-tab${mode === "explore" ? " active" : ""}`}
                onClick={() => {
                  setMode("explore");
                  setSelectedDisciplines([]);
                }}
              >
                跨学科盲盒（推荐）
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "discipline"}
                className={`mode-tab${mode === "discipline" ? " active" : ""}`}
                onClick={() => setMode("discipline")}
              >
                自选学科深潜
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "review_wrong"}
                className={`mode-tab${mode === "review_wrong" ? " active" : ""}`}
                onClick={() => setMode("review_wrong")}
              >
                错题重练
                {atlas?.summary.wrongConcepts
                  ? ` (${atlas.summary.wrongConcepts})`
                  : ""}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "review_saved"}
                className={`mode-tab${mode === "review_saved" ? " active" : ""}`}
                onClick={() => setMode("review_saved")}
              >
                收藏复习
                {atlas?.summary.bookmarkedConcepts
                  ? ` (${atlas.summary.bookmarkedConcepts})`
                  : ""}
              </button>
            </div>

            {mode === "explore" && (
              <p className="muted-text" style={{ margin: "0 0 12px" }}>
                盲盒模式会自动避开你在「偏好档案」里标记的熟悉学科，优先从你尚未涉足的学科中横向抽取不同领域的代表性核心概念。
              </p>
            )}

            {mode === "discipline" && (
              <div>
                <p className="muted-text" style={{ margin: "0 0 6px" }}>
                  点击可多选目标学科（数字表示已解锁 / 题库现有题数；虚线为标记熟悉的学科）：
                </p>
                <div className="domain-chips" role="group" aria-label="选择学科">
                  {DISCIPLINES.map((d) => {
                    const isSel = selectedDisciplines.includes(d.key);
                    const isFam = familiarDomains.includes(d.key);
                    const stat = atlasMap.get(d.key);
                    return (
                      <button
                        key={d.key}
                        type="button"
                        className={`domain-chip${isSel ? " selected" : ""}${
                          isFam ? " familiar" : ""
                        }`}
                        onClick={() => toggleDiscipline(d.key)}
                      >
                        <span
                          className="disc-dot"
                          style={{
                            background: isSel ? "#f4f6f8" : d.color,
                          }}
                        />
                        <span>{d.label}</span>
                        {stat && (
                          <span className="chip-sub">
                            {stat.exploredCount}/{stat.totalInBank}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {mode === "review_wrong" && (
              <p className="muted-text" style={{ margin: "0 0 16px" }}>
                专门针对曾经选错且尚未标记「已掌握」的知识点重做巩固，彻底打破直觉误区。
              </p>
            )}

            {mode === "review_saved" && (
              <p className="muted-text" style={{ margin: "0 0 16px" }}>
                重温你在「概念本」里主动星标收藏的高价值跨学科原理。
              </p>
            )}

            {/* Question Count & Difficulty */}
            <div className="config-row">
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span className="muted-text">本轮题量：</span>
                <div className="pill-group">
                  {QUESTION_COUNTS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`pill-btn${count === n ? " active" : ""}`}
                      onClick={() => setCount(n)}
                    >
                      {n} 题
                    </button>
                  ))}
                </div>
              </div>

              {(mode === "explore" || mode === "discipline") && (
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span className="muted-text">深度偏好：</span>
                  <div className="pill-group">
                    <button
                      type="button"
                      className={`pill-btn${difficulty === "mixed" ? " active" : ""}`}
                      onClick={() => setDifficulty("mixed")}
                    >
                      综合
                    </button>
                    {DIFFICULTIES.map((df) => (
                      <button
                        key={df.key}
                        type="button"
                        className={`pill-btn${difficulty === df.key ? " active" : ""}`}
                        onClick={() => setDifficulty(df.key)}
                      >
                        {df.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* AI Fresh Question Toggle */}
            {(mode === "explore" || mode === "discipline") && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  padding: "10px 12px",
                  background: "var(--bg-paper)",
                  borderRadius: "var(--radius-sm)",
                  marginBottom: 18,
                  flexWrap: "wrap",
                }}
              >
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    fontSize: 13.5,
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={useAiGeneration}
                    onChange={(e) => setUseAiGeneration(e.target.checked)}
                  />
                  <span>
                    AI 现场出新题（动态拓展全新学术概念，自动存入本地题库）
                  </span>
                </label>
                {!canUseAi && !loading && (
                  <Link
                    href="/settings"
                    className="muted-text"
                    style={{ textDecoration: "underline" }}
                  >
                    未配置模型（内置 36 道精选仍可直接使用）
                  </Link>
                )}
                {settingsInfo?.mockMode && (
                  <span className="tag">Mock 演示出题</span>
                )}
                {settingsInfo && !settingsInfo.mockMode && settingsInfo.hasApiKey && (
                  <span className="muted-text">模型：{settingsInfo.model}</span>
                )}
              </div>
            )}

            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => launchQuiz()}
                disabled={creating}
              >
                {creating
                  ? useAiGeneration
                    ? "正在调用模型构思新题…"
                    : "正在抽取题目…"
                  : mode === "review_wrong"
                    ? "开始错题重练"
                    : mode === "review_saved"
                      ? "开始收藏复习"
                      : `开始探索（${count} 道选择题）`}
              </button>
              <span className="muted-text">
                内置 12 学科 × 36 道精选核心通识题，选完即看深度解析
              </span>
            </div>
          </section>

          {/* Continue unfinished */}
          {unfinished.length > 0 && (
            <section className="panel">
              <h2 className="section-heading">继续未完成的探索</h2>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {unfinished.slice(0, 4).map((s) => (
                  <div
                    key={s.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 12,
                      padding: "12px 14px",
                      background: "var(--bg-paper)",
                      borderRadius: "var(--radius-sm)",
                      flexWrap: "wrap",
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600 }}>
                        {s.disciplineLabels.slice(0, 3).join(" · ")}
                        {s.disciplineLabels.length > 3 ? " 等" : ""}
                      </div>
                      <div className="muted-text" style={{ marginTop: 2 }}>
                        已答 {s.answeredCount} / {s.totalQuestions} 题 · 答对{" "}
                        {s.correctCount} 题
                      </div>
                    </div>
                    <Link
                      href={`/quiz/${s.id}`}
                      className="btn btn-secondary btn-sm"
                    >
                      继续做题
                    </Link>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right: Horizon Stats & Unexplored Recommendations */}
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <section className="panel">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 12,
              }}
            >
              <h2 className="section-heading" style={{ margin: 0 }}>
                视野开拓进度
              </h2>
              <Link href="/atlas" className="muted-text">
                完整学科版图 →
              </Link>
            </div>

            <div className="kpi-grid">
              <div className="kpi-tile">
                <div className="muted-text">已点亮学科</div>
                <div className="kpi-value">
                  {atlas
                    ? `${atlas.summary.litDisciplines} / ${atlas.summary.totalDisciplines}`
                    : "—"}
                </div>
              </div>
              <div className="kpi-tile">
                <div className="muted-text">已解锁概念</div>
                <div className="kpi-value">
                  {atlas
                    ? `${atlas.summary.exploredConcepts} / ${atlas.summary.totalQuestionsInBank}`
                    : "—"}
                </div>
              </div>
              <div className="kpi-tile">
                <div className="muted-text">累计正确率</div>
                <div className="kpi-value">
                  {atlas?.summary.overallAccuracy !== null &&
                  atlas?.summary.overallAccuracy !== undefined
                    ? `${atlas.summary.overallAccuracy}%`
                    : "—"}
                </div>
              </div>
              <div className="kpi-tile">
                <div className="muted-text">待攻克错题</div>
                <div
                  className="kpi-value"
                  style={{
                    color:
                      (atlas?.summary.wrongConcepts ?? 0) > 0
                        ? "var(--alert-ink)"
                        : "var(--confirm-ink)",
                  }}
                >
                  {atlas ? atlas.summary.wrongConcepts : "—"}
                </div>
              </div>
            </div>
          </section>

          {/* Recommended Unexplored Disciplines */}
          {atlas && atlas.recommendedDisciplines.length > 0 && (
            <section className="panel">
              <h2 className="section-heading">推荐开拓的陌生学科</h2>
              <p className="muted-text" style={{ margin: "0 0 12px" }}>
                以下学科你涉猎最少，挑一个直接开始 3 题速览：
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {atlas.recommendedDisciplines.slice(0, 4).map((d) => (
                  <div
                    key={d.key}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 10,
                      padding: "9px 12px",
                      background: "var(--bg-paper)",
                      borderRadius: "var(--radius-sm)",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span
                        className="disc-dot"
                        style={{ background: d.color }}
                      />
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 600 }}>
                          {d.label}
                        </div>
                        <div className="muted-text" style={{ fontSize: 12 }}>
                          {d.group} · 已探索 {d.exploredCount}/{d.totalInBank}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={creating}
                      onClick={() =>
                        launchQuiz({
                          mode: "discipline",
                          disciplines: [d.key],
                          count: 3,
                          useAiGeneration: false,
                        })
                      }
                    >
                      探索 3 题
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Recent Completed Sessions */}
          <section className="panel">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 12,
              }}
            >
              <h2 className="section-heading" style={{ margin: 0 }}>
                最近探索复盘
              </h2>
              <Link href="/sessions" className="muted-text">
                全部记录
              </Link>
            </div>
            {completed.length === 0 ? (
              <p className="muted-text" style={{ margin: 0 }}>
                暂无已完成的测验。完成首轮选择题后，解锁的概念卡片会自动归档到「概念本」和「历史记录」。
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {completed.slice(0, 4).map((s) => (
                  <Link
                    key={s.id}
                    href={`/sessions/${s.id}`}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 10,
                      padding: "9px 11px",
                      borderRadius: "var(--radius-sm)",
                      background: "var(--bg-paper)",
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 13.5,
                          fontWeight: 500,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {s.previewConcepts.length > 0
                          ? s.previewConcepts.join(" · ")
                          : s.disciplineLabels.join(" · ")}
                      </div>
                      <div className="muted-text" style={{ fontSize: 12 }}>
                        {s.disciplineLabels.slice(0, 3).join(" / ")}
                      </div>
                    </div>
                    <strong style={{ color: "var(--accent-deep)", flexShrink: 0 }}>
                      {s.correctCount}/{s.totalQuestions}
                    </strong>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
