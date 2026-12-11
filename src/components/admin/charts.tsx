"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const BRAND = "#2563EB";
const GRID = "#E2E8F0";
const AXIS = "#64748B";
const fmtDay = (d: string) => { const [, m, day] = d.split("-"); return `${Number(day)}.${m}`; };
const eur = (v: number) => new Intl.NumberFormat("bg-BG", { style: "currency", currency: "EUR", maximumFractionDigits: v >= 1000 ? 0 : 2 }).format(v);

type Point = { date: string; revenue: number; orders: number; registrations: number };

function TooltipBox({ active, payload, label, format }: { active?: boolean; payload?: { value: number }[]; label?: string; format: (v: number) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 text-sm shadow-soft">
      <p className="text-muted">{label ? fmtDay(label) : ""}</p>
      <p className="font-semibold text-ink tabular">{format(payload[0].value)}</p>
    </div>
  );
}

/** Една величина на графика — без двойни оси; всяка мярка има собствена графика. */
export function TrendChart({ data, metric, label }: { data: Point[]; metric: "revenue" | "orders" | "registrations"; label: string }) {
  const format = metric === "revenue" ? eur : (v: number) => String(v);
  return (
    <figure aria-label={label} className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={`fill-${metric}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={BRAND} stopOpacity={0.14} />
              <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="date" tickFormatter={fmtDay} tick={{ fill: AXIS, fontSize: 12 }} axisLine={false} tickLine={false} minTickGap={24} />
          <YAxis tick={{ fill: AXIS, fontSize: 12 }} axisLine={false} tickLine={false} width={metric === "revenue" ? 64 : 32} allowDecimals={metric === "revenue"} tickFormatter={metric === "revenue" ? (v) => `${v} €` : undefined} />
          <Tooltip content={<TooltipBox format={format} />} cursor={{ stroke: AXIS, strokeDasharray: "3 3" }} />
          <Area type="linear" dataKey={metric} stroke={BRAND} strokeWidth={2} fill={`url(#fill-${metric})`} dot={false} activeDot={{ r: 4, stroke: "#fff", strokeWidth: 2 }} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </figure>
  );
}

export function HBarChart({ data, label, money }: { data: { name: string; value: number }[]; label: string; money?: boolean }) {
  const format = money ? (v: number) => eur(v) : (v: number) => String(v);
  return (
    <figure aria-label={label} style={{ height: Math.max(120, data.length * 44 + 16) }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 56, bottom: 0, left: 0 }} barCategoryGap={10}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="name" width={190} tick={{ fill: "#334155", fontSize: 13 }} axisLine={false} tickLine={false} tickFormatter={(v: string) => (v.length > 28 ? v.slice(0, 27) + "…" : v)} />
          <Tooltip cursor={{ fill: "#F7FAFF" }} content={({ active, payload }) => active && payload?.length ? (
            <div className="rounded-lg border border-line bg-white px-3 py-2 text-sm shadow-soft"><p className="text-muted">{String(payload[0].payload.name)}</p><p className="font-semibold tabular">{format(Number(payload[0].value))}</p></div>
          ) : null} />
          <Bar dataKey="value" maxBarSize={28} fill={BRAND} radius={[0, 4, 4, 0]} isAnimationActive={false} label={{ position: "right", fill: "#334155", fontSize: 12, formatter: (v: unknown) => format(Number(v)) }} />
        </BarChart>
      </ResponsiveContainer>
    </figure>
  );
}
