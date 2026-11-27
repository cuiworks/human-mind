"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface TimelinePoint {
  index: number;
  sessionId: string;
  label: string;
  title: string;
  breadth: number;
  abstraction: number;
  connection: number;
  novelty: number;
  needAuthenticity: number;
  average: number;
}

export interface BlindSpotTrendItem {
  tag: string;
  count: number;
  score: number;
  isActive: boolean;
}

export function GrowthScoreChart({ data }: { data: TimelinePoint[] }) {
  if (data.length === 0) {
    return (
      <p className="muted-text">
        完成至少 1 次 8 阶段训练后，这里会绘制你的五维能力变化折线。
      </p>
    );
  }

  return (
    <div style={{ width: "100%", height: 320 }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
          <CartesianGrid stroke="#CAD3DE" strokeDasharray="3 3" />
          <XAxis dataKey="label" tick={{ fill: "#435063", fontSize: 12 }} />
          <YAxis domain={[0, 10]} tick={{ fill: "#435063", fontSize: 12 }} />
          <Tooltip
            formatter={(value: number, name: string) => [`${value} 分`, name]}
            labelFormatter={(label) => {
              const pt = data.find((d) => d.label === label);
              return pt ? `${label} ${pt.title}` : label;
            }}
          />
          <Legend />
          <Line type="monotone" dataKey="breadth" name="认知广度" stroke="#2E3F73" strokeWidth={2} dot={{ r: 3 }} />
          <Line type="monotone" dataKey="abstraction" name="抽象能力" stroke="#4A6591" strokeWidth={2} dot={{ r: 3 }} />
          <Line type="monotone" dataKey="connection" name="连接能力" stroke="#3F6B4F" strokeWidth={2} dot={{ r: 3 }} />
          <Line type="monotone" dataKey="novelty" name="创新程度" stroke="#8C6239" strokeWidth={2} dot={{ r: 3 }} />
          <Line type="monotone" dataKey="needAuthenticity" name="需求真实性" stroke="#B4492F" strokeWidth={2} dot={{ r: 3 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BlindSpotBarChart({ data }: { data: BlindSpotTrendItem[] }) {
  if (data.length === 0) {
    return (
      <p className="muted-text">
        尚未记录思维盲区信号。随着训练积累，高频出现的局限会在此高亮。
      </p>
    );
  }

  return (
    <div style={{ width: "100%", height: 280 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data.slice(0, 8)} layout="vertical" margin={{ top: 8, right: 20, left: 20, bottom: 8 }}>
          <CartesianGrid stroke="#CAD3DE" strokeDasharray="3 3" />
          <XAxis type="number" allowDecimals={false} tick={{ fill: "#435063", fontSize: 12 }} />
          <YAxis type="category" dataKey="tag" width={100} tick={{ fill: "#1C2533", fontSize: 12 }} />
          <Tooltip formatter={(v: number) => [`${v} 次`, "累计触发"]} />
          <Bar dataKey="count" name="触发次数" fill="#B4492F" radius={[0, 3, 3, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
