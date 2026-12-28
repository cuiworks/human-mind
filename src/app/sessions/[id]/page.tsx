"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import type { QuizSessionDetailDTO } from "@/lib/types";

export default function SessionReviewPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;
  const [session, setSession] = useState<QuizSessionDetailDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [launching, setLaunching] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/quizzes/${id}`, { cache: "no-store" });
    if (res.ok) {
      setSession(await res.json());
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggleNote = async (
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

  const handleAnotherRound = async () => {
    if (!session || launching) return;
    setLaunching(true);
    try {
      const res = await fetch("/api/quizzes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: session.mode === "discipline" ? "discipline" : "explore",
          disciplines: session.disciplines,
          difficulty: session.difficulty,
          count: session.totalQuestions,
        }),
      });
      const data = await res.json();
      if (res.ok && data.id) {
        router.push(`/quiz/${data.id}`);
      }
    } finally {
      setLaunching(false);
    }
  };

  if (loading) {
    return (
      <div className="page-shell">
        <p className="muted-text">加载本轮知识总结…</p>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="page-shell">
        <div className="alert-banner">未找到该探索记录。</div>
      </div>
    );
  }

  const isCompleted = session.status === "completed";
  const uniqueDisciplines = Array.from(
    new Map(
      session.items.map((i) => [
        i.discipline,
        { label: i.disciplineLabel, color: i.disciplineColor },
      ])
    ).values()
  );

  return (
    <div className="page-shell">
      <div className="page-header">
        <div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
            <span className={isCompleted ? "tag tag-confirm" : "tag"}>
              {isCompleted
                ? "已完成本轮探索"
                : `进行中（已答 ${session.answeredCount}/${session.totalQuestions}）`}
            </span>
            {uniqueDisciplines.map((d) => (
              <span key={d.label} className="tag">
                <span className="disc-dot" style={{ background: d.color }} />
                {d.label}
              </span>
            ))}
          </div>
          <h1 className="page-title">本轮跨学科知识复盘</h1>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {!isCompleted && (
            <Link href={`/quiz/${session.id}`} className="btn btn-primary btn-sm">
              返回继续做题
            </Link>
          )}
          <a
            href={`/api/quizzes/${session.id}/export`}
            className="btn btn-secondary btn-sm"
          >
            导出 Markdown 笔记
          </a>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={launching}
            onClick={handleAnotherRound}
          >
            {launching ? "抽题中…" : "再来一轮新探索"}
          </button>
        </div>
      </div>

      {/* Summary Metrics */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: 14,
          marginBottom: 24,
        }}
      >
        <div className="panel panel-tight">
          <div className="muted-text">本轮答对</div>
          <div style={{ fontSize: 26, fontWeight: 700, marginTop: 4 }}>
            {session.correctCount} / {session.totalQuestions}
          </div>
        </div>
        <div className="panel panel-tight">
          <div className="muted-text">正确率</div>
          <div
            style={{
              fontSize: 26,
              fontWeight: 700,
              marginTop: 4,
              color: "var(--accent-deep)",
            }}
          >
            {session.accuracy !== null ? `${session.accuracy}%` : "—"}
          </div>
        </div>
        <div className="panel panel-tight">
          <div className="muted-text">横跨学科数</div>
          <div style={{ fontSize: 26, fontWeight: 700, marginTop: 4 }}>
            {uniqueDisciplines.length} 科
          </div>
        </div>
        <div className="panel panel-tight">
          <div className="muted-text">解锁概念数</div>
          <div
            style={{
              fontSize: 26,
              fontWeight: 700,
              marginTop: 4,
              color: "var(--confirm-ink)",
            }}
          >
            {session.answeredCount} 个
          </div>
        </div>
      </div>

      {/* Concept Cards List */}
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        {session.items.map((item) => {
          const answered = item.selectedOption !== null;
          return (
            <article
              key={item.id}
              className="panel"
              style={{ borderLeft: `4px solid ${item.disciplineColor}` }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 10,
                  flexWrap: "wrap",
                  marginBottom: 10,
                }}
              >
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <span className="tag" style={{ fontWeight: 600 }}>
                    第 {item.orderIndex + 1} 题
                  </span>
                  <span className="tag">
                    <span
                      className="disc-dot"
                      style={{ background: item.disciplineColor }}
                    />
                    {item.disciplineLabel}
                  </span>
                  <span className="tag">{item.difficultyLabel}</span>
                  {answered ? (
                    <span
                      className={
                        item.isCorrect ? "tag tag-confirm" : "tag tag-alert"
                      }
                    >
                      {item.isCorrect
                        ? `答对（选 ${item.selectedOption}）`
                        : `选 ${item.selectedOption} · 正解 ${item.correctOption}`}
                    </span>
                  ) : (
                    <span className="tag">尚未作答</span>
                  )}
                </div>

                {answered && (
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${
                        item.bookmarked ? "btn-gold" : "btn-secondary"
                      }`}
                      onClick={() =>
                        handleToggleNote(item.questionId, {
                          bookmarked: !item.bookmarked,
                        })
                      }
                    >
                      {item.bookmarked ? "★ 已收藏" : "☆ 收藏"}
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${
                        item.mastered ? "btn-confirm" : "btn-secondary"
                      }`}
                      onClick={() =>
                        handleToggleNote(item.questionId, {
                          mastered: !item.mastered,
                        })
                      }
                    >
                      {item.mastered ? "✓ 已掌握" : "标掌握"}
                    </button>
                  </div>
                )}
              </div>

              <h2
                style={{
                  margin: "0 0 8px",
                  fontFamily: "var(--font-serif)",
                  fontSize: 20,
                  fontWeight: 600,
                }}
              >
                {answered ? item.concept : `未解锁题目（${item.disciplineLabel}）`}
              </h2>

              <p
                style={{
                  margin: "0 0 8px",
                  fontSize: 14.5,
                  color: "var(--ink-secondary)",
                }}
              >
                {item.scenario}
              </p>
              <p style={{ margin: "0 0 12px", fontWeight: 600 }}>{item.question}</p>

              {answered && item.explanation ? (
                <>
                  <div
                    className="insight-core-banner"
                    style={{
                      borderLeftColor: item.disciplineColor,
                      marginTop: 0,
                    }}
                  >
                    {item.explanation.coreInsight}
                  </div>

                  <div className="insight-grid">
                    <div className="insight-cell">
                      <h4>
                        原理解构（正解 {item.correctOption}：
                        {
                          item.options.find((o) => o.key === item.correctOption)
                            ?.text
                        }
                        ）
                      </h4>
                      <p>{item.explanation.whyCorrect}</p>
                    </div>
                    <div className="insight-cell">
                      <h4>常见直觉误区</h4>
                      <p>{item.explanation.misconceptions}</p>
                    </div>
                  </div>

                  <div className="cross-link-box" style={{ marginBottom: 10 }}>
                    <h4>跨学科联想</h4>
                    <p>{item.explanation.crossDisciplineLink}</p>
                  </div>

                  {item.explanation.furtherReading.length > 0 && (
                    <div className="muted-text">
                      延伸阅读：{item.explanation.furtherReading.join("；")}
                    </div>
                  )}
                </>
              ) : (
                <div className="muted-text">
                  为防止剧透，完成作答后才会显示本题答案与深度解析。
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
