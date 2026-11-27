"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { SessionDetailDTO } from "@/lib/coach/engine";
import { getStageDef } from "@/lib/coach/stages";
import { StageRail } from "./StageRail";
import { PhenomenonCard } from "./PhenomenonCard";
import { SessionLedger } from "./SessionLedger";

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

export function TrainWorkspace({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const [session, setSession] = useState<SessionDetailDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [streamingCoach, setStreamingCoach] = useState<string | null>(null);
  const [advancing, setAdvancing] = useState(false);
  const [pausing, setPausing] = useState(false);
  const [mobileLedgerOpen, setMobileLedgerOpen] = useState(false);
  const [skipModalOpen, setSkipModalOpen] = useState(false);
  const [skipReason, setSkipReason] = useState("");
  const [notice, setNotice] = useState("");

  const bottomRef = useRef<HTMLDivElement>(null);

  const loadSession = useCallback(async () => {
    try {
      const res = await fetch(`/api/sessions/${sessionId}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "无法加载训练会话");
        return;
      }
      setSession(data);
    } catch {
      setError("网络错误，无法加载会话。");
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [session?.messages.length, streamingCoach]);

  const handleSubmitTurn = async () => {
    if (!session || sending || advancing) return;
    const text = draft.trim();
    if (!text) return;

    setError("");
    setNotice("");
    setSending(true);
    setDraft("");

    // Optimistic append user message
    const tempUserId = `temp-user-${Date.now()}`;
    setSession((prev) =>
      prev
        ? {
            ...prev,
            status: "active",
            messages: [
              ...prev.messages,
              {
                id: tempUserId,
                stage: prev.stage,
                role: "user",
                content: text,
                createdAt: Date.now(),
              },
            ],
          }
        : prev
    );
    setStreamingCoach("");

    try {
      const res = await fetch(`/api/sessions/${sessionId}/turn`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: text }),
      });

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "发送失败");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let coachText = "";

      const processBlock = (block: string) => {
        const lines = block.split("\n");
        let eventType = "message";
        let dataStr = "";
        for (const line of lines) {
          if (line.startsWith("event:")) {
            eventType = line.slice(6).trim();
          } else if (line.startsWith("data:")) {
            dataStr += line.slice(5).trim();
          }
        }
        if (!dataStr) return;
        const payload = JSON.parse(dataStr);

        if (eventType === "delta") {
          coachText += payload.text ?? "";
          setStreamingCoach(coachText);
        } else if (eventType === "replace") {
          coachText = payload.text ?? coachText;
          setStreamingCoach(coachText);
        } else if (eventType === "error") {
          throw new Error(payload.message || "教练处理失败");
        } else if (eventType === "meta") {
          setStreamingCoach(null);
          if (payload.observerWarning) {
            setError(payload.observerWarning);
          }
          setSession((prev) => {
            if (!prev) return prev;
            const msgs = prev.messages.map((m) =>
              m.id === tempUserId ? { ...m, id: payload.userMessageId } : m
            );
            msgs.push({
              id: payload.coachMessageId,
              stage: payload.stage,
              role: "coach",
              content: coachText,
              createdAt: Date.now(),
            });
            return {
              ...prev,
              stageReady: payload.stageReady,
              stageReadyReason: payload.stageReadyReason,
              stageGate: payload.stageGate,
              messages: msgs,
              ideas: [...prev.ideas, ...(payload.newIdeas ?? [])],
              blindSpots: [...(payload.newBlindSpots ?? []), ...prev.blindSpots],
              unverifiedAssumptions:
                payload.unverifiedAssumptions ?? prev.unverifiedAssumptions,
            };
          });
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";
        for (const part of parts) {
          if (part.trim()) processBlock(part);
        }
      }
      if (buffer.trim()) {
        processBlock(buffer);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "提交回答失败");
      setStreamingCoach(null);
      await loadSession();
    } finally {
      setSending(false);
    }
  };

  const handleAdvance = async (forceSkip: boolean = false) => {
    if (!session || advancing || sending) return;
    setAdvancing(true);
    setError("");
    setNotice("");

    try {
      const res = await fetch(`/api/sessions/${sessionId}/advance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          forceSkip,
          skipReason: forceSkip ? skipReason : "",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "无法推进到下一阶段");
        return;
      }
      setSkipModalOpen(false);
      setSkipReason("");
      setSession(data);

      if (data.status === "completed") {
        router.push(`/sessions/${sessionId}`);
      }
    } catch {
      setError("阶段切换失败，请重试。");
    } finally {
      setAdvancing(false);
    }
  };

  const handlePauseToggle = async () => {
    if (!session || pausing) return;
    setPausing(true);
    const nextStatus = session.status === "paused" ? "active" : "paused";
    try {
      const res = await fetch(`/api/sessions/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (res.ok) {
        setSession(data);
        setNotice(
          nextStatus === "paused"
            ? "已暂停本次训练，你的进度已保存，随时可在「训练台」或「历史复盘」继续。"
            : "已恢复训练。"
        );
      }
    } finally {
      setPausing(false);
    }
  };

  if (loading) {
    return (
      <div className="page-shell">
        <p className="muted-text">正在加载训练现场…</p>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="page-shell">
        <div className="alert-banner">{error || "未找到该训练会话。"}</div>
      </div>
    );
  }

  const currentStageDef = getStageDef(session.stage);
  const nextStageDef = session.stage < 8 ? getStageDef(session.stage + 1) : null;

  return (
    <div className="train-workspace">
      <StageRail
        currentStage={session.stage}
        skippedStages={session.skippedStages}
        status={session.status}
        onPauseToggle={handlePauseToggle}
        pausing={pausing}
      />

      <div className="train-main">
        {/* Top bar for mobile ledger toggle + stage objective */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            marginBottom: 12,
            flexWrap: "wrap",
          }}
        >
          <div style={{ fontSize: 13, color: "var(--ink-secondary)" }}>
            <strong>
              第 {currentStageDef.id} 阶段 · {currentStageDef.name}
            </strong>
            <span>：{currentStageDef.goal}</span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm mobile-ledger-toggle"
            onClick={() => setMobileLedgerOpen(true)}
          >
            本场记录（{session.ideas.length} 构想 / {session.blindSpots.length} 盲区）
          </button>
        </div>

        <PhenomenonCard phenomenon={session.phenomenon} />

        {notice && (
          <div className="confirm-banner" style={{ marginBottom: 16 }}>
            {notice}
          </div>
        )}

        {error && (
          <div className="alert-banner" style={{ marginBottom: 16 }}>
            {error}
          </div>
        )}

        {session.status === "completed" && (
          <div
            className="confirm-banner"
            style={{
              marginBottom: 20,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              flexWrap: "wrap",
            }}
          >
            <span>本次 8 阶段训练已完成，隐藏底牌与五维评估已生成。</span>
            <button
              type="button"
              className="btn btn-confirm btn-sm"
              onClick={() => router.push(`/sessions/${session.id}`)}
            >
              查看复盘报告
            </button>
          </div>
        )}

        {/* Dialogue Stream */}
        <div className="dialogue-stream" role="log" aria-live="polite">
          {session.messages.map((msg, idx) => {
            const prev = session.messages[idx - 1];
            const showStageDivider = !prev || prev.stage !== msg.stage;
            const stageInfo = getStageDef(msg.stage);

            return (
              <div key={msg.id}>
                {showStageDivider && (
                  <div className="stage-divider">
                    <span
                      className="stage-swatch"
                      style={{ backgroundColor: STRATA_COLORS[msg.stage] }}
                    />
                    <span>
                      第 {stageInfo.id} 层 · {stageInfo.name}
                    </span>
                  </div>
                )}

                <article className={`turn-entry ${msg.role}`}>
                  <div className="turn-speaker">
                    <span>{msg.role === "coach" ? "教练" : "你的思考"}</span>
                  </div>
                  <div className="turn-body">{msg.content}</div>
                </article>
              </div>
            );
          })}

          {streamingCoach !== null && (
            <article className="turn-entry coach">
              <div className="turn-speaker">
                <span>教练</span>
                <span className="muted-text">思考追问中…</span>
              </div>
              <div className="turn-body">{streamingCoach || "…"}</div>
            </article>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Stage Gate Banner */}
        {session.status !== "completed" && session.stage < 8 && (
          <div style={{ maxWidth: "72ch", marginBottom: 14 }}>
            {session.stageGate.canAdvance ? (
              <div
                className="confirm-banner"
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 14,
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <strong>本阶段已达标</strong>
                  <div style={{ fontSize: 13, marginTop: 2 }}>
                    {session.stageGate.reason}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-confirm"
                  onClick={() => handleAdvance(false)}
                  disabled={advancing || sending}
                >
                  {advancing
                    ? session.stage === 7
                      ? "生成五维评估与验证任务…"
                      : "切换中…"
                    : session.stage === 7
                      ? "完成训练并生成五维评估"
                      : `进入第 ${nextStageDef?.id} 阶段：${nextStageDef?.name}`}
                </button>
              </div>
            ) : (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  padding: "8px 12px",
                  background: "var(--bg-well)",
                  borderRadius: "var(--radius-sm)",
                  fontSize: 13,
                  color: "var(--ink-secondary)",
                  flexWrap: "wrap",
                }}
              >
                <span>
                  推进条件：{session.stageGate.missingRequirements[0] || currentStageDef.exitCriteria}
                </span>
                {currentStageDef.allowManualAdvance && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setSkipModalOpen(true)}
                    disabled={advancing || sending}
                  >
                    我想跳过本阶段
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Skip confirmation box */}
        {skipModalOpen && (
          <div
            className="panel"
            style={{
              maxWidth: "72ch",
              marginBottom: 16,
              borderColor: "var(--alert-border)",
            }}
          >
            <h3 style={{ margin: "0 0 8px", fontSize: 15, color: "var(--alert-ink)" }}>
              教练追问：确定要跳过「{currentStageDef.name}」吗？
            </h3>
            <p className="muted-text" style={{ margin: "0 0 10px" }}>
              当前尚未满足本阶段标准（{session.stageGate.missingRequirements.join(" ")}）。
              如果你坚持跳过，请写下原因；该跳过记录会作为「回避困难」信号存入盲区档案，方便后续复盘。
            </p>
            <div className="field" style={{ marginBottom: 12 }}>
              <input
                className="input"
                placeholder="例如：对这个方向暂时没有思路，想先往后推演"
                value={skipReason}
                onChange={(e) => setSkipReason(e.target.value)}
              />
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button
                type="button"
                className="btn btn-alert-outline btn-sm"
                onClick={() => handleAdvance(true)}
                disabled={advancing}
              >
                {advancing ? "跳过中…" : "确认跳过并记录"}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSkipModalOpen(false)}
                disabled={advancing}
              >
                继续留在当前阶段
              </button>
            </div>
          </div>
        )}

        {/* Answer Composer */}
        {session.status !== "completed" && (
          <div className="answer-composer">
            <textarea
              aria-label="写下你的思考"
              placeholder={
                session.stage === 4
                  ? "写下你独立想到的跨领域应用构想（可分条列出，尽量说明迁移的底层机制，别只写 AI 或软件）…"
                  : "写下你的独立判断与分析，尽量具体…"
              }
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  handleSubmitTurn();
                }
              }}
              disabled={sending || advancing}
            />
            <div className="answer-composer-footer">
              <span className="muted-text">⌘ + Enter 提交 · 每次只聚焦一个问题</span>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSubmitTurn}
                disabled={sending || advancing || !draft.trim()}
              >
                {sending ? "教练回应中…" : "提交思考"}
              </button>
            </div>
          </div>
        )}
      </div>

      <SessionLedger
        ideas={session.ideas}
        unverifiedAssumptions={session.unverifiedAssumptions}
        blindSpots={session.blindSpots}
        mobileOpen={mobileLedgerOpen}
        onCloseMobile={() => setMobileLedgerOpen(false)}
      />
    </div>
  );
}
