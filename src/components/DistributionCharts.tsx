import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FilterX } from 'lucide-react';
import { STATUS_ORDER, type ClaimRecord } from '../types';
import { formatPercent, getStatusMeta } from '../lib/statusMeta';

interface DistributionChartsProps {
  claims: ClaimRecord[];
  activeDocFilter: string;
  activeStatusFilter: string;
  onSelectDoc: (docName: string) => void;
  onSelectStatus: (status: string) => void;
}

const DOC_BAR_COLORS = ['#1e3a5f', '#274c77', '#3b82f6', '#60a5fa', '#93c5fd', '#cbd5e1'];

export function DistributionCharts({
  claims,
  activeDocFilter,
  activeStatusFilter,
  onSelectDoc,
  onSelectStatus,
}: DistributionChartsProps) {
  const { topDocs, statusItems, total } = useMemo(() => {
    const docMap = new Map<string, number>();
    const statusMap = new Map<string, number>();

    for (const c of claims) {
      const doc = c.documentName || '미분류';
      docMap.set(doc, (docMap.get(doc) ?? 0) + 1);
      const st = c.status || '기타';
      statusMap.set(st, (statusMap.get(st) ?? 0) + 1);
    }

    const sortedDocs = Array.from(docMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, count]) => ({
        name,
        shortName: name.length > 14 ? `${name.slice(0, 14)}…` : name,
        count,
      }));

    const orderedStatuses: Array<{ status: string; count: number }> = [];
    for (const st of STATUS_ORDER) {
      const cnt = statusMap.get(st) ?? 0;
      if (cnt > 0) {
        orderedStatuses.push({ status: st, count: cnt });
        statusMap.delete(st);
      }
    }
    for (const [st, cnt] of statusMap.entries()) {
      orderedStatuses.push({ status: st, count: cnt });
    }

    return { topDocs: sortedDocs, statusItems: orderedStatuses, total: claims.length };
  }, [claims]);

  return (
    <section
      aria-label="서류 유형 및 진행상황 분포"
      className="grid grid-cols-1 lg:grid-cols-2 gap-4"
    >
      {/* Top 6 Document Types */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">신청민원서류명 TOP 6</h2>
            <p className="text-xs text-slate-500">막대를 클릭하면 하단 목록이 해당 서류로 필터링됩니다.</p>
          </div>
          {activeDocFilter !== '전체' && (
            <button
              type="button"
              onClick={() => onSelectDoc('전체')}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer shrink-0"
            >
              <FilterX className="h-3.5 w-3.5" />
              필터 해제
            </button>
          )}
        </div>

        {topDocs.length === 0 ? (
          <div className="flex h-56 items-center justify-center rounded-xl bg-slate-50 text-sm text-slate-400">
            표시할 데이터가 없습니다.
          </div>
        ) : (
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topDocs}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 4, bottom: 4 }}
              >
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="shortName"
                  width={126}
                  tick={{ fill: '#334155', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#f8fafc' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0].payload as { name: string; count: number };
                    return (
                      <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
                        <p className="font-bold text-slate-900">{item.name}</p>
                        <p className="mt-1 text-slate-600 tabular-nums">
                          {item.count.toLocaleString()}건 ({formatPercent(item.count, total)})
                        </p>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="count"
                  radius={[0, 6, 6, 0]}
                  barSize={22}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    if (entry?.name) {
                      onSelectDoc(activeDocFilter === entry.name ? '전체' : String(entry.name));
                    }
                  }}
                >
                  {topDocs.map((entry, idx) => {
                    const isSelected = activeDocFilter === entry.name;
                    const isDimmed = activeDocFilter !== '전체' && !isSelected;
                    return (
                      <Cell
                        key={entry.name}
                        fill={isSelected ? '#2563eb' : DOC_BAR_COLORS[idx % DOC_BAR_COLORS.length]}
                        fillOpacity={isDimmed ? 0.35 : 1}
                      />
                    );
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Status Stacked Bar Distribution */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">진행상황별 분포</h2>
              <p className="text-xs text-slate-500">상태 칩이나 바를 클릭하면 하단 목록이 연동 필터링됩니다.</p>
            </div>
            {activeStatusFilter !== '전체' && (
              <button
                type="button"
                onClick={() => onSelectStatus('전체')}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer shrink-0"
              >
                <FilterX className="h-3.5 w-3.5" />
                필터 해제
              </button>
            )}
          </div>

          {statusItems.length === 0 ? (
            <div className="flex h-40 items-center justify-center rounded-xl bg-slate-50 text-sm text-slate-400">
              표시할 데이터가 없습니다.
            </div>
          ) : (
            <>
              {/* Stacked Horizontal Bar */}
              <div className="mt-4 flex h-10 w-full overflow-hidden rounded-xl bg-slate-100 ring-1 ring-slate-200/70">
                {statusItems.map((item) => {
                  const meta = getStatusMeta(item.status);
                  const pct = total > 0 ? (item.count / total) * 100 : 0;
                  const isSelected = activeStatusFilter === item.status;
                  const isDimmed = activeStatusFilter !== '전체' && !isSelected;
                  return (
                    <button
                      key={item.status}
                      type="button"
                      title={`${item.status}: ${item.count.toLocaleString()}건 (${formatPercent(item.count, total)})`}
                      onClick={() =>
                        onSelectStatus(activeStatusFilter === item.status ? '전체' : item.status)
                      }
                      style={{
                        width: `${Math.max(pct, 0.8)}%`,
                        backgroundColor: meta.chartColor,
                        opacity: isDimmed ? 0.3 : 1,
                      }}
                      className="h-full transition-all hover:brightness-110 cursor-pointer border-r border-white/40 last:border-r-0"
                      aria-label={`${item.status} ${item.count}건 필터`}
                    />
                  );
                })}
              </div>

              {/* Legend Grid (Interactive Filter Chips) */}
              <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-2">
                {statusItems.map((item) => {
                  const meta = getStatusMeta(item.status);
                  const isSelected = activeStatusFilter === item.status;
                  return (
                    <button
                      key={item.status}
                      type="button"
                      onClick={() =>
                        onSelectStatus(activeStatusFilter === item.status ? '전체' : item.status)
                      }
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'border-blue-500 bg-blue-50/70 ring-1 ring-blue-300'
                          : 'border-slate-200/80 bg-slate-50/50 hover:bg-slate-100/70'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: meta.chartColor }}
                        />
                        <span className="text-xs font-semibold text-slate-800 truncate">{item.status}</span>
                      </span>
                      <span className="text-xs font-bold text-slate-900 tabular-nums shrink-0">
                        {item.count}
                        <span className="ml-1 text-[10px] font-medium text-slate-400">
                          {formatPercent(item.count, total)}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
