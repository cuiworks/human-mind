"use client";

import type { BlindSpotObservationDTO, IdeaDTO } from "@/lib/types";

interface SessionLedgerProps {
  ideas: IdeaDTO[];
  unverifiedAssumptions: string[];
  blindSpots: BlindSpotObservationDTO[];
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function SessionLedger({
  ideas,
  unverifiedAssumptions,
  blindSpots,
  mobileOpen,
  onCloseMobile,
}: SessionLedgerProps) {
  const nonSoftwareCount = ideas.filter((i) => !i.isSoftwareOrAI).length;

  return (
    <aside
      className={`session-ledger${mobileOpen ? " mobile-open" : ""}`}
      aria-label="本场思维记录"
    >
      {mobileOpen && (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <strong>本场记录</strong>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onCloseMobile}>
            关闭
          </button>
        </div>
      )}

      {/* 1. Cross-domain Ideas */}
      <section>
        <h2 className="ledger-section-title">
          <span>我的跨界构想</span>
          <span className={ideas.length >= 3 && nonSoftwareCount > 0 ? "tag tag-confirm" : "tag"}>
            {ideas.length} / 3
          </span>
        </h2>
        {ideas.length === 0 ? (
          <p className="muted-text" style={{ margin: 0 }}>
            进入第 4 阶段后，你独立提出的跨领域构想会自动摘录到这里。
          </p>
        ) : (
          <>
            {nonSoftwareCount === 0 && (
              <div
                className="alert-banner"
                style={{ fontSize: 12, padding: "8px 10px", marginBottom: 8 }}
              >
                当前构想全偏软件/AI，至少需补 1 个非软件/实体场景构想。
              </div>
            )}
            <ul className="ledger-list">
              {ideas.map((idea) => (
                <li key={idea.id} className="ledger-item">
                  <div style={{ fontWeight: 600 }}>{idea.title}</div>
                  <div className="muted-text" style={{ marginTop: 3 }}>
                    {idea.targetDomain} ·{" "}
                    {idea.isSoftwareOrAI ? "偏软件/AI" : "非软件/实体"}
                  </div>
                  {idea.mechanismBorrowed && (
                    <div className="muted-text" style={{ marginTop: 2 }}>
                      迁移：{idea.mechanismBorrowed}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {/* 2. Unverified Assumptions */}
      <section>
        <h2 className="ledger-section-title">
          <span>待验证假设</span>
          <span className="tag">{unverifiedAssumptions.length}</span>
        </h2>
        {unverifiedAssumptions.length === 0 ? (
          <p className="muted-text" style={{ margin: 0 }}>
            当你把猜测当成事实时，系统会记录在此，提醒你做现实观察或访谈。
          </p>
        ) : (
          <ul className="ledger-list">
            {unverifiedAssumptions.map((a, idx) => (
              <li key={idx} className="ledger-item">
                {a}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 3. Blind Spots Triggered */}
      <section>
        <h2 className="ledger-section-title">
          <span>本场触发盲区</span>
          <span className={blindSpots.length > 0 ? "tag tag-alert" : "tag"}>
            {blindSpots.length}
          </span>
        </h2>
        {blindSpots.length === 0 ? (
          <p className="muted-text" style={{ margin: 0 }}>
            本场尚未触发明显思维盲区。
          </p>
        ) : (
          <ul className="ledger-list">
            {blindSpots.map((b) => (
              <li key={b.id} className="ledger-item blindspot">
                <div style={{ fontWeight: 600, color: "var(--alert-ink)" }}>
                  {b.tag}
                </div>
                <div style={{ fontSize: 12, color: "var(--ink-secondary)", marginTop: 3 }}>
                  “{b.evidence}”
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </aside>
  );
}
