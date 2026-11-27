"use client";

import { STAGES } from "@/lib/coach/stages";

const STRATA_COLORS: Record<number, string> = {
  1: "var(--strata-1)",
  2: "var(--strata-2)",
  3: "var(--strata-3)",
  4: "var(--strata-4)",
  5: "var(--strata-5)",
  6: "var(--strata-6)",
  7: "var(--strata-7)",
  8: "var(--strata-8)",
};

interface StageRailProps {
  currentStage: number;
  skippedStages: number[];
  status: "active" | "paused" | "completed";
  onPauseToggle?: () => void;
  pausing?: boolean;
}

export function StageRail({
  currentStage,
  skippedStages,
  status,
  onPauseToggle,
  pausing,
}: StageRailProps) {
  const skippedSet = new Set(skippedStages);
  const currentDef = STAGES.find((s) => s.id === currentStage) ?? STAGES[1];

  return (
    <>
      {/* Mobile top 8-segment bar */}
      <div className="mobile-strata-strip">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 6,
            fontSize: 13,
          }}
        >
          <strong>
            第 {currentStage} / 8 层：{currentDef.name}
          </strong>
          <span className="muted-text">{currentDef.subtitle}</span>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(8, 1fr)",
            gap: 4,
            height: 7,
          }}
          role="progressbar"
          aria-valuenow={currentStage}
          aria-valuemin={1}
          aria-valuemax={8}
        >
          {STAGES.map((s) => (
            <div
              key={s.id}
              style={{
                background: STRATA_COLORS[s.id],
                opacity: s.id <= currentStage ? 1 : 0.25,
                borderRadius: 2,
                outline: s.id === currentStage ? "1.5px solid var(--ink-primary)" : "none",
              }}
            />
          ))}
        </div>
      </div>

      {/* Desktop left vertical Strata Depth Rail */}
      <aside className="strata-rail" aria-label="训练深度轨">
        <div>
          <div
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: "var(--ink-muted)",
              marginBottom: 12,
              paddingLeft: 8,
            }}
          >
            思维深度轨 · {currentStage}/8
          </div>

          <ol className="strata-list">
            {STAGES.map((stage) => {
              const isPast = stage.id < currentStage || status === "completed";
              const isCurrent = stage.id === currentStage && status !== "completed";
              const isSkipped = skippedSet.has(stage.id);
              const cls = isCurrent
                ? "strata-item current"
                : isPast
                  ? "strata-item past"
                  : "strata-item future";

              return (
                <li key={stage.id} className={cls} aria-current={isCurrent ? "step" : undefined}>
                  <span
                    className="strata-bar"
                    style={{ backgroundColor: STRATA_COLORS[stage.id] }}
                  />
                  <div className="strata-meta">
                    <span className="strata-name">
                      <span>
                        {stage.id} {stage.shortName}
                      </span>
                      {isSkipped && (
                        <span
                          style={{
                            fontSize: 11,
                            color: "var(--alert-ink)",
                            fontWeight: 500,
                          }}
                        >
                          已跳
                        </span>
                      )}
                    </span>
                    <span className="strata-sub">
                      {isCurrent ? stage.subtitle : stage.name}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        {status !== "completed" && onPauseToggle && (
          <div style={{ paddingTop: 16, borderTop: "1px solid var(--border-hairline)" }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ width: "100%" }}
              onClick={onPauseToggle}
              disabled={pausing}
            >
              {status === "paused" ? "继续本次训练" : "暂停，稍后继续"}
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
