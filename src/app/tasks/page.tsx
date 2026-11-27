"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { ValidationTaskDTO } from "@/lib/types";

export default function TasksPage() {
  const [tasks, setTasks] = useState<ValidationTaskDTO[]>([]);
  const [filter, setFilter] = useState<"all" | "pending" | "completed">("all");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const res = await fetch("/api/tasks", { cache: "no-store" });
    const data = await res.json();
    const list: ValidationTaskDTO[] = data.tasks ?? [];
    setTasks(list);
    setDrafts((prev) => {
      const next = { ...prev };
      for (const t of list) {
        if (next[t.id] === undefined) next[t.id] = t.findings;
      }
      return next;
    });
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (task: ValidationTaskDTO) => {
    setBusyId(task.id);
    setError("");
    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          findings: drafts[task.id] ?? "",
          status: (drafts[task.id] ?? "").trim() ? "completed" : "pending",
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        setError(d.error || "保存失败");
      }
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const handleReview = async (task: ValidationTaskDTO) => {
    const findings = (drafts[task.id] ?? "").trim();
    if (!findings) {
      setError("请先写下你的现实观察或访谈发现，再请求教练点评。");
      return;
    }
    setBusyId(task.id);
    setError("");
    try {
      const res = await fetch(`/api/tasks/${task.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ findings }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "生成教练点评失败");
        return;
      }
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const visible = tasks.filter((t) =>
    filter === "all" ? true : t.status === filter
  );

  return (
    <div className="page-shell">
      <div className="page-header">
        <div>
          <h1 className="page-title">现实验证任务</h1>
          <p className="page-desc">
            桌面推演只是起点。走进真实场景观察、访谈非同行用户，把一手发现回填到这里，请教练检验你原先的假设哪些成立、哪些被推翻。
          </p>
        </div>

        <div style={{ display: "flex", gap: 6 }}>
          {(["all", "pending", "completed"] as const).map((f) => (
            <button
              key={f}
              type="button"
              className={`btn btn-sm ${
                filter === f ? "btn-primary" : "btn-secondary"
              }`}
              onClick={() => setFilter(f)}
            >
              {f === "all" ? "全部" : f === "pending" ? "待执行" : "已完成"}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="alert-banner" style={{ marginBottom: 18 }}>
          {error}
        </div>
      )}

      {loading ? (
        <p className="muted-text">加载任务…</p>
      ) : visible.length === 0 ? (
        <div className="panel">
          <p style={{ margin: "0 0 12px" }}>
            {tasks.length === 0
              ? "完成一次 8 阶段训练后，系统会自动生成 2–3 条现实观察与用户访谈任务。"
              : "当前筛选条件下没有任务。"}
          </p>
          {tasks.length === 0 && (
            <Link href="/" className="btn btn-primary btn-sm">
              去开始训练
            </Link>
          )}
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {visible.map((task) => {
            const busy = busyId === task.id;
            return (
              <section key={task.id} className="panel">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: 12,
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <div style={{ display: "flex", gap: 8, marginBottom: 6 }}>
                      <span className="tag">
                        {task.type === "interview" ? "用户访谈" : "现实观察"}
                      </span>
                      <span
                        className={
                          task.status === "completed"
                            ? "tag tag-confirm"
                            : "tag"
                        }
                      >
                        {task.status === "completed" ? "已完成" : "待执行"}
                      </span>
                    </div>
                    <h2 className="section-heading" style={{ margin: 0 }}>
                      {task.title}
                    </h2>
                  </div>
                  {task.sessionTitle && (
                    <Link
                      href={`/sessions/${task.sessionId}`}
                      className="muted-text"
                      style={{ textDecoration: "underline" }}
                    >
                      关联训练：{task.sessionTitle}
                    </Link>
                  )}
                </div>

                <div style={{ marginTop: 12 }}>
                  <div className="muted-text" style={{ marginBottom: 4 }}>
                    执行步骤：
                  </div>
                  <ol style={{ margin: 0, paddingLeft: 20, lineHeight: 1.7 }}>
                    {task.steps.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ol>
                </div>

                {task.questions.length > 0 && (
                  <div
                    style={{
                      marginTop: 12,
                      padding: "10px 12px",
                      background: "var(--bg-paper)",
                      borderRadius: "var(--radius-sm)",
                    }}
                  >
                    <div className="muted-text" style={{ marginBottom: 4 }}>
                      建议访谈提纲（避免诱导式提问）：
                    </div>
                    <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14 }}>
                      {task.questions.map((q, idx) => (
                        <li key={idx}>{q}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="field" style={{ marginTop: 14, marginBottom: 12 }}>
                  <label htmlFor={`findings-${task.id}`}>我的现实观察 / 访谈发现</label>
                  <textarea
                    id={`findings-${task.id}`}
                    className="textarea"
                    placeholder="记下你观察到的具体行为、受访者原话，以及和原先假设不一致的地方…"
                    value={drafts[task.id] ?? ""}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [task.id]: e.target.value,
                      }))
                    }
                    disabled={busy}
                  />
                </div>

                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => handleReview(task)}
                    disabled={busy}
                  >
                    {busy ? "提交并请求教练点评…" : "提交发现并请教练点评"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleSave(task)}
                    disabled={busy}
                  >
                    仅保存草稿
                  </button>
                </div>

                {task.coachReview && (
                  <div
                    style={{
                      marginTop: 14,
                      padding: "12px 14px",
                      background: "var(--bg-paper)",
                      borderLeft: "3px solid var(--strata-7)",
                      borderRadius: "var(--radius-sm)",
                    }}
                  >
                    <div className="muted-text" style={{ marginBottom: 4 }}>
                      教练点评：
                    </div>
                    <div className="coach-text" style={{ fontSize: 15, whiteSpace: "pre-wrap" }}>
                      {task.coachReview}
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
