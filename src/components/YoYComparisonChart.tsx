import { useMemo, useState } from 'react';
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
} from 'recharts';
import { BarChart3, LineChart as LineChartIcon, TrendingDown, TrendingUp } from 'lucide-react';
import type { ClaimRecord } from '../types';

interface YoYComparisonChartProps {
  /** 연도 필터를 적용하지 않은 전체 DB 데이터 (3개년 비교용) */
  allClaims: ClaimRecord[];
  /** 현재 선택된 기준 연도 ('전체' 또는 '2026' 등) */
  selectedYear: string;
}

const YEAR_COLORS = ['#94a3b8', '#3b82f6', '#1e3a5f'];

export function YoYComparisonChart({ allClaims, selectedYear }: YoYComparisonChartProps) {
  const [chartType, setChartType] = useState<'bar' | 'line'>('bar');

  const { years, data, latestYear, prevYear, yoySummary } = useMemo(() => {
    const yearMonthCounts = new Map<string, number>();
    const yearSet = new Set<string>();

    for (const c of allClaims) {
      if (!c.receiptDate || c.receiptDate.length < 7) continue;
      const y = c.receiptDate.slice(0, 4);
      const m = Number(c.receiptDate.slice(5, 7));
      if (!/^\d{4}$/.test(y) || m < 1 || m > 12) continue;
      yearSet.add(y);
      const key = `${y}-${m}`;
      yearMonthCounts.set(key, (yearMonthCounts.get(key) ?? 0) + 1);
    }

    const sortedYears = Array.from(yearSet).sort();
    // 최근 3개년만 추출
    const recentYears = sortedYears.slice(-3);

    const latest =
      selectedYear !== '전체' && recentYears.includes(selectedYear)
        ? selectedYear
        : recentYears[recentYears.length - 1];
    const prev = latest ? String(Number(latest) - 1) : undefined;
    const hasPrev = Boolean(prev && sortedYears.includes(prev));

    // 월별 차트 데이터: 실제로 데이터가 존재하는 월만 숫자, 없는 월은 null (임의 0 추정 방지)
    const chartData = Array.from({ length: 12 }, (_, idx) => {
      const month = idx + 1;
      const row: Record<string, string | number | null> = {
        monthLabel: `${month}월`,
      };

      for (const y of recentYears) {
        const val = yearMonthCounts.get(`${y}-${month}`);
        row[y] = val ?? null;
      }

      if (latest && hasPrev && prev) {
        const curVal = yearMonthCounts.get(`${latest}-${month}`);
        const prevVal = yearMonthCounts.get(`${prev}-${month}`);
        if (curVal !== undefined && prevVal !== undefined && prevVal > 0) {
          row.yoyPct = Number((((curVal - prevVal) / prevVal) * 100).toFixed(1));
        } else {
          row.yoyPct = null;
        }
      } else {
        row.yoyPct = null;
      }

      return row;
    });

    // 최근 동월 비교 요약 배지용 (최신 연도 중 마지막 데이터가 있는 월 기준)
    let summary: { month: number; current: number; previous: number; pct: number } | null = null;
    if (latest && hasPrev && prev) {
      for (let m = 12; m >= 1; m -= 1) {
        const curVal = yearMonthCounts.get(`${latest}-${m}`);
        const prevVal = yearMonthCounts.get(`${prev}-${m}`);
        if (curVal !== undefined && prevVal !== undefined && prevVal > 0) {
          summary = {
            month: m,
            current: curVal,
            previous: prevVal,
            pct: Number((((curVal - prevVal) / prevVal) * 100).toFixed(1)),
          };
          break;
        }
      }
    }

    return {
      years: recentYears,
      data: chartData,
      latestYear: latest,
      prevYear: hasPrev ? prev : undefined,
      yoySummary: summary,
    };
  }, [allClaims, selectedYear]);

  const colorForIndex = (idx: number, total: number) => {
    const offset = 3 - total;
    return YEAR_COLORS[Math.min(Math.max(idx + offset, 0), YEAR_COLORS.length - 1)];
  };

  return (
    <section
      aria-label="3개년 월별 접수 건수 비교"
      className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-slate-900">
              {years.length > 1
                ? `${years.join(' vs ')} 월별 접수 추이 (YoY 비교)`
                : years.length === 1
                  ? `${years[0]}년 월별 접수 추이`
                  : '월별 접수 추이 (YoY 비교)'}
            </h2>
            {yoySummary && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset tabular-nums ${
                  yoySummary.pct >= 0
                    ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                    : 'bg-rose-50 text-rose-700 ring-rose-200'
                }`}
              >
                {yoySummary.pct >= 0 ? (
                  <TrendingUp className="h-3.5 w-3.5" />
                ) : (
                  <TrendingDown className="h-3.5 w-3.5" />
                )}
                {yoySummary.month}월 YoY {yoySummary.pct >= 0 ? `▲ +${yoySummary.pct}%` : `▼ ${yoySummary.pct}%`}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {prevYear && latestYear
              ? `${prevYear}년 대비 ${latestYear}년 동월 접수 건수 비교 (데이터 없는 미래 월은 빈값 처리)`
              : '연도별 엑셀이 누적되면 자동으로 최근 3개년 1~12월을 한 그래프에 비교합니다.'}
          </p>
        </div>

        <div className="inline-flex rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setChartType('bar')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              chartType === 'bar'
                ? 'bg-white text-[#1e3a5f] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            막대
          </button>
          <button
            type="button"
            onClick={() => setChartType('line')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              chartType === 'line'
                ? 'bg-white text-[#1e3a5f] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LineChartIcon className="h-3.5 w-3.5" />
            라인
          </button>
        </div>
      </div>

      {years.length === 0 ? (
        <div className="flex h-64 items-center justify-center rounded-xl bg-slate-50 text-sm text-slate-400">
          엑셀 파일을 업로드하면 월별 비교 차트가 표시됩니다.
        </div>
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'bar' ? (
              <BarChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="monthLabel"
                  tick={{ fill: '#64748b', fontSize: 12 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#64748b', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#f1f5f9' }}
                  content={({ active, payload, label }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const row = payload[0].payload as Record<string, number | null>;
                    return (
                      <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-lg">
                        <p className="font-bold text-slate-900 mb-1.5">{label}</p>
                        <div className="space-y-1">
                          {payload.map((entry) => (
                            <div key={String(entry.dataKey)} className="flex items-center justify-between gap-4">
                              <span className="flex items-center gap-1.5 text-slate-600">
                                <span
                                  className="h-2.5 w-2.5 rounded-full"
                                  style={{ backgroundColor: entry.color }}
                                />
                                {String(entry.dataKey)}년
                              </span>
                              <span className="font-semibold text-slate-900 tabular-nums">
                                {entry.value !== null && entry.value !== undefined ? `${entry.value}건` : '-'}
                              </span>
                            </div>
                          ))}
                          {row.yoyPct !== null && row.yoyPct !== undefined && (
                            <div className="mt-1.5 border-t border-slate-100 pt-1.5 flex items-center justify-between gap-4">
                              <span className="text-slate-500">전년 동월 대비</span>
                              <span
                                className={`font-bold tabular-nums ${
                                  row.yoyPct >= 0 ? 'text-emerald-600' : 'text-rose-600'
                                }`}
                              >
                                {row.yoyPct >= 0 ? `▲ +${row.yoyPct}%` : `▼ ${row.yoyPct}%`}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  }}
                />
                <Legend
                  formatter={(value) => <span className="text-xs font-medium text-slate-600">{value}년</span>}
                />
                {years.map((y, idx) => (
                  <Bar
                    key={y}
                    dataKey={y}
                    name={y}
                    fill={colorForIndex(idx, years.length)}
                    radius={[5, 5, 0, 0]}
                    maxBarSize={28}
                  />
                ))}
              </BarChart>
            ) : (
              <LineChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="monthLabel"
                  tick={{ fill: '#64748b', fontSize: 12 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#64748b', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const row = payload[0].payload as Record<string, number | null>;
                    return (
                      <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-lg">
                        <p className="font-bold text-slate-900 mb-1.5">{label}</p>
                        <div className="space-y-1">
                          {payload.map((entry) => (
                            <div key={String(entry.dataKey)} className="flex items-center justify-between gap-4">
                              <span className="flex items-center gap-1.5 text-slate-600">
                                <span
                                  className="h-2.5 w-2.5 rounded-full"
                                  style={{ backgroundColor: entry.color }}
                                />
                                {String(entry.dataKey)}년
                              </span>
                              <span className="font-semibold text-slate-900 tabular-nums">
                                {entry.value !== null && entry.value !== undefined ? `${entry.value}건` : '-'}
                              </span>
                            </div>
                          ))}
                          {row.yoyPct !== null && row.yoyPct !== undefined && (
                            <div className="mt-1.5 border-t border-slate-100 pt-1.5 flex items-center justify-between gap-4">
                              <span className="text-slate-500">전년 동월 대비</span>
                              <span
                                className={`font-bold tabular-nums ${
                                  row.yoyPct >= 0 ? 'text-emerald-600' : 'text-rose-600'
                                }`}
                              >
                                {row.yoyPct >= 0 ? `▲ +${row.yoyPct}%` : `▼ ${row.yoyPct}%`}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  }}
                />
                <Legend
                  formatter={(value) => <span className="text-xs font-medium text-slate-600">{value}년</span>}
                />
                {years.map((y, idx) => (
                  <Line
                    key={y}
                    type="monotone"
                    dataKey={y}
                    name={y}
                    stroke={colorForIndex(idx, years.length)}
                    strokeWidth={idx === years.length - 1 ? 3 : 2}
                    dot={{ r: 3.5 }}
                    activeDot={{ r: 5.5 }}
                    connectNulls={false}
                  />
                ))}
              </LineChart>
            )}
          </ResponsiveContainer>
        </div>
      )}

      {/* YoY monthly badges strip when previous year data exists */}
      {prevYear && latestYear && (
        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
          {data.map((d) => {
            if (d.yoyPct === null || d.yoyPct === undefined) return null;
            const pct = Number(d.yoyPct);
            return (
              <span
                key={String(d.monthLabel)}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium tabular-nums ${
                  pct >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                }`}
              >
                <span className="text-slate-600">{d.monthLabel}</span>
                <span>{pct >= 0 ? `▲ +${pct}%` : `▼ ${pct}%`}</span>
              </span>
            );
          })}
        </div>
      )}
    </section>
  );
}
