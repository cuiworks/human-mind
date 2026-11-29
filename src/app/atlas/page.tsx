"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { AtlasStatsDTO } from "@/lib/types";
import {
  AccuracyTrendChart,
  DisciplineCoverageChart,
} from "@/components/AtlasCharts";

export default function AtlasPage() {
  const router = useRouter();
  const [atlas, setAtlas] = useState<AtlasStatsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [launching, setLaunching] = useState(false);

  useEffect(() => {
    fetch("/api/atlas", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setAtlas(d.summary ? d : null))
      .finally(() => setLoading(false));
  }, []);

  const startDisciplineQuiz = async (disciplines: string[], count: number) => {
    setLaunching(true);
    try {
      const res = await fetch("/api/quizzes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "discipline",
          disciplines,
          count,
          difficulty: "mixed",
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

  return (
    <div className="page-shell">
      <div className="page-header">
        <div>
          <h1 className="page-title">跨学科知识版图</h1>
          <p className="page-desc">
            纵览自然科学、生命科学、形式科学、社会科学与人文学科共 12 个领域的覆盖进度，精准定位你的认知盲区学科。
          </p>
        </div>
        {atlas && atlas.recommendedDisciplines.length > 0 && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={launching}
            onClick={() =>
              startDisciplineQuiz(
                atlas.recommendedDisciplines.map((d) => d.key),
                5
              )
            }
          >
            {launching ? "准备题目中…" : "一键开拓盲区学科（5 题）"}
          </button>
        )}
      </div>

      {loading || !atlas ? (
        <p className="muted-text">加载学科版图数据…</p>
      ) : (
        <>
          {/* Summary KPI Row */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
              gap: 14,
              marginBottom: 24,
            }}
          >
            <div className="panel panel-tight">
              <div className="muted-text">已点亮学科</div>
              <div style={{ fontSize: 26, fontWeight: 700, marginTop: 4 }}>
                {atlas.summary.litDisciplines} / {atlas.summary.totalDisciplines}
              </div>
            </div>
            <div className="panel panel-tight">
              <div className="muted-text">已解锁核心概念</div>
              <div style={{ fontSize: 26, fontWeight: 700, marginTop: 4 }}>
                {atlas.summary.exploredConcepts} / {atlas.summary.totalQuestionsInBank}
              </div>
            </div>
            <div className="panel panel-tight">
              <div className="muted-text">已标记掌握</div>
              <div
                style={{
                  fontSize: 26,
                  fontWeight: 700,
                  marginTop: 4,
                  color: "var(--confirm-ink)",
                }}
              >
                {atlas.summary.masteredConcepts}
              </div>
            </div>
            <div className="panel panel-tight">
              <div className="muted-text">总答题正确率</div>
              <div style={{ fontSize: 26, fontWeight: 700, marginTop: 4 }}>
                {atlas.summary.overallAccuracy !== null
                  ? `${atlas.summary.overallAccuracy}%`
                  : "—"}
              </div>
            </div>
          </div>

          {/* 12 Discipline Cards */}
          <section style={{ marginBottom: 26 }}>
            <h2 className="section-heading">12 学科探索进度</h2>
            <div className="atlas-grid">
              {atlas.disciplines.map((d) => {
                const pct =
                  d.totalInBank > 0
                    ? Math.round((d.exploredCount / d.totalInBank) * 100)
                    : 0;
                return (
                  <div key={d.key} className="atlas-card">
                    <div>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 8,
                          marginBottom: 6,
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                          <span
                            className="disc-dot"
                            style={{ background: d.color }}
                          />
                          <strong style={{ fontSize: 15 }}>{d.label}</strong>
                        </div>
                        <span className="tag" style={{ fontSize: 11 }}>
                          {d.group}
                        </span>
                      </div>

                      <div className="progress-track" style={{ margin: "8px 0" }}>
                        <div
                          className="progress-fill"
                          style={{ width: `${pct}%`, background: d.color }}
                        />
                      </div>

                      <div
                        className="muted-text"
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: 12,
                        }}
                      >
                        <span>
                          已解锁 {d.exploredCount}/{d.totalInBank}
                        </span>
                        <span>
                          {d.accuracy !== null ? `正确率 ${d.accuracy}%` : "尚未探索"}
                        </span>
                      </div>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        paddingTop: 6,
                        borderTop: "1px solid var(--border-hairline)",
                      }}
                    >
                      <span className="muted-text" style={{ fontSize: 12 }}>
                        {d.isFamiliar ? "标记熟悉" : `已掌握 ${d.masteredCount}`}
                      </span>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={launching}
                        onClick={() => startDisciplineQuiz([d.key], 3)}
                      >
                        练 3 题
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Charts */}
          <div className="two-col">
            <section className="panel">
              <h2 className="section-heading">各学科概念解锁分布</h2>
              <DisciplineCoverageChart disciplines={atlas.disciplines} />
            </section>

            <section className="panel">
              <h2 className="section-heading">历次测验正确率趋势</h2>
              <AccuracyTrendChart timeline={atlas.timeline} />
            </section>
          </div>
        </>
      )}
    </div>
  );
}
