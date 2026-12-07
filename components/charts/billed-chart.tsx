"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCurrency } from "@/lib/format";
import type { MonthlyBilled } from "@/lib/types";

export function BilledChart({ data }: { data: MonthlyBilled[] }) {
  return (
    <div
      className="h-[190px] w-full"
      role="img"
      aria-label={`Billed by month: ${data
        .map((entry) => `${entry.month} ${formatCurrency(entry.billedCents, { whole: true })}`)
        .join(", ")}`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: -16, bottom: 0 }} barCategoryGap="34%">
          <CartesianGrid stroke="#222228" vertical={false} />
          <XAxis
            dataKey="month"
            tick={{ fill: "#767065", fontSize: 10 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: "#767065", fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(value: number) => `$${Math.round(value / 1000)}k`}
          />
          <Tooltip
            cursor={{ fill: "#16161b" }}
            contentStyle={{
              background: "#111114",
              border: "1px solid #26262c",
              borderRadius: 2,
              fontSize: 12,
              color: "#f2ece1",
            }}
            labelStyle={{ color: "#a39c90", fontSize: 11 }}
            formatter={(value) => [formatCurrency(Number(value)), "Billed"]}
          />
          <Bar dataKey="billedCents" fill="#d7a55f" radius={[1, 1, 0, 0]} maxBarSize={34} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
