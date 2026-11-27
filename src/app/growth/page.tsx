"use client";

import { useEffect, useState } from "react";
import {
  BlindSpotBarChart,
  GrowthScoreChart,
  type BlindSpotTrendItem,
  type TimelinePoint,
} from "@/components/GrowthChart";

interface GrowthStats {
  completedSessions: number;
  totalSessions: number;
  totalTasks: number;
  completedTasks: number;
}

export default function GrowthPage() {
  const [timeline, setTimeline] = useState<TimelinePoint[]>([]);
  const [blindSpotTrend, setBlindSpotTrend] = useState<BlindSpotTrendItem[]>([]);
  const [stats, setStats] = useState<GrowthStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/growth", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setTimeline(d.timeline ?? []);
        setBlindSpotTrend(d.blindSpotTrend ?? []);
        setStats(d.stats ?? null);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="page-shell">
      <div className="page-header">
        <div>
          <h1 className="page-title">五维能力与盲区演变</h1>
          <p className="page-desc">
            追踪认知广度、抽象能力、连接能力、创新程度与需求真实性随训练次数的变化，以及高频思维盲区的消长。
          </p>
        </div>
      </div>

      {loading ? (
        <p className="muted-text">加载统计数据…</p>
      ) : (
        <>
          {stats && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: 14,
                marginBottom: 24,
              }}
            >
              <div className="panel panel-tight">
                <div className="muted-text">已完成训练</div>
                <div style={{ fontSize: 26, fontWeight: 700, marginTop: 4 }}>
                  {stats.completedSessions} / {stats.totalSessions}
                </div>
              </div>
              <div className="panel panel-tight">
                <div className="muted-text">现实验证任务完成</div>
                <div style={{ fontSize: 26, fontWeight: 700, marginTop: 4 }}>
                  {stats.completedTasks} / {stats.totalTasks}
                </div>
              </div>
              <div className="panel panel-tight">
                <div className="muted-text">最近一次五维均分</div>
                <div style={{ fontSize: 26, fontWeight: 700, marginTop: 4 }}>
                  {timeline.length > 0
                    ? `${timeline[timeline.length - 1].average} 分`
                    : "—"}
                </div>
              </div>
              <div className="panel panel-tight">
                <div className="muted-text">活跃盲区数</div>
                <div
                  style={{
                    fontSize: 26,
                    fontWeight: 700,
                    marginTop: 4,
                    color: "var(--alert-ink)",
                  }}
                >
                  {blindSpotTrend.filter((b) => b.isActive).length}
                </div>
              </div>
            </div>
          )}

          <section className="panel" style={{ marginBottom: 24 }}>
            <h2 className="section-heading">五维能力成长折线</h2>
            <GrowthScoreChart data={timeline} />
          </section>

          <section className="panel">
            <h2 className="section-heading">思维盲区累计触发频次</h2>
            <BlindSpotBarChart data={blindSpotTrend} />
          </section>
        </>
      )}
    </div>
  );
}
