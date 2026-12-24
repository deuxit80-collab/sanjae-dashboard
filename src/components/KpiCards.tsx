import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  Users,
} from 'lucide-react';
import type { ClaimRecord } from '../types';
import { formatPercent } from '../lib/statusMeta';

interface KpiCardsProps {
  claims: ClaimRecord[];
  yearLabel: string;
}

export function KpiCards({ claims, yearLabel }: KpiCardsProps) {
  const total = claims.length;
  const completed = claims.filter((c) => c.status === '처리완료').length;
  const inProgress = claims.filter((c) => c.status === '접수' || c.status === '검토중').length;
  const rejected = claims.filter((c) => c.status === '불승인' || c.status === '반려').length;
  const uniqueWorkers = new Set(claims.map((c) => c.workerName).filter(Boolean)).size;

  const pct = (part: number) => (total > 0 ? Math.min(100, (part / total) * 100) : 0);

  const cards = [
    {
      index: '01',
      label: '총 누적 민원',
      sub: `${yearLabel} · 고유 접수번호`,
      value: total.toLocaleString(),
      unit: '건',
      badge: null,
      barColor: 'bg-[#0d3b36]',
      barWidth: 100,
      topAccent: 'bg-[#0d3b36]',
      icon: FileText,
      iconClass: 'text-[#0d3b36] bg-[#eef5f3] ring-1 ring-[#cce0db]',
    },
    {
      index: '02',
      label: '처리완료',
      sub: '처리완료율',
      value: completed.toLocaleString(),
      unit: '건',
      badge: formatPercent(completed, total),
      badgeClass: 'bg-teal-50 text-teal-800 ring-teal-200',
      barColor: 'bg-teal-600',
      barWidth: pct(completed),
      topAccent: 'bg-teal-600',
      icon: CheckCircle2,
      iconClass: 'text-teal-700 bg-teal-50 ring-1 ring-teal-200/80',
    },
    {
      index: '03',
      label: '진행 / 검토 중',
      sub: '접수 + 검토중',
      value: inProgress.toLocaleString(),
      unit: '건',
      badge: formatPercent(inProgress, total),
      badgeClass: 'bg-amber-50 text-amber-800 ring-amber-200',
      barColor: 'bg-amber-500',
      barWidth: pct(inProgress),
      topAccent: 'bg-amber-500',
      icon: Clock,
      iconClass: 'text-amber-700 bg-amber-50 ring-1 ring-amber-200/80',
    },
    {
      index: '04',
      label: '불승인 · 반려',
      sub: '전체 대비 비율',
      value: rejected.toLocaleString(),
      unit: '건',
      badge: formatPercent(rejected, total),
      badgeClass: 'bg-rose-50 text-rose-800 ring-rose-200',
      barColor: 'bg-rose-500',
      barWidth: pct(rejected),
      topAccent: 'bg-rose-500',
      icon: AlertCircle,
      iconClass: 'text-rose-700 bg-rose-50 ring-1 ring-rose-200/80',
    },
    {
      index: '05',
      label: '고유 재해자 수',
      sub: '중복 제외 인원수',
      value: uniqueWorkers.toLocaleString(),
      unit: '명',
      badge: total > 0 ? `평균 ${(total / Math.max(uniqueWorkers, 1)).toFixed(1)}건/인` : null,
      badgeClass: 'bg-stone-100 text-stone-700 ring-stone-200',
      barColor: 'bg-stone-500',
      barWidth: total > 0 ? Math.min(100, (uniqueWorkers / total) * 100) : 0,
      topAccent: 'bg-stone-500',
      icon: Users,
      iconClass: 'text-stone-700 bg-stone-100 ring-1 ring-stone-200',
    },
  ];

  return (
    <section
      aria-label="핵심 지표 요약"
      className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3.5 sm:gap-4"
    >
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="surface-card group relative overflow-hidden rounded-xl p-4 sm:p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
          >
            {/* 정갈한 리포트 상단 헤어라인 */}
            <div className={`absolute inset-x-0 top-0 h-[3px] ${card.topAccent}`} aria-hidden="true" />

            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[10px] font-bold tracking-widest text-stone-400 tabular-nums">
                  NO. {card.index}
                </span>
                <p className="mt-0.5 text-[12px] font-bold tracking-tight text-stone-600">
                  {card.label}
                </p>
              </div>
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${card.iconClass}`}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={1.9} />
              </div>
            </div>

            <div className="mt-3.5 flex items-baseline gap-1">
              <span className="text-[28px] sm:text-[31px] leading-none font-bold tracking-tight text-stone-900 tabular-nums">
                {card.value}
              </span>
              <span className="text-xs font-semibold text-stone-400">{card.unit}</span>
            </div>

            {/* Thin report meter */}
            <div className="mt-3.5 h-1 w-full overflow-hidden rounded-full bg-stone-100">
              <div
                className={`h-full rounded-full transition-all duration-500 ${card.barColor}`}
                style={{ width: `${Math.max(total > 0 ? 4 : 0, card.barWidth)}%` }}
              />
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-medium text-stone-400 truncate">{card.sub}</span>
              {card.badge && (
                <span
                  className={`shrink-0 inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset tabular-nums ${card.badgeClass}`}
                >
                  {card.badge}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
}
