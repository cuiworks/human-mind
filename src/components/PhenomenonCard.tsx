"use client";

import { useState } from "react";
import type { PublicPhenomenon } from "@/lib/types";

interface PhenomenonCardProps {
  phenomenon: PublicPhenomenon;
  defaultCollapsed?: boolean;
}

export function PhenomenonCard({
  phenomenon,
  defaultCollapsed = false,
}: PhenomenonCardProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  return (
    <section className="phenomenon-card" aria-label="现象公开背景">
      <div className="phenomenon-header">
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span className="tag">{phenomenon.domainLabel}</span>
            {phenomenon.source === "generated" && (
              <span className="tag">模型生成 · 建议自行核实</span>
            )}
          </div>
          <h1 className="phenomenon-title">{phenomenon.title}</h1>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => setCollapsed((v) => !v)}
          aria-expanded={!collapsed}
        >
          {collapsed ? "展开背景" : "收起"}
        </button>
      </div>

      {!collapsed && (
        <>
          <p className="phenomenon-body">{phenomenon.background}</p>
          {phenomenon.verifyHints.length > 0 && (
            <div style={{ marginTop: 10, fontSize: 12, color: "var(--ink-muted)" }}>
              可核实线索：{phenomenon.verifyHints.join("；")}
            </div>
          )}
        </>
      )}
    </section>
  );
}
