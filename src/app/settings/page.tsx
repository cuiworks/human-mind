"use client";

import { useEffect, useState } from "react";

const PRESETS = [
  {
    name: "DeepSeek",
    baseUrl: "https://api.deepseek.com/v1",
    model: "deepseek-chat",
  },
  {
    name: "火山方舟（豆包）",
    baseUrl: "https://ark.cn-beijing.volces.com/api/v3",
    model: "doubao-1-5-pro-32k-250115",
  },
  {
    name: "通义千问（百炼）",
    baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    model: "qwen-plus",
  },
  {
    name: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o",
  },
];

export default function SettingsPage() {
  const [baseUrl, setBaseUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [apiKeyMasked, setApiKeyMasked] = useState("");
  const [hasApiKey, setHasApiKey] = useState(false);
  const [model, setModel] = useState("");
  const [temperature, setTemperature] = useState(0.7);
  const [mockMode, setMockMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  useEffect(() => {
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setBaseUrl(d.baseUrl ?? "");
        setApiKeyMasked(d.apiKeyMasked ?? "");
        setHasApiKey(Boolean(d.hasApiKey));
        setModel(d.model ?? "");
        setTemperature(typeof d.temperature === "number" ? d.temperature : 0.7);
        setMockMode(Boolean(d.mockMode));
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseUrl,
          apiKey: apiKey.trim() ? apiKey.trim() : "__KEEP__",
          model,
          temperature,
          mockMode,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: "err", text: d.error || "保存失败" });
        return;
      }
      setApiKey("");
      setApiKeyMasked(d.apiKeyMasked ?? "");
      setHasApiKey(Boolean(d.hasApiKey));
      setStatusMsg({ type: "ok", text: "模型配置已保存到本地数据库。" });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/settings/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseUrl,
          apiKey: apiKey.trim() ? apiKey.trim() : "__KEEP__",
          model,
          temperature,
          mockMode,
        }),
      });
      const d = await res.json();
      setStatusMsg({
        type: d.ok ? "ok" : "err",
        text: `${d.message}${d.latencyMs ? `（耗时 ${d.latencyMs} ms）` : ""}`,
      });
    } catch {
      setStatusMsg({ type: "err", text: "连接测试请求失败。" });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="page-shell" style={{ maxWidth: 720 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">大模型接口设置</h1>
          <p className="page-desc">
            支持任何 OpenAI 兼容接口（DeepSeek、火山方舟豆包、通义千问、OpenAI 或本地 Ollama/vLLM）。密钥仅保存在本地 SQLite，接口只回显掩码。
          </p>
        </div>
      </div>

      {loading ? (
        <p className="muted-text">加载配置…</p>
      ) : (
        <div className="panel">
          <div style={{ marginBottom: 18 }}>
            <div className="muted-text" style={{ marginBottom: 8 }}>
              常用服务商快速填入：
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setBaseUrl(p.baseUrl);
                    setModel(p.model);
                    setMockMode(false);
                  }}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          {statusMsg && (
            <div
              className={
                statusMsg.type === "ok" ? "confirm-banner" : "alert-banner"
              }
              style={{ marginBottom: 16 }}
            >
              {statusMsg.text}
            </div>
          )}

          <div className="field">
            <label htmlFor="s-url">Base URL（接口地址）</label>
            <input
              id="s-url"
              className="input"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://api.deepseek.com/v1"
            />
          </div>

          <div className="field">
            <label htmlFor="s-key">
              API Key{" "}
              {hasApiKey && (
                <span className="muted-text">（已保存：{apiKeyMasked}，留空则保持不变）</span>
              )}
            </label>
            <input
              id="s-key"
              type="password"
              className="input"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={hasApiKey ? "输入新密钥以覆盖" : "sk-..."}
              autoComplete="off"
            />
          </div>

          <div className="field">
            <label htmlFor="s-model">Model / Endpoint ID</label>
            <input
              id="s-model"
              className="input"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="deepseek-chat 或 ep-..."
            />
          </div>

          <div className="field">
            <label htmlFor="s-temp">Temperature（当前：{temperature}）</label>
            <input
              id="s-temp"
              type="range"
              min="0"
              max="1.2"
              step="0.1"
              value={temperature}
              onChange={(e) => setTemperature(Number(e.target.value))}
            />
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "12px 14px",
              background: "var(--bg-paper)",
              borderRadius: "var(--radius-sm)",
              marginBottom: 20,
            }}
          >
            <input
              id="s-mock"
              type="checkbox"
              checked={mockMode}
              onChange={(e) => setMockMode(e.target.checked)}
            />
            <label htmlFor="s-mock" style={{ cursor: "pointer", fontSize: 14 }}>
              开启离线演示模式（Mock LLM）：不消耗真实 Token，体验 AI 现场出新题与完整探索流程
            </label>
          </div>

          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? "保存中…" : "保存设置"}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleTest}
              disabled={testing}
            >
              {testing ? "测试连接中…" : "测试连接"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
