"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LineChart,
  Line,
  Cell,
} from "recharts";
import type { DisciplineAtlasItem } from "@/lib/types";

export function DisciplineCoverageChart({
  disciplines,
}: {
  disciplines: DisciplineAtlasItem[];
}) {
  const data = disciplines.map((d) => ({
    name: d.label.length > 5 ? d.label.slice(0, 4) : d.label,
    fullName: d.label,
    explored: d.exploredCount,
    total: d.totalInBank,
    accuracy: d.accuracy ?? 0,
    color: d.color,
  }));

  return (
    <div style={{ width: "100%", height: 290 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 10, right: 16, left: -12, bottom: 26 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#cad3de" />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 12, fill: "#435063" }}
            interval={0}
            angle={-20}
            textAnchor="end"
          />
          <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#435063" }} />
          <Tooltip
            formatter={(value: number, name: string) => [
              name === "explored" ? `${value} 个概念` : `${value} 题`,
              name === "explored" ? "已解锁概念" : "题库总量",
            ]}
            labelFormatter={(label) => {
              const found = data.find((d) => d.name === label);
              return found ? found.fullName : String(label);
            }}
          />
          <Bar dataKey="total" fill="#dfe5ec" radius={[3, 3, 0, 0]} name="total" />
          <Bar dataKey="explored" radius={[3, 3, 0, 0]} name="explored">
            {data.map((entry, idx) => (
              <Cell key={idx} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function AccuracyTrendChart({
  timeline,
}: {
  timeline: {
    index: number;
    dateLabel: string;
    accuracy: number;
    correctCount: number;
    totalQuestions: number;
  }[];
}) {
  if (timeline.length === 0) {
    return (
      <p className="muted-text" style={{ margin: 0 }}>
        完成至少一轮探索测验后，这里会呈现你的正确率演变趋势。
      </p>
    );
  }

  return (
    <div style={{ width: "100%", height: 250 }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={timeline}
          margin={{ top: 10, right: 20, left: -10, bottom: 8 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#cad3de" />
          <XAxis dataKey="dateLabel" tick={{ fontSize: 12, fill: "#435063" }} />
          <YAxis
            domain={[0, 100]}
            unit="%"
            tick={{ fontSize: 12, fill: "#435063" }}
          />
          <Tooltip
            formatter={(value: number) => [`${value}%`, "本轮正确率"]}
          />
          <Line
            type="monotone"
            dataKey="accuracy"
            stroke="#2e3f73"
            strokeWidth={2.5}
            dot={{ r: 4, fill: "#2e3f73" }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
