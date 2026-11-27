"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { DOMAINS, type UserProfileDTO } from "@/lib/types";
import type { BlindSpotSummary } from "@/lib/coach/blindspots";

export default function ProfilePage() {
  const [profile, setProfile] = useState<UserProfileDTO>({
    occupation: "",
    industry: "",
    familiarDomains: [],
    notes: "",
    onboarded: false,
  });
  const [blindSpots, setBlindSpots] = useState<BlindSpotSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/profile", { cache: "no-store" });
    const data = await res.json();
    if (data.profile) setProfile(data.profile);
    setBlindSpots(data.blindSpots ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleDomain = (key: string) => {
    setProfile((prev) => ({
      ...prev,
      familiarDomains: prev.familiarDomains.includes(key)
        ? prev.familiarDomains.filter((k) => k !== key)
        : [...prev.familiarDomains, key],
    }));
  };

  const handleSaveProfile = async () => {
    setSaving(true);
    setSavedMsg("");
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...profile, onboarded: true }),
      });
      if (res.ok) setSavedMsg("个人背景与熟悉领域已保存。");
    } finally {
      setSaving(false);
    }
  };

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

  return (
    <div className="page-shell">
      <div className="page-header">
        <div>
          <h1 className="page-title">思维盲区档案与个人背景</h1>
          <p className="page-desc">
            最近 5 次训练中出现 2 次及以上的局限自动进入「活跃盲区」，Top 3 会注入下次训练的教练提示词。你可以对每条证据标记「同意」或「不同意」（不同意会降权，但保留证据供复盘）。
          </p>
        </div>
      </div>

      {loading ? (
        <p className="muted-text">加载档案…</p>
      ) : (
        <div className="home-grid">
          {/* Left: Blind spots list */}
          <section className="panel">
            <h2 className="section-heading">
              已记录的思维局限（{blindSpots.length} 类）
            </h2>

            {blindSpots.length === 0 ? (
              <p className="muted-text">
                还没有记录到思维盲区。开始几次训练后，系统会基于你的回答原话自动沉淀到这里。
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {blindSpots.map((bs) => (
                  <div
                    key={bs.tag}
                    style={{
                      padding: "14px 16px",
                      background: "var(--bg-paper)",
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
                        gap: 8,
                        flexWrap: "wrap",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <strong style={{ fontSize: 15 }}>{bs.tag}</strong>
                        {bs.isActive && (
                          <span className="tag tag-alert">活跃盲区</span>
                        )}
                      </div>
                      <span className="muted-text">
                        活跃度 {bs.score} · 共 {bs.count} 条证据
                      </span>
                    </div>
                    <p className="muted-text" style={{ margin: "4px 0 10px" }}>
                      {bs.description}
                    </p>

                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {bs.evidences.map((ev) => (
                        <div
                          key={ev.id}
                          style={{
                            padding: "8px 10px",
                            background: "var(--bg-surface)",
                            borderRadius: "var(--radius-sm)",
                            border: "1px solid var(--border-hairline)",
                          }}
                        >
                          <div style={{ fontSize: 13 }}>“{ev.evidence}”</div>
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              marginTop: 6,
                              gap: 8,
                              flexWrap: "wrap",
                            }}
                          >
                            <Link
                              href={`/sessions/${ev.sessionId}`}
                              className="muted-text"
                              style={{ textDecoration: "underline" }}
                            >
                              查看对应训练
                            </Link>
                            <div style={{ display: "flex", gap: 6 }}>
                              <button
                                type="button"
                                className={`btn btn-sm ${
                                  ev.userVerdict === "agree"
                                    ? "btn-confirm"
                                    : "btn-secondary"
                                }`}
                                onClick={() =>
                                  handleVerdict(
                                    ev.id,
                                    ev.userVerdict === "agree" ? null : "agree"
                                  )
                                }
                              >
                                同意
                              </button>
                              <button
                                type="button"
                                className={`btn btn-sm ${
                                  ev.userVerdict === "disagree"
                                    ? "btn-alert-outline"
                                    : "btn-secondary"
                                }`}
                                onClick={() =>
                                  handleVerdict(
                                    ev.id,
                                    ev.userVerdict === "disagree"
                                      ? null
                                      : "disagree"
                                  )
                                }
                              >
                                不同意
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Right: Editable user background */}
          <section className="panel">
            <h2 className="section-heading">个人背景与熟悉领域</h2>
            {savedMsg && (
              <div className="confirm-banner" style={{ marginBottom: 14 }}>
                {savedMsg}
              </div>
            )}

            <div className="field">
              <label htmlFor="p-occ">职业 / 角色</label>
              <input
                id="p-occ"
                className="input"
                value={profile.occupation}
                onChange={(e) =>
                  setProfile({ ...profile, occupation: e.target.value })
                }
                placeholder="例如：产品经理、软件工程师、教师"
              />
            </div>

            <div className="field">
              <label htmlFor="p-ind">行业</label>
              <input
                id="p-ind"
                className="input"
                value={profile.industry}
                onChange={(e) =>
                  setProfile({ ...profile, industry: e.target.value })
                }
                placeholder="例如：消费电子、医疗器械、出版"
              />
            </div>

            <div className="field">
              <label>熟悉的领域（随机抽题会自动排除）</label>
              <div className="domain-chips">
                {DOMAINS.map((d) => {
                  const selected = profile.familiarDomains.includes(d.key);
                  return (
                    <button
                      key={d.key}
                      type="button"
                      className={`domain-chip${selected ? " selected" : ""}`}
                      onClick={() => toggleDomain(d.key)}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="field">
              <label htmlFor="p-notes">备注</label>
              <textarea
                id="p-notes"
                className="textarea"
                value={profile.notes}
                onChange={(e) =>
                  setProfile({ ...profile, notes: e.target.value })
                }
                placeholder="希望教练重点留意的思维惯性"
              />
            </div>

            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSaveProfile}
              disabled={saving}
            >
              {saving ? "保存中…" : "保存背景档案"}
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
