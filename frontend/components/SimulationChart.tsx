"use client";

import { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
  ResponsiveContainer,
} from "recharts";
import { GroupUnderrepresentation } from "@/lib/store";

interface Props {
  groups: GroupUnderrepresentation[];
}

function getBarColor(pct: number) {
  if (pct < -30) return "#e63946";
  if (pct < -10) return "#ff9f1c";
  return "#2ec4b6";
}

export default function SimulationChart({ groups }: Props) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const data = [...groups].sort((a, b) => a.underrepresentation_pct - b.underrepresentation_pct);

  if (!mounted) return <div style={{ height: Math.max(300, groups.length * 52) }} />;

  return (
    <div style={{ width: "100%", height: Math.max(300, data.length * 52) }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 8, right: 40, left: 160, bottom: 8 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="#1e1e2e"
            horizontal={false}
          />
          <XAxis
            type="number"
            domain={[-100, 20]}
            tickFormatter={(v) => `${v}%`}
            tick={{ fill: "#6b6b8a", fontSize: 12 }}
            axisLine={{ stroke: "#1e1e2e" }}
            tickLine={{ stroke: "#1e1e2e" }}
          />
          <YAxis
            type="category"
            dataKey="group"
            tick={{ fill: "#e8e8f0", fontSize: 13 }}
            axisLine={false}
            tickLine={false}
            width={155}
          />
          <Tooltip
            contentStyle={{
              background: "#12121a",
              border: "1px solid #1e1e2e",
              borderRadius: 8,
              color: "#e8e8f0",
            }}
            formatter={(val) => [`${Number(val).toFixed(1)}%`, "Underrepresentation"]}
          />
          <Bar dataKey="underrepresentation_pct" radius={[0, 4, 4, 0]} maxBarSize={32} minPointSize={3}>
            {data.map((entry, i) => (
              <Cell key={i} fill={getBarColor(entry.underrepresentation_pct)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
