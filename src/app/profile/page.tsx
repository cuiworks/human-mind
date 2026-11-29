"use client";

import { useCallback, useEffect, useState } from "react";
import { DISCIPLINES, type UserProfileDTO } from "@/lib/types";

export default function ProfilePage() {
  const [profile, setProfile] = useState<UserProfileDTO>({
    occupation: "",
    industry: "",
    familiarDomains: [],
    notes: "",
    onboarded: false,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/profile", { cache: "no-store" });
    const data = await res.json();
    if (data.profile) setProfile(data.profile);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleDiscipline = (key: string) => {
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
      if (res.ok) {
        setSavedMsg("熟悉学科与探索偏好已保存！后续跨学科盲盒将优先推送陌生领域。");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-shell" style={{ maxWidth: 760 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">探索偏好与熟悉学科档案</h1>
          <p className="page-desc">
            标记你已经比较熟悉的专业或学科后，「跨学科盲盒」会自动降低它们的权重，把更多探索机会留给尚未涉足的陌生领域，帮你最大化开阔眼界。
          </p>
        </div>
      </div>

      {loading ? (
        <p className="muted-text">加载档案…</p>
      ) : (
        <section className="panel">
          {savedMsg && (
            <div className="confirm-banner" style={{ marginBottom: 16 }}>
              {savedMsg}
            </div>
          )}

          <div className="field">
            <label>已熟悉的学科（盲盒模式自动优先避开）</label>
            <div className="domain-chips">
              {DISCIPLINES.map((d) => {
                const selected = profile.familiarDomains.includes(d.key);
                return (
                  <button
                    key={d.key}
                    type="button"
                    className={`domain-chip${selected ? " selected" : ""}`}
                    onClick={() => toggleDiscipline(d.key)}
                  >
                    <span
                      className="disc-dot"
                      style={{
                        background: selected ? "#f4f6f8" : d.color,
                      }}
                    />
                    <span>{d.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="two-col">
            <div className="field">
              <label htmlFor="p-occ">当前职业 / 专业背景（可选）</label>
              <input
                id="p-occ"
                className="input"
                value={profile.occupation}
                onChange={(e) =>
                  setProfile({ ...profile, occupation: e.target.value })
                }
                placeholder="例如：软件工程师、产品经理、金融分析师"
              />
            </div>

            <div className="field">
              <label htmlFor="p-ind">所在行业（可选）</label>
              <input
                id="p-ind"
                className="input"
                value={profile.industry}
                onChange={(e) =>
                  setProfile({ ...profile, industry: e.target.value })
                }
                placeholder="例如：互联网、医疗、教育、制造"
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="p-notes">最想拓宽的知识方向备注（可选）</label>
            <textarea
              id="p-notes"
              className="textarea"
              value={profile.notes}
              onChange={(e) =>
                setProfile({ ...profile, notes: e.target.value })
              }
              placeholder="例如：想系统补齐物理学、科学哲学、社会学和演化生物学的基础框架"
            />
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSaveProfile}
            disabled={saving}
          >
            {saving ? "保存中…" : "保存探索偏好"}
          </button>
        </section>
      )}
    </div>
  );
}
