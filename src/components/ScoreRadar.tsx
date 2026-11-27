"use client";

import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

interface ScoreRadarProps {
  scores: {
    breadth: number;
    abstraction: number;
    connection: number;
    novelty: number;
    needAuthenticity: number;
  };
}

export function ScoreRadar({ scores }: ScoreRadarProps) {
  const data = [
    { dimension: "认知广度", score: scores.breadth, fullMark: 10 },
    { dimension: "抽象能力", score: scores.abstraction, fullMark: 10 },
    { dimension: "连接能力", score: scores.connection, fullMark: 10 },
    { dimension: "创新程度", score: scores.novelty, fullMark: 10 },
    { dimension: "需求真实性", score: scores.needAuthenticity, fullMark: 10 },
  ];

  return (
    <div style={{ width: "100%", height: 290 }}>
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data} outerRadius="72%">
          <PolarGrid stroke="#CAD3DE" />
          <PolarAngleAxis
            dataKey="dimension"
            tick={{ fill: "#1C2533", fontSize: 13 }}
          />
          <PolarRadiusAxis
            angle={90}
            domain={[0, 10]}
            tick={{ fill: "#647387", fontSize: 11 }}
            tickCount={6}
          />
          <Tooltip />
          <Radar
            name="本场得分"
            dataKey="score"
            stroke="#2E3F73"
            fill="#5E7BA3"
            fillOpacity={0.32}
            strokeWidth={2}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
