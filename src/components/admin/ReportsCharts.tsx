import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export const CHART_COLORS = {
  blue: '#0B5FFF',
  emerald: '#059669',
  navy: '#1E293B',
  slate: '#64748B',
  muted: '#94A3B8',
} as const;

export interface TrendPoint {
  label: string;
  applications: number;
  referrals: number;
  hired: number;
}

export const PlacementTrendChart: React.FC<{ data: TrendPoint[] }> = ({ data }) => {
  const hasAny = data.some((d) => d.applications > 0 || d.referrals > 0 || d.hired > 0);
  return (
    <div className="relative h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{
              borderRadius: '12px',
              border: '1px solid #E2E8F0',
              fontSize: '12px',
            }}
          />
          <Area
            type="monotone"
            dataKey="applications"
            name="Applications"
            stroke={CHART_COLORS.blue}
            fill={CHART_COLORS.blue}
            fillOpacity={0.12}
            strokeWidth={2}
          />
          <Area
            type="monotone"
            dataKey="referrals"
            name="Referrals Issued"
            stroke={CHART_COLORS.navy}
            fill={CHART_COLORS.navy}
            fillOpacity={0.08}
            strokeWidth={2}
          />
          <Area
            type="monotone"
            dataKey="hired"
            name="Hired / HOTS"
            stroke={CHART_COLORS.emerald}
            fill={CHART_COLORS.emerald}
            fillOpacity={0.15}
            strokeWidth={2}
          />
        </AreaChart>
      </ResponsiveContainer>
      {!hasAny && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/75 dark:bg-slate-900/75 rounded-xl">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            No placement activity recorded for this period yet.
          </span>
        </div>
      )}
    </div>
  );
};

export interface DonutSlice {
  name: string;
  value: number;
  color: string;
}

export const CompactDonutCard: React.FC<{ title: string; slices: DonutSlice[] }> = ({
  title,
  slices,
}) => {
  const total = slices.reduce((s, d) => s + d.value, 0);
  const nonZero = slices.filter((s) => s.value > 0);
  return (
    <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-white/[0.02] space-y-3">
      <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">{title}</h3>
      <div className="flex items-center gap-4">
        <div className="w-28 h-28 shrink-0">
          {total === 0 ? (
            <div className="w-full h-full rounded-full border-4 border-slate-200 dark:border-white/10 flex items-center justify-center text-[11px] text-slate-400">
              0
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={nonZero}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={30}
                  outerRadius={48}
                  paddingAngle={2}
                >
                  {nonZero.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    fontSize: '11px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
        <div className="flex-1 space-y-1.5 text-xs min-w-0">
          {slices.map((s) => {
            const pct = total > 0 ? Math.round((s.value / total) * 100) : 0;
            return (
              <div key={s.name} className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 truncate">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                  <span className="truncate">{s.name}</span>
                </span>
                <span className="font-bold text-slate-900 dark:text-white tabular-nums shrink-0">
                  {s.value} ({pct}%)
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export interface SkillBarItem {
  skill: string;
  demand: number;
  supply: number;
  gap: number;
}

export const TopSkillsBarChart: React.FC<{ data: SkillBarItem[] }> = ({ data }) => {
  if (data.length === 0) {
    return (
      <div className="py-8 text-center text-xs text-slate-500">
        No live skill records available to chart.
      </div>
    );
  }
  const height = Math.max(200, data.length * 34);
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 10, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
          <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
          <YAxis
            type="category"
            dataKey="skill"
            width={130}
            tick={{ fontSize: 11, fill: '#334155' }}
          />
          <Tooltip
            formatter={(val: any, name: any) => [
              name === 'Vacancy Demand'
                ? `${val} ${Number(val) === 1 ? 'vacancy' : 'vacancies'}`
                : `${val} ${Number(val) === 1 ? 'seeker' : 'seekers'}`,
              name,
            ]}
            contentStyle={{
              borderRadius: '10px',
              border: '1px solid #E2E8F0',
              fontSize: '12px',
            }}
          />
          <Bar dataKey="demand" name="Vacancy Demand" fill={CHART_COLORS.blue} radius={[0, 4, 4, 0]} barSize={10} />
          <Bar dataKey="supply" name="Seeker Supply" fill={CHART_COLORS.emerald} radius={[0, 4, 4, 0]} barSize={10} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
