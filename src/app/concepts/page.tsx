"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DISCIPLINES, type ConceptNoteDTO } from "@/lib/types";

type StatusFilter = "all" | "wrong" | "bookmarked" | "mastered";

export default function ConceptsPage() {
  const router = useRouter();
  const [concepts, setConcepts] = useState<ConceptNoteDTO[]>([]);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [discipline, setDiscipline] = useState<string>("");
  const [query, setQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (status !== "all") params.set("status", status);
    if (discipline) params.set("discipline", discipline);
    if (query.trim()) params.set("q", query.trim());
    try {
      const res = await fetch(`/api/concepts?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      setConcepts(data.concepts ?? []);
    } finally {
      setLoading(false);
    }
  }, [status, discipline, query]);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggle = async (
    questionId: string,
    patch: { bookmarked?: boolean; mastered?: boolean }
  ) => {
    const res = await fetch(`/api/concepts/${questionId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      await load();
    }
  };

  const startReview = async (reviewMode: "review_wrong" | "review_saved") => {
    setLaunching(true);
    setError("");
    try {
      const res = await fetch("/api/quizzes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: reviewMode, count: 5 }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "无法开启复习");
        return;
      }
      router.push(`/quiz/${data.id}`);
    } finally {
      setLaunching(false);
    }
  };

  return (
    <div className="page-shell">
      <div className="page-header">
        <div>
          <h1 className="page-title">个人学术概念本 & 错题本</h1>
          <p className="page-desc">
            每一道做过的选择题都会自动沉淀为可检索、可复习的跨学科概念卡片。错题与星标收藏支持一键发起巩固重练。
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-alert-outline btn-sm"
            disabled={launching}
            onClick={() => startReview("review_wrong")}
          >
            错题重练
          </button>
          <button
            type="button"
            className="btn btn-gold btn-sm"
            disabled={launching}
            onClick={() => startReview("review_saved")}
          >
            收藏复习
          </button>
        </div>
      </div>

      {error && (
        <div className="alert-banner" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      {/* Filter Bar */}
      <section className="panel panel-tight" style={{ marginBottom: 20 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div className="pill-group">
            {(
              [
                { key: "all", label: "全部已解锁" },
                { key: "wrong", label: "错题待巩固" },
                { key: "bookmarked", label: "星标收藏" },
                { key: "mastered", label: "已掌握" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                className={`pill-btn${status === tab.key ? " active" : ""}`}
                onClick={() => setStatus(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", flex: 1, justifyContent: "flex-end" }}>
            <select
              aria-label="按学科筛选"
              className="select"
              style={{ width: "auto", minWidth: 160 }}
              value={discipline}
              onChange={(e) => setDiscipline(e.target.value)}
            >
              <option value="">全部 12 个学科</option>
              {DISCIPLINES.map((d) => (
                <option key={d.key} value={d.key}>
                  {d.label}
                </option>
              ))}
            </select>

            <input
              type="search"
              className="input"
              style={{ width: "auto", minWidth: 200 }}
              placeholder="搜索概念名、关键词…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
      </section>

      {loading ? (
        <p className="muted-text">加载概念卡片…</p>
      ) : concepts.length === 0 ? (
        <div className="panel">
          <p style={{ margin: "0 0 12px" }}>
            当前筛选条件下暂无已解锁概念卡片。
          </p>
          <Link href="/" className="btn btn-primary btn-sm">
            前往探索台做一轮选择题
          </Link>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {concepts.map((c) => {
            const isOpen = expandedId === c.questionId;
            return (
              <article
                key={c.questionId}
                className="panel"
                style={{ borderLeft: `4px solid ${c.disciplineColor}` }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: 12,
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ flex: 1, minWidth: 220 }}>
                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        alignItems: "center",
                        flexWrap: "wrap",
                        marginBottom: 6,
                      }}
                    >
                      <span className="tag">
                        <span
                          className="disc-dot"
                          style={{ background: c.disciplineColor }}
                        />
                        {c.disciplineLabel}
                      </span>
                      <span className="tag">{c.difficultyLabel}</span>
                      {c.lastIsCorrect === false && !c.mastered && (
                        <span className="tag tag-alert">上次选错</span>
                      )}
                      {c.mastered && (
                        <span className="tag tag-confirm">已掌握</span>
                      )}
                      {c.bookmarked && (
                        <span className="tag tag-gold">★ 已收藏</span>
                      )}
                      <span className="muted-text">
                        作答 {c.attempts} 次 · 正确 {c.correctAttempts} 次
                      </span>
                    </div>

                    <h2
                      style={{
                        margin: "0 0 6px",
                        fontFamily: "var(--font-serif)",
                        fontSize: 19,
                        fontWeight: 600,
                      }}
                    >
                      {c.concept}
                    </h2>
                    <p
                      style={{
                        margin: 0,
                        fontSize: 14.5,
                        color: "var(--ink-secondary)",
                      }}
                    >
                      {c.explanation.coreInsight}
                    </p>
                  </div>

                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${
                        c.bookmarked ? "btn-gold" : "btn-secondary"
                      }`}
                      onClick={() =>
                        handleToggle(c.questionId, { bookmarked: !c.bookmarked })
                      }
                    >
                      {c.bookmarked ? "★ 已收藏" : "☆ 收藏"}
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${
                        c.mastered ? "btn-confirm" : "btn-secondary"
                      }`}
                      onClick={() =>
                        handleToggle(c.questionId, { mastered: !c.mastered })
                      }
                    >
                      {c.mastered ? "✓ 已掌握" : "标掌握"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() =>
                        setExpandedId(isOpen ? null : c.questionId)
                      }
                    >
                      {isOpen ? "收起详情" : "展开解析"}
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div
                    style={{
                      marginTop: 16,
                      paddingTop: 16,
                      borderTop: "1px solid var(--border-hairline)",
                    }}
                  >
                    <p
                      className="serif-text"
                      style={{ margin: "0 0 8px", fontSize: 15 }}
                    >
                      <strong>情境引入：</strong>
                      {c.scenario}
                    </p>
                    <p style={{ margin: "0 0 12px", fontWeight: 600 }}>
                      题干：{c.question}
                    </p>

                    <div
                      style={{
                        background: "var(--confirm-bg)",
                        border: "1px solid var(--confirm-border)",
                        borderRadius: "var(--radius-sm)",
                        padding: "10px 12px",
                        marginBottom: 14,
                        fontSize: 14,
                      }}
                    >
                      <strong style={{ color: "var(--confirm-ink)" }}>
                        正确答案 {c.correctOption}：
                      </strong>
                      {c.options.find((o) => o.key === c.correctOption)?.text}
                    </div>

                    <div className="insight-grid">
                      <div className="insight-cell">
                        <h4>原理解构</h4>
                        <p>{c.explanation.whyCorrect}</p>
                      </div>
                      <div className="insight-cell">
                        <h4>常见直觉误区</h4>
                        <p>{c.explanation.misconceptions}</p>
                      </div>
                    </div>

                    <div className="cross-link-box" style={{ marginBottom: 10 }}>
                      <h4>跨学科联想</h4>
                      <p>{c.explanation.crossDisciplineLink}</p>
                    </div>

                    {c.explanation.furtherReading.length > 0 && (
                      <div className="muted-text">
                        延伸阅读：{c.explanation.furtherReading.join("；")}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
