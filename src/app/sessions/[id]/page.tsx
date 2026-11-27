"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import type { SessionDetailDTO } from "@/lib/coach/engine";
import type { FullPhenomenon } from "@/lib/types";
import { getStageDef } from "@/lib/coach/stages";
import { ScoreRadar } from "@/components/ScoreRadar";

const DIMENSION_LABELS: {
  key: "breadth" | "abstraction" | "connection" | "novelty" | "needAuthenticity";
  label: string;
}[] = [
  { key: "breadth", label: "认知广度" },
  { key: "abstraction", label: "抽象能力" },
  { key: "connection", label: "连接能力" },
  { key: "novelty", label: "创新程度" },
  { key: "needAuthenticity", label: "需求真实性" },
];

export default function SessionReviewPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [session, setSession] = useState<SessionDetailDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [showTranscript, setShowTranscript] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/sessions/${id}`, { cache: "no-store" });
    if (res.ok) {
      setSession(await res.json());
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleVerdict = async (
    obsId: string,
    verdict: "agree" | "disagree" | null
  ) => {
    await fetch(`/api/profile/blindspots/${obsId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ verdict }),
    });
    await load();
  };

  if (loading) {
    return (
      <div className="page-shell">
        <p className="muted-text">加载复盘报告…</p>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="page-shell">
        <div className="alert-banner">未找到该训练会话。</div>
      </div>
    );
  }

  const isCompleted = session.status === "completed";
  const hidden =
    isCompleted && "hidden" in session.phenomenon
      ? (session.phenomenon as FullPhenomenon).hidden
      : null;

  return (
    <div className="page-shell">
      <div className="page-header">
        <div>
          <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
            <span className="tag">{session.phenomenon.domainLabel}</span>
            <span className={isCompleted ? "tag tag-confirm" : "tag"}>
              {isCompleted ? "已完成复盘" : `进行中（第 ${session.stage} 阶段）`}
            </span>
          </div>
          <h1 className="page-title">{session.phenomenon.title}</h1>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {!isCompleted && (
            <Link href={`/train/${session.id}`} className="btn btn-primary btn-sm">
              返回继续训练
            </Link>
          )}
          <a
            href={`/api/sessions/${session.id}/export`}
            className="btn btn-secondary btn-sm"
          >
            导出 Markdown
          </a>
        </div>
      </div>

      {/* Public Background */}
      <section className="panel" style={{ marginBottom: 22 }}>
        <h2 className="section-heading">现象公开背景</h2>
        <p style={{ margin: 0, maxWidth: "70ch", lineHeight: 1.75 }}>
          {session.phenomenon.background}
        </p>
        {session.phenomenon.verifyHints.length > 0 && (
          <p className="muted-text" style={{ margin: "10px 0 0" }}>
            可核实线索：{session.phenomenon.verifyHints.join("；")}
          </p>
        )}
      </section>

      {/* Hidden Answer Card Reveal */}
      <section className="panel" style={{ marginBottom: 22 }}>
        <h2 className="section-heading">隐藏底牌揭晓</h2>
        {hidden ? (
          <div className="reveal-grid">
            <div className="reveal-cell">
              <h4>底层运行机制</h4>
              <p>{hidden.mechanism}</p>
            </div>
            <div className="reveal-cell">
              <h4>各方利益与激励</h4>
              <p>{hidden.stakeholders}</p>
            </div>
            <div className="reveal-cell">
              <h4>底层人性需求</h4>
              <p>{hidden.humanNeeds}</p>
            </div>
            <div className="reveal-cell">
              <h4>跨领域迁移机会</h4>
              <p>{hidden.opportunities}</p>
            </div>
          </div>
        ) : (
          <p className="muted-text" style={{ margin: 0 }}>
            为防剧透，隐藏底牌仅在走完第 8 阶段完成训练后揭晓。
          </p>
        )}
      </section>

      {/* Five-Dimension Evaluation */}
      {session.evaluation && (
        <section className="panel" style={{ marginBottom: 22 }}>
          <h2 className="section-heading">五维能力评估</h2>
          <div className="two-col" style={{ alignItems: "center" }}>
            <ScoreRadar scores={session.evaluation.scores} />
            <div>
              {DIMENSION_LABELS.map((dim) => (
                <div key={dim.key} className="score-row">
                  <strong>{dim.label}</strong>
                  <span className="score-num">
                    {session.evaluation!.scores[dim.key]}/10
                  </span>
                  <span style={{ fontSize: 14, color: "var(--ink-secondary)" }}>
                    {session.evaluation!.rationale[dim.key]}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              marginTop: 20,
              paddingTop: 16,
              borderTop: "1px solid var(--border-hairline)",
            }}
          >
            <h3 style={{ margin: "0 0 10px", fontSize: 15 }}>具体改进建议</h3>
            <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.8 }}>
              {session.evaluation.improvements.map((imp, i) => (
                <li key={i}>{imp}</li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Ideas & Blind Spots */}
      <div className="two-col" style={{ marginBottom: 22 }}>
        <section className="panel">
          <h2 className="section-heading">
            本场跨领域构想（{session.ideas.length}）
          </h2>
          {session.ideas.length === 0 ? (
            <p className="muted-text">本场未记录构想。</p>
          ) : (
            <ul className="ledger-list">
              {session.ideas.map((idea) => (
                <li key={idea.id} className="ledger-item">
                  <div style={{ fontWeight: 600 }}>{idea.title}</div>
                  <div className="muted-text" style={{ marginTop: 3 }}>
                    目标领域：{idea.targetDomain} ·{" "}
                    {idea.isSoftwareOrAI ? "偏软件/AI" : "非软件/实体"}
                  </div>
                  {idea.mechanismBorrowed && (
                    <div className="muted-text" style={{ marginTop: 2 }}>
                      迁移机制：{idea.mechanismBorrowed}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <h2 className="section-heading">
            本场盲区证据（{session.blindSpots.length}）
          </h2>
          {session.blindSpots.length === 0 ? (
            <p className="muted-text">本场未触发盲区信号。</p>
          ) : (
            <ul className="ledger-list">
              {session.blindSpots.map((bs) => (
                <li key={bs.id} className="ledger-item blindspot">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <strong style={{ color: "var(--alert-ink)" }}>{bs.tag}</strong>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        className={`btn btn-sm ${
                          bs.userVerdict === "agree"
                            ? "btn-confirm"
                            : "btn-secondary"
                        }`}
                        onClick={() =>
                          handleVerdict(
                            bs.id,
                            bs.userVerdict === "agree" ? null : "agree"
                          )
                        }
                      >
                        同意
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${
                          bs.userVerdict === "disagree"
                            ? "btn-alert-outline"
                            : "btn-secondary"
                        }`}
                        onClick={() =>
                          handleVerdict(
                            bs.id,
                            bs.userVerdict === "disagree" ? null : "disagree"
                          )
                        }
                      >
                        不同意
                      </button>
                    </div>
                  </div>
                  <div style={{ marginTop: 4, fontSize: 13 }}>
                    原话证据：“{bs.evidence}”
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Validation Tasks */}
      {session.tasks.length > 0 && (
        <section className="panel" style={{ marginBottom: 22 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 14,
            }}
          >
            <h2 className="section-heading" style={{ margin: 0 }}>
              生成的现实验证任务
            </h2>
            <Link href="/tasks" className="btn btn-secondary btn-sm">
              前往回填现实发现
            </Link>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {session.tasks.map((t) => (
              <div
                key={t.id}
                style={{
                  padding: "12px 14px",
                  background: "var(--bg-paper)",
                  borderRadius: "var(--radius-sm)",
                }}
              >
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <span className="tag">
                    {t.type === "interview" ? "用户访谈" : "现实观察"}
                  </span>
                  <span
                    className={
                      t.status === "completed" ? "tag tag-confirm" : "tag"
                    }
                  >
                    {t.status === "completed" ? "已回填" : "待执行"}
                  </span>
                  <strong>{t.title}</strong>
                </div>
                <ol style={{ margin: "8px 0 0", paddingLeft: 20, fontSize: 14 }}>
                  {t.steps.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ol>
                {t.coachReview && (
                  <div
                    style={{
                      marginTop: 10,
                      paddingTop: 8,
                      borderTop: "1px solid var(--border-hairline)",
                    }}
                  >
                    <div className="muted-text">教练对验证结果的点评：</div>
                    <p className="coach-text" style={{ margin: "4px 0 0", fontSize: 15 }}>
                      {t.coachReview}
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Full Transcript Toggle */}
      <section className="panel">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <h2 className="section-heading" style={{ margin: 0 }}>
            完整对话记录（{session.messages.length} 条）
          </h2>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setShowTranscript((v) => !v)}
          >
            {showTranscript ? "收起对话" : "展开完整对话"}
          </button>
        </div>

        {showTranscript && (
          <div className="dialogue-stream" style={{ marginTop: 18, marginBottom: 0 }}>
            {session.messages.map((m, idx) => {
              const prev = session.messages[idx - 1];
              const showDiv = !prev || prev.stage !== m.stage;
              const def = getStageDef(m.stage);
              return (
                <div key={m.id}>
                  {showDiv && (
                    <div className="stage-divider">
                      <span>
                        第 {def.id} 阶段 · {def.name}
                      </span>
                    </div>
                  )}
                  <article className={`turn-entry ${m.role}`}>
                    <div className="turn-speaker">
                      {m.role === "coach" ? "教练" : "你的思考"}
                    </div>
                    <div className="turn-body">{m.content}</div>
                  </article>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
