"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DOMAINS } from "@/lib/types";

export default function OnboardingPage() {
  const router = useRouter();
  const [occupation, setOccupation] = useState("");
  const [industry, setIndustry] = useState("");
  const [familiarDomains, setFamiliarDomains] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/profile", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.profile) {
          setOccupation(d.profile.occupation ?? "");
          setIndustry(d.profile.industry ?? "");
          setFamiliarDomains(d.profile.familiarDomains ?? []);
          setNotes(d.profile.notes ?? "");
        }
      });
  }, []);

  const toggleDomain = (key: string) => {
    setFamiliarDomains((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSave = async (skip = false) => {
    setSaving(true);
    try {
      await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          skip
            ? { onboarded: true }
            : { occupation, industry, familiarDomains, notes, onboarded: true }
        ),
      });
      router.push("/");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-shell" style={{ maxWidth: 680 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">建立你的个人背景档案</h1>
          <p className="page-desc">
            这份档案只保存在本地 SQLite 数据库。教练用它来做两件事：随机抽取你「不熟悉」的领域，以及在第 6 阶段故意挑与你反差大的社会角色视角。
          </p>
        </div>
      </div>

      <div className="panel">
        <div className="field">
          <label htmlFor="occ">当前职业 / 角色（可选）</label>
          <input
            id="occ"
            className="input"
            placeholder="例如：产品经理、机械工程师、独立店主、高校教师"
            value={occupation}
            onChange={(e) => setOccupation(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="ind">所处行业（可选）</label>
          <input
            id="ind"
            className="input"
            placeholder="例如：互联网教育、新能源制造、餐饮零售"
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
          />
        </div>

        <div className="field">
          <label>你已经比较熟悉的领域（随机抽题时会优先避开）</label>
          <div className="domain-chips">
            {DOMAINS.map((d) => {
              const selected = familiarDomains.includes(d.key);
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
          <label htmlFor="notes">你希望教练特别留意的习惯（可选）</label>
          <textarea
            id="notes"
            className="textarea"
            placeholder="例如：我容易从软件角度看问题，或者经常把一线城市白领当默认用户"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div style={{ display: "flex", gap: 12 }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => handleSave(false)}
            disabled={saving}
          >
            {saving ? "保存中…" : "保存并进入训练台"}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => handleSave(true)}
            disabled={saving}
          >
            暂时跳过
          </button>
        </div>
      </div>
    </div>
  );
}
