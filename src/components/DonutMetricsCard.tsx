import { useMemo } from 'react';
import type { ClaimRecord } from '../types';

interface DonutMetricsCardProps {
  claims: ClaimRecord[];
  onSelectStatus: (status: string) => void;
}

interface RingItem {
  label: string;
  desc: string;
  count: number;
  pct: number;
  color: string;
  trackColor: string;
  filterStatus: string;
}

export function DonutMetricsCard({ claims, onSelectStatus }: DonutMetricsCardProps) {
  const items = useMemo<RingItem[]>(() => {
    const total = claims.length;
    const completed = claims.filter((c) => c.status === '처리완료').length;
    const inProgress = claims.filter((c) => c.status === '접수' || c.status === '검토중').length;
    const otherClosed = claims.filter((c) => c.status === '이송' || c.status === '일부승인').length;
    const rejected = claims.filter((c) => c.status === '불승인' || c.status === '반려').length;

    const toPct = (v: number) => (total > 0 ? Math.round((v / total) * 100) : 0);

    return [
      {
        label: '처리완료율',
        desc: `${completed.toLocaleString()}건 완료`,
        count: completed,
        pct: toPct(completed),
        color: '#ea8a23',
        trackColor: '#f3e5d5',
        filterStatus: '처리완료',
      },
      {
        label: '이송·일부승인',
        desc: `${otherClosed.toLocaleString()}건`,
        count: otherClosed,
        pct: toPct(otherClosed),
        color: '#4d94b8',
        trackColor: '#d9ebf3',
        filterStatus: '이송',
      },
      {
        label: '진행·불승인 외',
        desc: `진행 ${inProgress} · 불승인/반려 ${rejected}`,
        count: inProgress + rejected,
        pct: toPct(inProgress + rejected),
        color: '#429b73',
        trackColor: '#d7efe4',
        filterStatus: '검토중',
      },
    ];
  }, [claims]);

  const radius = 38;
  const stroke = 9;
  const circumference = 2 * Math.PI * radius;

  return (
    <section
      aria-label="핵심 비율 도넛 차트"
      className="surface-card rounded-2xl p-5 flex flex-col justify-between"
    >
      <div className="mb-4">
        <h2 className="text-sm font-bold tracking-tight text-stone-800 uppercase">
          민원 처리 비율 요약
        </h2>
        <p className="mt-0.5 text-[11px] text-stone-400">
          동그라미 그래프를 클릭하면 하단 목록이 필터링됩니다.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3 items-center justify-items-center my-auto py-1">
        {items.map((item) => {
          const offset = circumference - (Math.max(item.pct, 0) / 100) * circumference;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => onSelectStatus(item.filterStatus)}
              className="group flex flex-col items-center text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-600 rounded-xl"
            >
              <div className="relative h-24 w-24 sm:h-28 sm:w-28 transition-transform duration-200 group-hover:scale-105">
                <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
                  <circle
                    cx="50"
                    cy="50"
                    r={radius}
                    fill="none"
                    stroke={item.trackColor}
                    strokeWidth={stroke}
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r={radius}
                    fill="none"
                    stroke={item.color}
                    strokeWidth={stroke}
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={offset}
                    className="transition-all duration-700 ease-out"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xl sm:text-2xl font-extrabold text-stone-900 tabular-nums leading-none">
                    {item.pct}
                    <span className="text-xs font-bold text-stone-400">%</span>
                  </span>
                  <span className="mt-0.5 text-[10px] font-semibold text-stone-400 tabular-nums">
                    {item.count.toLocaleString()}건
                  </span>
                </div>
              </div>
              <p className="mt-2.5 text-xs font-bold text-stone-800">{item.label}</p>
              <p className="mt-0.5 text-[10px] text-stone-400 truncate max-w-[108px]">
                {item.desc}
              </p>
            </button>
          );
        })}
      </div>
    </section>
  );
}
