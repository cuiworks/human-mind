"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getStageDef } from "@/lib/coach/stages";

interface SessionRow {
  id: string;
  stage: number;
  status: string;
  startedAt: number;
  updatedAt: number;
  completedAt: number | null;
  phenomenonTitle: string;
  domainLabel: string;
  avgScore: number | null;
}

function fmtDate(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes()
  ).padStart(2, "0")}`;
}

export default function SessionsPage() {
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    fetch("/api/sessions", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setSessions(d.sessions ?? []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleDelete = async (id: string) => {
    if (!confirm("确定删除这次训练记录及其相关评估与任务？")) return;
    await fetch(`/api/sessions/${id}`, { method: "DELETE" });
    load();
  };

  return (
    <div className="page-shell">
      <div className="page-header">
        <div>
          <h1 className="page-title">历史训练与复盘</h1>
          <p className="page-desc">
            查看所有已完成的复盘报告与导出记录，或继续中途暂停的训练。
          </p>
        </div>
        <Link href="/" className="btn btn-primary btn-sm">
          新建训练
        </Link>
      </div>

      {loading ? (
        <p className="muted-text">加载中…</p>
      ) : sessions.length === 0 ? (
        <div className="panel">
          <p style={{ margin: "0 0 12px" }}>还没有任何训练记录。</p>
          <Link href="/" className="btn btn-primary btn-sm">
            去抽取第一个陌生现象
          </Link>
        </div>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>现象</th>
              <th>领域</th>
              <th>进度</th>
              <th>均分</th>
              <th>更新时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {sessions.map((s) => {
              const stageDef = getStageDef(s.stage);
              const done = s.status === "completed";
              return (
                <tr key={s.id}>
                  <td style={{ fontWeight: 500 }}>{s.phenomenonTitle}</td>
                  <td>
                    <span className="tag">{s.domainLabel}</span>
                  </td>
                  <td>
                    {done ? (
                      <span className="tag tag-confirm">已完成</span>
                    ) : (
                      <span className="tag">
                        第 {s.stage} 阶段 · {stageDef.shortName}
                        {s.status === "paused" ? "（暂停）" : ""}
                      </span>
                    )}
                  </td>
                  <td>{s.avgScore !== null ? `${s.avgScore} / 10` : "—"}</td>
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
                          href={`/train/${s.id}`}
                          className="btn btn-primary btn-sm"
                        >
                          继续训练
                        </Link>
                      )}
                      <a
                        href={`/api/sessions/${s.id}/export`}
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
