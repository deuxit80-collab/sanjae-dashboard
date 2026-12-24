import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ClaimRecord } from '../types';

interface TrendAreaChartProps {
  claims: ClaimRecord[];
  onSelectDoc: (docName: string) => void;
}

const MINI_COLORS = ['#ea8a23', '#7c4d90', '#4d94b8'];

export function TrendAreaChart({ claims, onSelectDoc }: TrendAreaChartProps) {
  const { monthlyData, top3Docs } = useMemo(() => {
    const mCounts = new Map<number, number>();
    const docCounts = new Map<string, number>();

    for (const c of claims) {
      if (c.receiptDate && c.receiptDate.length >= 7) {
        const m = Number(c.receiptDate.slice(5, 7));
        if (m >= 1 && m <= 12) {
          mCounts.set(m, (mCounts.get(m) ?? 0) + 1);
        }
      }
      if (c.documentName) {
        docCounts.set(c.documentName, (docCounts.get(c.documentName) ?? 0) + 1);
      }
    }

    const data = Array.from({ length: 12 }, (_, idx) => {
      const m = idx + 1;
      return {
        month: `${m}월`,
        count: mCounts.has(m) ? mCounts.get(m)! : null,
      };
    });

    const total = claims.length || 1;
    const docs = Array.from(docCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, count], idx) => ({
        name,
        shortName: name.length > 9 ? `${name.slice(0, 9)}…` : name,
        count,
        pct: Math.round((count / total) * 100),
        color: MINI_COLORS[idx % MINI_COLORS.length],
      }));

    return { monthlyData: data, top3Docs: docs };
  }, [claims]);

  const radius = 24;
  const stroke = 5.5;
  const circumference = 2 * Math.PI * radius;

  return (
    <section
      aria-label="월별 추이 웨이브 및 TOP 3 서류 비중"
      className="surface-card rounded-2xl p-5 flex flex-col justify-between gap-4"
    >
      <div>
        <h2 className="text-sm font-bold tracking-tight text-stone-800 uppercase">
          월별 접수 흐름 & 주요 서류 비중
        </h2>
        <p className="mt-0.5 text-[11px] text-stone-400">
          선택된 기간의 월별 접수 곡선과 상위 3개 서류 점유율
        </p>
      </div>

      <div className="h-44 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={monthlyData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="warmAmberWave" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#ea8a23" stopOpacity={0.62} />
                <stop offset="95%" stopColor="#ea8a23" stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ece8e0" />
            <XAxis
              dataKey="month"
              tick={{ fill: '#78716c', fontSize: 11 }}
              axisLine={{ stroke: '#e4e0d6' }}
              tickLine={false}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fill: '#78716c', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                const val = payload[0].value;
                return (
                  <div className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs shadow-lg">
                    <p className="font-bold text-stone-900">{label}</p>
                    <p className="mt-0.5 text-amber-700 font-semibold tabular-nums">
                      {val !== null && val !== undefined ? `${val}건 접수` : '데이터 없음'}
                    </p>
                  </div>
                );
              }}
            />
            <Area
              type="monotone"
              dataKey="count"
              stroke="#c96f16"
              strokeWidth={2.5}
              fill="url(#warmAmberWave)"
              connectNulls={false}
              dot={{ r: 3, fill: '#fff', stroke: '#c96f16', strokeWidth: 2 }}
              activeDot={{ r: 5, fill: '#ea8a23' }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Bottom 3 mini donut rings */}
      <div className="grid grid-cols-3 gap-2 border-t border-stone-100 pt-3.5">
        {top3Docs.map((doc) => {
          const offset = circumference - (doc.pct / 100) * circumference;
          return (
            <button
              key={doc.name}
              type="button"
              onClick={() => onSelectDoc(doc.name)}
              title={`${doc.name} (${doc.count}건)`}
              className="group flex flex-col items-center text-center cursor-pointer rounded-lg p-1 hover:bg-stone-50 transition-colors"
            >
              <div className="relative h-14 w-14">
                <svg viewBox="0 0 60 60" className="h-full w-full -rotate-90">
                  <circle
                    cx="30"
                    cy="30"
                    r={radius}
                    fill="none"
                    stroke="#ece8e0"
                    strokeWidth={stroke}
                  />
                  <circle
                    cx="30"
                    cy="30"
                    r={radius}
                    fill="none"
                    stroke={doc.color}
                    strokeWidth={stroke}
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={offset}
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-xs font-extrabold text-stone-900 tabular-nums">
                  {doc.pct}%
                </span>
              </div>
              <span className="mt-1.5 text-[10px] font-bold text-stone-700 truncate max-w-[92px]">
                {doc.shortName}
              </span>
              <span className="text-[10px] text-stone-400 tabular-nums">{doc.count}건</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
