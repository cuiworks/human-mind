"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DOMAINS } from "@/lib/types";
import { getStageDef } from "@/lib/coach/stages";
import type { BlindSpotSummary } from "@/lib/coach/blindspots";

interface SessionItem {
  id: string;
  stage: number;
  status: string;
  startedAt: number;
  updatedAt: number;
  phenomenonTitle: string;
  domainLabel: string;
  avgScore: number | null;
}

interface SettingsSummary {
  hasApiKey: boolean;
  mockMode: boolean;
  model: string;
}

export default function HomePage() {
  const router = useRouter();
  const [selectedDomain, setSelectedDomain] = useState<string>("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [blindSpots, setBlindSpots] = useState<BlindSpotSummary[]>([]);
  const [familiarDomains, setFamiliarDomains] = useState<string[]>([]);
  const [onboarded, setOnboarded] = useState(true);
  const [settingsInfo, setSettingsInfo] = useState<SettingsSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/sessions", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/profile", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/settings", { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([sessData, profData, setData]) => {
        setSessions(sessData.sessions ?? []);
        setBlindSpots(profData.blindSpots ?? []);
        setFamiliarDomains(profData.profile?.familiarDomains ?? []);
        setOnboarded(Boolean(profData.profile?.onboarded));
        setSettingsInfo(setData);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleStart = async () => {
    setCreating(true);
    setError("");
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          domain: selectedDomain || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "无法启动训练");
        return;
      }
      router.push(`/train/${data.id}`);
    } catch {
      setError("创建训练失败，请检查模型配置或网络。");
    } finally {
      setCreating(false);
    }
  };

  const unfinished = sessions.filter((s) => s.status !== "completed");
  const completed = sessions.filter((s) => s.status === "completed");
  const topBlindSpots = blindSpots.slice(0, 3);
  const needsApiSetup =
    settingsInfo && !settingsInfo.hasApiKey && !settingsInfo.mockMode;

  return (
    <div className="page-shell">
      <div className="page-header">
        <div>
          <h1 className="page-title">从陌生现象下钻，拆解机制并跨界迁移</h1>
          <p className="page-desc">
            每次训练穿越 8 层深度：不提前剧透答案，每次只追问一个问题，强制检验假设、切换陌生视角并推演二三阶连锁反应。
          </p>
        </div>
        {!onboarded && !loading && (
          <Link href="/onboarding" className="btn btn-secondary btn-sm">
            填写背景档案（避开熟悉领域）
          </Link>
        )}
      </div>

      {needsApiSetup && (
        <div
          className="alert-banner"
          style={{
            marginBottom: 22,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <span>
            尚未配置大模型 API Key。请前往设置填写 OpenAI 兼容接口（DeepSeek / 豆包 / 通义 / OpenAI），或开启离线演示模式。
          </span>
          <Link href="/settings" className="btn btn-primary btn-sm">
            前往模型设置
          </Link>
        </div>
      )}

      {error && (
        <div className="alert-banner" style={{ marginBottom: 20 }}>
          {error}
        </div>
      )}

      <div className="home-grid">
        {/* Left: Launch & Resume */}
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <section className="panel">
            <h2 className="section-heading">开始一次新训练</h2>
            <p className="muted-text" style={{ margin: "0 0 10px" }}>
              默认完全随机抽取你不熟悉的领域（虚线标签为你在档案中标记的熟悉领域，随机时会自动避开）。
            </p>

            <div className="domain-chips" role="group" aria-label="选择现象领域">
              <button
                type="button"
                className={`domain-chip${selectedDomain === "" ? " selected" : ""}`}
                onClick={() => setSelectedDomain("")}
              >
                随机抽取陌生领域
              </button>
              {DOMAINS.map((d) => {
                const isFam = familiarDomains.includes(d.key);
                return (
                  <button
                    key={d.key}
                    type="button"
                    className={`domain-chip${
                      selectedDomain === d.key ? " selected" : ""
                    }${isFam ? " familiar" : ""}`}
                    onClick={() => setSelectedDomain(d.key)}
                    title={isFam ? "你标记为熟悉的领域" : undefined}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleStart}
                disabled={creating}
              >
                {creating ? "抽取现象并准备开场提问…" : "开始 8 阶段训练"}
              </button>
              {settingsInfo?.mockMode && (
                <span className="tag">离线演示模式（Mock）</span>
              )}
              {settingsInfo && !settingsInfo.mockMode && settingsInfo.hasApiKey && (
                <span className="muted-text">当前模型：{settingsInfo.model}</span>
              )}
            </div>
          </section>

          {/* Unfinished sessions */}
          {unfinished.length > 0 && (
            <section className="panel">
              <h2 className="section-heading">继续未完成的训练</h2>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {unfinished.slice(0, 4).map((s) => {
                  const stageDef = getStageDef(s.stage);
                  return (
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
                        <div style={{ fontWeight: 600 }}>{s.phenomenonTitle}</div>
                        <div className="muted-text" style={{ marginTop: 2 }}>
                          {s.domainLabel} · 停在第 {s.stage} 阶段（{stageDef.name}）
                          {s.status === "paused" ? " · 已暂停" : ""}
                        </div>
                      </div>
                      <Link href={`/train/${s.id}`} className="btn btn-secondary btn-sm">
                        继续思考
                      </Link>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Right: Active Blind Spots & Recent Scores */}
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
                重点关注的思维盲区
              </h2>
              <Link href="/profile" className="muted-text">
                全部档案
              </Link>
            </div>
            {topBlindSpots.length === 0 ? (
              <p className="muted-text" style={{ margin: 0 }}>
                完成首次训练后，系统会在这里归纳你反复出现的思维局限，并在后续训练里针对性挑战它们。
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {topBlindSpots.map((bs) => (
                  <div
                    key={bs.tag}
                    style={{
                      padding: "10px 12px",
                      background: bs.isActive ? "var(--alert-bg)" : "var(--bg-paper)",
                      borderLeft: `3px solid ${
                        bs.isActive ? "var(--alert-ink)" : "var(--border-strong)"
                      }`,
                      borderRadius: "var(--radius-sm)",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <strong
                        style={{
                          fontSize: 14,
                          color: bs.isActive ? "var(--alert-ink)" : "var(--ink-primary)",
                        }}
                      >
                        {bs.tag}
                      </strong>
                      <span className="muted-text">
                        {bs.isActive ? "活跃盲区" : `已出现 ${bs.count} 次`}
                      </span>
                    </div>
                    {bs.evidences[0] && (
                      <p className="muted-text" style={{ margin: "4px 0 0" }}>
                        最近证据：“{bs.evidences[0].evidence}”
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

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
                最近训练评分
              </h2>
              <Link href="/growth" className="muted-text">
                成长曲线
              </Link>
            </div>
            {completed.length === 0 ? (
              <p className="muted-text" style={{ margin: 0 }}>
                暂无已完成复盘的训练。走完 8 个阶段后即可解锁隐藏底牌与五维评分。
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
                      padding: "8px 10px",
                      borderRadius: "var(--radius-sm)",
                      background: "var(--bg-paper)",
                    }}
                  >
                    <span style={{ fontSize: 14 }}>{s.phenomenonTitle}</span>
                    <strong style={{ color: "var(--accent-deep)" }}>
                      {s.avgScore !== null ? `${s.avgScore} 分` : "已复盘"}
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
