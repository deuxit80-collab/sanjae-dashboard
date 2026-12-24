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
import {
  BarChart3,
  ChevronDown,
  ChevronUp,
  LineChart as LineChartIcon,
  Table2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { ClaimRecord } from '../types';

interface YoYComparisonChartProps {
  /** 연도 필터를 적용하지 않은 전체 DB 데이터 (3개년 비교용) */
  allClaims: ClaimRecord[];
  /** 현재 선택된 기준 연도 ('전체' 또는 '2026' 등) */
  selectedYear: string;
}

interface MonthlyRow {
  month: number;
  monthLabel: string;
  values: Record<string, number | null>;
  current: number | null;
  previous: number | null;
  diff: number | null;
  yoyPct: number | null;
  cumulativeCurrent: number | null;
  cumulativePrevious: number | null;
}

const YEAR_COLORS = ['#94a3b8', '#3b82f6', '#1e3a5f'];

export function YoYComparisonChart({ allClaims, selectedYear }: YoYComparisonChartProps) {
  const [chartType, setChartType] = useState<'bar' | 'line'>('bar');
  const [showTable, setShowTable] = useState(true);

  const {
    years,
    chartData,
    monthlyRows,
    latestYear,
    prevYear,
    hasPrev,
    yoySummary,
    totalCurrent,
    totalPrevious,
    matchedCurrent,
    matchedPrevious,
    matchedMonthCount,
    matchedDiff,
    matchedPct,
  } = useMemo(() => {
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
    const recentYears = sortedYears.slice(-3);

    const latest =
      selectedYear !== '전체' && sortedYears.includes(selectedYear)
        ? selectedYear
        : recentYears[recentYears.length - 1];
    const prev = latest ? String(Number(latest) - 1) : undefined;
    const prevExists = Boolean(prev && sortedYears.includes(prev));

    // 표에 표시할 연도 컬럼 (선택된 기준 연도와 전년도 포함)
    const tableYears = prevExists && prev
      ? recentYears.includes(prev) && recentYears.includes(latest)
        ? recentYears
        : [prev, latest]
      : latest
        ? [latest]
        : [];

    let cumCur = 0;
    let cumPrev = 0;
    let sumCur = 0;
    let sumPrev = 0;
    let mCur = 0;
    let mPrev = 0;
    let mCount = 0;

    const rows: MonthlyRow[] = [];
    const cData: Array<Record<string, string | number | null>> = [];

    for (let month = 1; month <= 12; month += 1) {
      const monthLabel = `${month}월`;
      const values: Record<string, number | null> = {};
      const chartRow: Record<string, string | number | null> = { monthLabel };

      for (const y of tableYears) {
        const val = yearMonthCounts.get(`${y}-${month}`) ?? null;
        values[y] = val;
        chartRow[y] = val;
      }

      const curVal = latest ? (yearMonthCounts.get(`${latest}-${month}`) ?? null) : null;
      const prevVal = prevExists && prev ? (yearMonthCounts.get(`${prev}-${month}`) ?? null) : null;

      if (curVal !== null) {
        sumCur += curVal;
        cumCur += curVal;
      }
      if (prevVal !== null) {
        sumPrev += prevVal;
        cumPrev += prevVal;
      }

      let diff: number | null = null;
      let yoyPct: number | null = null;
      if (curVal !== null && prevVal !== null) {
        diff = curVal - prevVal;
        mCur += curVal;
        mPrev += prevVal;
        mCount += 1;
        if (prevVal > 0) {
          yoyPct = Number((((curVal - prevVal) / prevVal) * 100).toFixed(1));
        }
      }

      chartRow.yoyPct = yoyPct;
      chartRow.diff = diff;
      cData.push(chartRow);

      rows.push({
        month,
        monthLabel,
        values,
        current: curVal,
        previous: prevVal,
        diff,
        yoyPct,
        cumulativeCurrent: curVal !== null ? cumCur : null,
        cumulativePrevious: prevVal !== null ? cumPrev : null,
      });
    }

    // 최신 비교 가능 월 요약 배지
    let summary: { month: number; current: number; previous: number; diff: number; pct: number } | null =
      null;
    if (latest && prevExists && prev) {
      for (let m = 12; m >= 1; m -= 1) {
        const row = rows[m - 1];
        if (row.current !== null && row.previous !== null && row.previous > 0 && row.yoyPct !== null) {
          summary = {
            month: m,
            current: row.current,
            previous: row.previous,
            diff: row.current - row.previous,
            pct: row.yoyPct,
          };
          break;
        }
      }
    }

    const mDiff = mCount > 0 ? mCur - mPrev : null;
    const mPct = mCount > 0 && mPrev > 0 ? Number((((mCur - mPrev) / mPrev) * 100).toFixed(1)) : null;

    return {
      years: tableYears,
      chartData: cData,
      monthlyRows: rows,
      latestYear: latest,
      prevYear: prevExists ? prev : undefined,
      hasPrev: prevExists,
      yoySummary: summary,
      totalCurrent: sumCur,
      totalPrevious: sumPrev,
      matchedCurrent: mCur,
      matchedPrevious: mPrev,
      matchedMonthCount: mCount,
      matchedDiff: mDiff,
      matchedPct: mPct,
    };
  }, [allClaims, selectedYear]);

  const colorForIndex = (idx: number, total: number) => {
    const offset = 3 - total;
    return YEAR_COLORS[Math.min(Math.max(idx + offset, 0), YEAR_COLORS.length - 1)];
  };

  return (
    <section
      aria-label="월별 실적 및 작년 대비 비교"
      className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-slate-900">
              {years.length > 1
                ? `${years.join(' vs ')} 월별 실적 비교 (YoY)`
                : years.length === 1
                  ? `${years[0]}년 월별 실적 (작년 비교)`
                  : '월별 실적 비교 (YoY)'}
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
                {yoySummary.month}월 YoY{' '}
                {yoySummary.pct >= 0 ? `▲ +${yoySummary.pct}%` : `▼ ${yoySummary.pct}%`}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {hasPrev && prevYear && latestYear
              ? `${prevYear}년 대비 ${latestYear}년 월별 접수 건수·증감 건수·증감률(%) 비교 (데이터 없는 월은 빈값 처리)`
              : '작년(전년도) 엑셀 파일을 추가로 업로드하면 자동으로 작년 vs 올해 월별 실적이 비교됩니다.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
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
      </div>

      {/* Year-over-Year Summary Strip */}
      {latestYear && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3">
            <p className="text-[11px] font-semibold text-slate-500">
              {latestYear}년 누적 실적
            </p>
            <p className="mt-1 text-xl font-bold text-[#1e3a5f] tabular-nums">
              {totalCurrent.toLocaleString()}
              <span className="ml-1 text-xs font-medium text-slate-500">건</span>
            </p>
            {hasPrev && matchedMonthCount > 0 && matchedMonthCount < 12 && (
              <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                동기간({matchedMonthCount}개월) {matchedCurrent.toLocaleString()}건
              </p>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
            <p className="text-[11px] font-semibold text-slate-500">
              {prevYear ? `${prevYear}년 (작년) 실적` : `${Number(latestYear) - 1}년 (작년) 실적`}
            </p>
            {hasPrev ? (
              <>
                <p className="mt-1 text-xl font-bold text-slate-700 tabular-nums">
                  {totalPrevious.toLocaleString()}
                  <span className="ml-1 text-xs font-medium text-slate-500">건</span>
                </p>
                {matchedMonthCount > 0 && matchedMonthCount < 12 && (
                  <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                    동기간({matchedMonthCount}개월) {matchedPrevious.toLocaleString()}건
                  </p>
                )}
              </>
            ) : (
              <p className="mt-1.5 text-xs font-medium text-slate-400">
                작년 데이터 미등록 · 엑셀 추가 업로드 필요
              </p>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
            <p className="text-[11px] font-semibold text-slate-500">
              전년 동기간 대비 증감
            </p>
            {hasPrev && matchedDiff !== null ? (
              <div className="mt-1 flex items-baseline gap-2 tabular-nums">
                <span
                  className={`text-xl font-bold ${
                    matchedDiff >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {matchedDiff >= 0 ? `+${matchedDiff.toLocaleString()}` : matchedDiff.toLocaleString()}
                  <span className="ml-0.5 text-xs font-medium">건</span>
                </span>
                {matchedPct !== null && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                      matchedPct >= 0
                        ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                        : 'bg-rose-50 text-rose-700 ring-rose-200'
                    }`}
                  >
                    {matchedPct >= 0 ? `▲ +${matchedPct}%` : `▼ ${matchedPct}%`}
                  </span>
                )}
              </div>
            ) : (
              <p className="mt-1.5 text-xs font-medium text-slate-400">-</p>
            )}
          </div>
        </div>
      )}

      {/* Chart */}
      {years.length === 0 ? (
        <div className="flex h-64 items-center justify-center rounded-xl bg-slate-50 text-sm text-slate-400">
          엑셀 파일을 업로드하면 월별 비교 차트가 표시됩니다.
        </div>
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'bar' ? (
              <BarChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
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
                        <p className="font-bold text-slate-900 mb-1.5">{label} 실적</p>
                        <div className="space-y-1">
                          {payload.map((entry) => (
                            <div
                              key={String(entry.dataKey)}
                              className="flex items-center justify-between gap-4"
                            >
                              <span className="flex items-center gap-1.5 text-slate-600">
                                <span
                                  className="h-2.5 w-2.5 rounded-full"
                                  style={{ backgroundColor: entry.color }}
                                />
                                {String(entry.dataKey)}년
                              </span>
                              <span className="font-semibold text-slate-900 tabular-nums">
                                {entry.value !== null && entry.value !== undefined
                                  ? `${entry.value}건`
                                  : '-'}
                              </span>
                            </div>
                          ))}
                          {row.diff !== null && row.diff !== undefined && (
                            <div className="mt-1.5 border-t border-slate-100 pt-1.5 flex items-center justify-between gap-4">
                              <span className="text-slate-500">전년 대비 증감</span>
                              <span
                                className={`font-bold tabular-nums ${
                                  row.diff >= 0 ? 'text-emerald-600' : 'text-rose-600'
                                }`}
                              >
                                {row.diff >= 0 ? `+${row.diff}건` : `${row.diff}건`}
                                {row.yoyPct !== null && row.yoyPct !== undefined
                                  ? ` (${row.yoyPct >= 0 ? `+${row.yoyPct}` : row.yoyPct}%)`
                                  : ''}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  }}
                />
                <Legend
                  formatter={(value) => (
                    <span className="text-xs font-medium text-slate-600">{value}년</span>
                  )}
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
              <LineChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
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
                        <p className="font-bold text-slate-900 mb-1.5">{label} 실적</p>
                        <div className="space-y-1">
                          {payload.map((entry) => (
                            <div
                              key={String(entry.dataKey)}
                              className="flex items-center justify-between gap-4"
                            >
                              <span className="flex items-center gap-1.5 text-slate-600">
                                <span
                                  className="h-2.5 w-2.5 rounded-full"
                                  style={{ backgroundColor: entry.color }}
                                />
                                {String(entry.dataKey)}년
                              </span>
                              <span className="font-semibold text-slate-900 tabular-nums">
                                {entry.value !== null && entry.value !== undefined
                                  ? `${entry.value}건`
                                  : '-'}
                              </span>
                            </div>
                          ))}
                          {row.diff !== null && row.diff !== undefined && (
                            <div className="mt-1.5 border-t border-slate-100 pt-1.5 flex items-center justify-between gap-4">
                              <span className="text-slate-500">전년 대비 증감</span>
                              <span
                                className={`font-bold tabular-nums ${
                                  row.diff >= 0 ? 'text-emerald-600' : 'text-rose-600'
                                }`}
                              >
                                {row.diff >= 0 ? `+${row.diff}건` : `${row.diff}건`}
                                {row.yoyPct !== null && row.yoyPct !== undefined
                                  ? ` (${row.yoyPct >= 0 ? `+${row.yoyPct}` : row.yoyPct}%)`
                                  : ''}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  }}
                />
                <Legend
                  formatter={(value) => (
                    <span className="text-xs font-medium text-slate-600">{value}년</span>
                  )}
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

      {/* Monthly Performance Comparison Table */}
      {years.length > 0 && (
        <div className="border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => setShowTable((prev) => !prev)}
            className="flex w-full items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Table2 className="h-4 w-4 text-[#1e3a5f]" />
              <span>
                월별 실적 비교표
                {hasPrev && prevYear && latestYear
                  ? ` (${prevYear}년 vs ${latestYear}년)`
                  : latestYear
                    ? ` (${latestYear}년)`
                    : ''}
              </span>
            </span>
            {showTable ? (
              <ChevronUp className="h-4 w-4 text-slate-500" />
            ) : (
              <ChevronDown className="h-4 w-4 text-slate-500" />
            )}
          </button>

          {showTable && (
            <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200/80">
              <table className="min-w-[540px] w-full text-xs border-collapse tabular-nums">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <th scope="col" className="px-3 py-2.5 text-left font-semibold whitespace-nowrap">
                      월
                    </th>
                    {years.map((y) => (
                      <th
                        key={y}
                        scope="col"
                        className={`px-3 py-2.5 text-right font-semibold whitespace-nowrap ${
                          y === latestYear ? 'text-[#1e3a5f] bg-blue-50/40' : ''
                        }`}
                      >
                        {y}년
                      </th>
                    ))}
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                      증감 (건)
                    </th>
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                      증감률 (YoY)
                    </th>
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                      {latestYear}년 누적
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {monthlyRows.map((row) => (
                    <tr key={row.month} className="hover:bg-slate-50/80 transition-colors">
                      <th scope="row" className="px-3 py-2 text-left font-semibold text-slate-800 whitespace-nowrap">
                        {row.monthLabel}
                      </th>
                      {years.map((y) => {
                        const val = row.values[y];
                        return (
                          <td
                            key={y}
                            className={`px-3 py-2 text-right whitespace-nowrap ${
                              y === latestYear
                                ? 'font-bold text-slate-900 bg-blue-50/20'
                                : 'text-slate-600'
                            }`}
                          >
                            {val !== null ? `${val.toLocaleString()}건` : '-'}
                          </td>
                        );
                      })}
                      <td className="px-3 py-2 text-right whitespace-nowrap font-semibold">
                        {row.diff !== null ? (
                          <span
                            className={
                              row.diff > 0
                                ? 'text-emerald-700'
                                : row.diff < 0
                                  ? 'text-rose-700'
                                  : 'text-slate-500'
                            }
                          >
                            {row.diff > 0 ? `+${row.diff}` : row.diff}건
                          </span>
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        {row.yoyPct !== null ? (
                          <span
                            className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
                              row.yoyPct > 0
                                ? 'bg-emerald-50 text-emerald-700'
                                : row.yoyPct < 0
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {row.yoyPct > 0
                              ? `▲ +${row.yoyPct}%`
                              : row.yoyPct < 0
                                ? `▼ ${row.yoyPct}%`
                                : '0.0%'}
                          </span>
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right whitespace-nowrap text-slate-500">
                        {row.cumulativeCurrent !== null
                          ? `${row.cumulativeCurrent.toLocaleString()}건`
                          : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 border-t-2 border-slate-200 font-bold text-slate-900">
                    <th scope="row" className="px-3 py-2.5 text-left whitespace-nowrap">
                      합계
                    </th>
                    {years.map((y) => {
                      const sum = monthlyRows.reduce((acc, r) => acc + (r.values[y] ?? 0), 0);
                      return (
                        <td
                          key={y}
                          className={`px-3 py-2.5 text-right whitespace-nowrap ${
                            y === latestYear ? 'text-[#1e3a5f] bg-blue-50/40' : 'text-slate-700'
                          }`}
                        >
                          {sum.toLocaleString()}건
                        </td>
                      );
                    })}
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      {matchedDiff !== null ? (
                        <span
                          className={
                            matchedDiff > 0
                              ? 'text-emerald-700'
                              : matchedDiff < 0
                                ? 'text-rose-700'
                                : 'text-slate-600'
                          }
                        >
                          {matchedDiff > 0 ? `+${matchedDiff}` : matchedDiff}건
                        </span>
                      ) : (
                        <span className="text-slate-300">-</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      {matchedPct !== null ? (
                        <span
                          className={
                            matchedPct > 0
                              ? 'text-emerald-700'
                              : matchedPct < 0
                                ? 'text-rose-700'
                                : 'text-slate-600'
                          }
                        >
                          {matchedPct > 0
                            ? `▲ +${matchedPct}%`
                            : matchedPct < 0
                              ? `▼ ${matchedPct}%`
                              : '0.0%'}
                        </span>
                      ) : (
                        <span className="text-slate-300">-</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap text-[#1e3a5f]">
                      {totalCurrent.toLocaleString()}건
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
