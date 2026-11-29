"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  OPTION_KEYS,
  type OptionKey,
  type QuizSessionDetailDTO,
} from "@/lib/types";

export function QuizWorkspace({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const [session, setSession] = useState<QuizSessionDetailDTO | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [pendingOption, setPendingOption] = useState<OptionKey | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [togglingNote, setTogglingNote] = useState(false);
  const [error, setError] = useState("");

  const loadSession = useCallback(async () => {
    try {
      const res = await fetch(`/api/quizzes/${sessionId}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "无法加载测验会话");
        return;
      }
      setSession(data);
      const firstUnanswered = (data as QuizSessionDetailDTO).items.findIndex(
        (i) => i.selectedOption === null
      );
      setActiveIndex(
        firstUnanswered !== -1 ? firstUnanswered : Math.max(0, data.items.length - 1)
      );
    } catch {
      setError("网络错误，无法加载测验。");
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const currentItem = session?.items[activeIndex] ?? null;
  const isAnswered = currentItem !== null && currentItem.selectedOption !== null;

  const handleSelectIndex = (idx: number) => {
    setActiveIndex(idx);
    setPendingOption(null);
    setError("");
  };

  const handleSubmitAnswer = useCallback(async () => {
    if (!session || !currentItem || isAnswered || !pendingOption || submitting) {
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`/api/quizzes/${sessionId}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId: currentItem.id,
          selectedOption: pendingOption,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "提交答案失败");
        return;
      }
      setSession(data.session);
      setPendingOption(null);
    } catch {
      setError("提交失败，请重试。");
    } finally {
      setSubmitting(false);
    }
  }, [session, currentItem, isAnswered, pendingOption, submitting, sessionId]);

  const handleNextOrFinish = useCallback(() => {
    if (!session) return;
    if (activeIndex < session.items.length - 1) {
      setActiveIndex(activeIndex + 1);
      setPendingOption(null);
      setError("");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else if (session.status === "completed") {
      router.push(`/sessions/${session.id}`);
    } else {
      const nextUnanswered = session.items.findIndex(
        (i) => i.selectedOption === null
      );
      if (nextUnanswered !== -1) {
        setActiveIndex(nextUnanswered);
        setPendingOption(null);
      } else {
        router.push(`/sessions/${session.id}`);
      }
    }
  }, [session, activeIndex, router]);

  // Keyboard shortcuts: A-D / 1-4 select, Enter submits or moves next, Left/Right navigate
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (!session || !currentItem) return;

      const key = e.key.toUpperCase();
      if (!isAnswered) {
        if (key === "1" || key === "A") setPendingOption("A");
        else if (key === "2" || key === "B") setPendingOption("B");
        else if (key === "3" || key === "C") setPendingOption("C");
        else if (key === "4" || key === "D") setPendingOption("D");
        else if (e.key === "Enter" && pendingOption) {
          e.preventDefault();
          handleSubmitAnswer();
        }
      } else if (e.key === "Enter") {
        e.preventDefault();
        handleNextOrFinish();
      }

      if (e.key === "ArrowLeft" && activeIndex > 0) {
        setActiveIndex((prev) => prev - 1);
        setPendingOption(null);
      } else if (
        e.key === "ArrowRight" &&
        activeIndex < session.items.length - 1
      ) {
        setActiveIndex((prev) => prev + 1);
        setPendingOption(null);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    session,
    currentItem,
    isAnswered,
    pendingOption,
    activeIndex,
    handleSubmitAnswer,
    handleNextOrFinish,
  ]);

  const handleToggleNote = async (patch: {
    bookmarked?: boolean;
    mastered?: boolean;
  }) => {
    if (!currentItem || togglingNote) return;
    setTogglingNote(true);
    try {
      const res = await fetch(`/api/concepts/${currentItem.questionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        const updated = await res.json();
        setSession((prev) =>
          prev
            ? {
                ...prev,
                items: prev.items.map((it) =>
                  it.questionId === currentItem.questionId
                    ? {
                        ...it,
                        bookmarked: updated.bookmarked,
                        mastered: updated.mastered,
                      }
                    : it
                ),
              }
            : prev
        );
      }
    } finally {
      setTogglingNote(false);
    }
  };

  if (loading) {
    return (
      <div className="page-shell">
        <p className="muted-text">正在准备题目…</p>
      </div>
    );
  }

  if (!session || !currentItem) {
    return (
      <div className="page-shell">
        <div className="alert-banner">{error || "未找到该测验会话。"}</div>
        <div style={{ marginTop: 16 }}>
          <Link href="/" className="btn btn-primary btn-sm">
            返回探索台
          </Link>
        </div>
      </div>
    );
  }

  const unlockedItems = session.items.filter((i) => i.selectedOption !== null);
  const allAnswered = session.answeredCount >= session.totalQuestions;

  return (
    <div>
      {/* Mobile Progress Strip */}
      <div className="mobile-quiz-strip">
        {session.items.map((it, idx) => {
          const badgeClass =
            it.isCorrect === true
              ? "correct"
              : it.isCorrect === false
                ? "wrong"
                : idx === activeIndex
                  ? "current"
                  : "";
          return (
            <button
              key={it.id}
              type="button"
              className={`btn btn-sm ${
                idx === activeIndex ? "btn-primary" : "btn-secondary"
              }`}
              onClick={() => handleSelectIndex(idx)}
            >
              <span>{idx + 1}</span>
              {badgeClass === "correct" && <span>✓</span>}
              {badgeClass === "wrong" && <span>✗</span>}
            </button>
          );
        })}
      </div>

      <div className="quiz-workspace">
        {/* Left: Question Progress Rail */}
        <aside className="quiz-rail" aria-label="题目进度">
          <div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 12,
                padding: "0 4px",
              }}
            >
              <strong style={{ fontSize: 13 }}>探索进度</strong>
              <span className="muted-text">
                {session.answeredCount}/{session.totalQuestions}
              </span>
            </div>

            <div className="progress-track" style={{ marginBottom: 14 }}>
              <div
                className="progress-fill"
                style={{
                  width: `${Math.round(
                    (session.answeredCount / Math.max(1, session.totalQuestions)) * 100
                  )}%`,
                  background: "var(--accent-deep)",
                }}
              />
            </div>

            <ul className="quiz-rail-list">
              {session.items.map((it, idx) => {
                const state =
                  it.isCorrect === true
                    ? "correct"
                    : it.isCorrect === false
                      ? "wrong"
                      : idx === activeIndex
                        ? "current"
                        : "";
                return (
                  <li key={it.id}>
                    <button
                      type="button"
                      className={`quiz-rail-btn${idx === activeIndex ? " current" : ""}`}
                      onClick={() => handleSelectIndex(idx)}
                    >
                      <span className={`quiz-rail-badge ${state}`}>
                        {it.isCorrect === true
                          ? "✓"
                          : it.isCorrect === false
                            ? "✗"
                            : idx + 1}
                      </span>
                      <span style={{ minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            fontSize: 13,
                            fontWeight: idx === activeIndex ? 600 : 500,
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {it.disciplineLabel}
                        </div>
                        <div
                          className="muted-text"
                          style={{
                            fontSize: 11,
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {it.selectedOption !== null
                            ? it.concept.split("（")[0]
                            : it.difficultyLabel}
                        </div>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div
            style={{
              borderTop: "1px solid var(--border-hairline)",
              paddingTop: 12,
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            {allAnswered ? (
              <Link
                href={`/sessions/${session.id}`}
                className="btn btn-confirm btn-sm"
                style={{ width: "100%" }}
              >
                查看本轮知识总结
              </Link>
            ) : (
              <Link
                href="/"
                className="btn btn-secondary btn-sm"
                style={{ width: "100%" }}
              >
                暂存并返回探索台
              </Link>
            )}
          </div>
        </aside>

        {/* Center: Active MCQ Card & Instant Knowledge Reveal */}
        <section className="quiz-main">
          <div className="quiz-card">
            {/* Meta Header */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 10,
                flexWrap: "wrap",
                marginBottom: 14,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <span className="tag" style={{ fontWeight: 600 }}>
                  <span
                    className="disc-dot"
                    style={{ background: currentItem.disciplineColor }}
                  />
                  {currentItem.disciplineLabel}
                </span>
                <span className="tag">{currentItem.disciplineGroup}</span>
                <span className="tag">{currentItem.difficultyLabel}</span>
                {currentItem.source === "generated" && (
                  <span className="tag tag-gold">AI 现场出题</span>
                )}
              </div>
              <span className="muted-text">
                第 {activeIndex + 1} / {session.totalQuestions} 题
                {session.accuracy !== null ? ` · 当前正确率 ${session.accuracy}%` : ""}
              </span>
            </div>

            {error && (
              <div className="alert-banner" style={{ marginBottom: 16 }}>
                {error}
              </div>
            )}

            {/* Scenario */}
            <div
              className="scenario-box"
              style={{ borderLeftColor: currentItem.disciplineColor }}
            >
              <div
                className="muted-text"
                style={{ marginBottom: 6, fontSize: 12, fontWeight: 600 }}
              >
                现象 / 思想实验引入
              </div>
              <p className="scenario-text">{currentItem.scenario}</p>
            </div>

            {/* Question Stem */}
            <h1 className="quiz-question-stem">{currentItem.question}</h1>

            {/* Multiple-Choice Options */}
            <div className="option-list" role="radiogroup" aria-label="选择答案">
              {currentItem.options.map((opt) => {
                const isSelected = isAnswered
                  ? currentItem.selectedOption === opt.key
                  : pendingOption === opt.key;
                const isCorrectOpt =
                  isAnswered && currentItem.correctOption === opt.key;
                const isWrongPick =
                  isAnswered && isSelected && !isCorrectOpt;
                const isDimmed =
                  isAnswered && !isCorrectOpt && !isSelected;

                const cls = [
                  "option-card",
                  !isAnswered && isSelected ? "selected" : "",
                  isCorrectOpt ? "correct" : "",
                  isWrongPick ? "wrong" : "",
                  isDimmed ? "dimmed" : "",
                ]
                  .filter(Boolean)
                  .join(" ");

                return (
                  <button
                    key={opt.key}
                    type="button"
                    className={cls}
                    disabled={isAnswered || submitting}
                    onClick={() => setPendingOption(opt.key)}
                    aria-checked={isSelected}
                    role="radio"
                  >
                    <span className="option-key">{opt.key}</span>
                    <span className="option-text">{opt.text}</span>
                    {isCorrectOpt && (
                      <span className="tag tag-confirm" style={{ flexShrink: 0 }}>
                        正确答案
                      </span>
                    )}
                    {isWrongPick && (
                      <span className="tag tag-alert" style={{ flexShrink: 0 }}>
                        你的选择
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Submit Bar (Before Answering) */}
            {!isAnswered && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <span className="muted-text">
                  快捷键：{OPTION_KEYS.join("/")} 或 1-4 选择，Enter 提交
                </span>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!pendingOption || submitting}
                  onClick={handleSubmitAnswer}
                >
                  {submitting
                    ? "判题并解锁解析…"
                    : pendingOption
                      ? `确认选择 ${pendingOption}`
                      : "请先选择一个选项"}
                </button>
              </div>
            )}

            {/* Instant Deep Knowledge Card Reveal (After Answering) */}
            {isAnswered && currentItem.explanation && (
              <div className="insight-reveal" aria-live="polite">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 12,
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <span
                      className={
                        currentItem.isCorrect
                          ? "tag tag-confirm"
                          : "tag tag-alert"
                      }
                      style={{ fontSize: 13, padding: "4px 10px" }}
                    >
                      {currentItem.isCorrect
                        ? "回答正确 · 概念已解锁"
                        : `选了 ${currentItem.selectedOption}，正确答案为 ${currentItem.correctOption} · 收获一个反直觉洞见`}
                    </span>
                  </div>

                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${
                        currentItem.bookmarked ? "btn-gold" : "btn-secondary"
                      }`}
                      disabled={togglingNote}
                      onClick={() =>
                        handleToggleNote({ bookmarked: !currentItem.bookmarked })
                      }
                    >
                      {currentItem.bookmarked ? "★ 已收藏" : "☆ 收藏概念"}
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${
                        currentItem.mastered ? "btn-confirm" : "btn-secondary"
                      }`}
                      disabled={togglingNote}
                      onClick={() =>
                        handleToggleNote({ mastered: !currentItem.mastered })
                      }
                    >
                      {currentItem.mastered ? "✓ 已掌握" : "标记已掌握"}
                    </button>
                  </div>
                </div>

                <h2
                  style={{
                    margin: "14px 0 0",
                    fontFamily: "var(--font-serif)",
                    fontSize: 20,
                    fontWeight: 600,
                  }}
                >
                  核心概念：{currentItem.concept}
                </h2>

                <div
                  className="insight-core-banner"
                  style={{ borderLeftColor: currentItem.disciplineColor }}
                >
                  {currentItem.explanation.coreInsight}
                </div>

                <div className="insight-grid">
                  <div className="insight-cell">
                    <h4>原理解构（为什么选 {currentItem.correctOption}）</h4>
                    <p>{currentItem.explanation.whyCorrect}</p>
                  </div>
                  <div className="insight-cell">
                    <h4>常见直觉误区</h4>
                    <p>{currentItem.explanation.misconceptions}</p>
                  </div>
                </div>

                <div className="cross-link-box">
                  <h4>跨学科联想 · 拓宽视野</h4>
                  <p>{currentItem.explanation.crossDisciplineLink}</p>
                </div>

                {currentItem.explanation.furtherReading.length > 0 && (
                  <div style={{ marginBottom: 18 }}>
                    <div className="muted-text" style={{ marginBottom: 6, fontWeight: 600 }}>
                      延伸阅读与学术线索：
                    </div>
                    <ul
                      style={{
                        margin: 0,
                        paddingLeft: 18,
                        fontSize: 13.5,
                        color: "var(--ink-secondary)",
                        lineHeight: 1.7,
                      }}
                    >
                      {currentItem.explanation.furtherReading.map((ref, idx) => (
                        <li key={idx}>{ref}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    paddingTop: 14,
                    borderTop: "1px solid var(--border-hairline)",
                    gap: 12,
                    flexWrap: "wrap",
                  }}
                >
                  <span className="muted-text">按 Enter 进入下一题，或 ← / → 切换回顾</span>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleNextOrFinish}
                  >
                    {activeIndex < session.items.length - 1
                      ? `下一题（${activeIndex + 2}/${session.totalQuestions}）→`
                      : allAnswered
                        ? "完成探索 · 查看本轮知识总结 →"
                        : "前往下一道未答题 →"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right: Unlocked Concepts Ledger */}
        <aside className="concept-ledger" aria-label="本轮已解锁概念">
          <div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 8,
              }}
            >
              <strong style={{ fontSize: 13 }}>本轮解锁概念</strong>
              <span className="muted-text">{unlockedItems.length} 个</span>
            </div>

            {unlockedItems.length === 0 ? (
              <p className="muted-text" style={{ margin: 0 }}>
                提交第一题的选项后，核心学术概念与一句话洞见会自动沉淀在这里。
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {unlockedItems.map((it) => (
                  <button
                    key={it.id}
                    type="button"
                    className="ledger-card"
                    style={{
                      borderLeftColor: it.disciplineColor,
                      textAlign: "left",
                      cursor: "pointer",
                      borderTop: "none",
                      borderRight: "none",
                      borderBottom: "none",
                    }}
                    onClick={() => handleSelectIndex(it.orderIndex)}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 6,
                        marginBottom: 4,
                      }}
                    >
                      <span className="muted-text" style={{ fontSize: 11 }}>
                        {it.disciplineLabel}
                      </span>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 600,
                          color: it.isCorrect
                            ? "var(--confirm-ink)"
                            : "var(--alert-ink)",
                        }}
                      >
                        {it.isCorrect ? "答对" : "纠偏"}
                      </span>
                    </div>
                    <div style={{ fontWeight: 600, lineHeight: 1.4 }}>
                      {it.concept.split("（")[0]}
                    </div>
                    {it.explanation?.coreInsight && (
                      <div
                        className="muted-text"
                        style={{
                          marginTop: 4,
                          fontSize: 12,
                          lineHeight: 1.45,
                        }}
                      >
                        {it.explanation.coreInsight}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
