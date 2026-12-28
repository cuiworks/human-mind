"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { QuizMode, QuizSessionSummaryDTO } from "@/lib/types";

const MODE_LABELS: Record<QuizMode, string> = {
  explore: "跨学科盲盒",
  discipline: "学科深潜",
  review_wrong: "错题重练",
  review_saved: "收藏复习",
};

function fmtDate(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes()
  ).padStart(2, "0")}`;
}

export default function SessionsPage() {
  const [sessions, setSessions] = useState<QuizSessionSummaryDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    fetch("/api/quizzes", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setSessions(d.sessions ?? []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleDelete = async (id: string) => {
    if (!confirm("确定删除这次探索记录？（已解锁的概念本记录会保留）")) return;
    await fetch(`/api/quizzes/${id}`, { method: "DELETE" });
    load();
  };

  return (
    <div className="page-shell">
      <div className="page-header">
        <div>
          <h1 className="page-title">探索历史记录</h1>
          <p className="page-desc">
            回看每一轮选择题探索的知识复盘与导出笔记，或继续尚未答完的测验。
          </p>
        </div>
        <Link href="/" className="btn btn-primary btn-sm">
          新建探索
        </Link>
      </div>

      {loading ? (
        <p className="muted-text">加载中…</p>
      ) : sessions.length === 0 ? (
        <div className="panel">
          <p style={{ margin: "0 0 12px" }}>还没有任何探索记录。</p>
          <Link href="/" className="btn btn-primary btn-sm">
            前往探索台开启首轮选择题
          </Link>
        </div>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>模式</th>
              <th>涉及学科</th>
              <th>进度</th>
              <th>正确率</th>
              <th>时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {sessions.map((s) => {
              const done = s.status === "completed";
              return (
                <tr key={s.id}>
                  <td>
                    <span className="tag">{MODE_LABELS[s.mode] ?? s.mode}</span>
                  </td>
                  <td>
                    <div style={{ fontWeight: 500 }}>
                      {s.disciplineLabels.slice(0, 3).join(" · ")}
                      {s.disciplineLabels.length > 3
                        ? ` 等 ${s.disciplineLabels.length} 科`
                        : ""}
                    </div>
                    {s.previewConcepts.length > 0 && (
                      <div className="muted-text" style={{ fontSize: 12 }}>
                        {s.previewConcepts.join(" / ")}
                      </div>
                    )}
                  </td>
                  <td>
                    {done ? (
                      <span className="tag tag-confirm">
                        已完成（{s.totalQuestions} 题）
                      </span>
                    ) : (
                      <span className="tag">
                        已答 {s.answeredCount} / {s.totalQuestions}
                      </span>
                    )}
                  </td>
                  <td>
                    {s.accuracy !== null ? (
                      <strong>
                        {s.correctCount}/{s.answeredCount}（{s.accuracy}%）
                      </strong>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="muted-text">{fmtDate(s.updatedAt)}</td>
                  <td>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {done ? (
                        <Link
                          href={`/sessions/${s.id}`}
                          className="btn btn-secondary btn-sm"
                        >
                          查看复盘
                        </Link>
                      ) : (
                        <Link
                          href={`/quiz/${s.id}`}
                          className="btn btn-primary btn-sm"
                        >
                          继续作答
                        </Link>
                      )}
                      <a
                        href={`/api/quizzes/${s.id}/export`}
                        className="btn btn-ghost btn-sm"
                      >
                        导出 MD
                      </a>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleDelete(s.id)}
                      >
                        删除
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
