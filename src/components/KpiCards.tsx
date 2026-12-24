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
      label: '총 누적 민원',
      sub: `${yearLabel} · 고유 접수번호`,
      value: total.toLocaleString(),
      unit: '건',
      badge: null,
      barColor: 'bg-[#0f223d]',
      barWidth: 100,
      topAccent: 'from-[#0f223d] to-[#2563eb]',
      icon: FileText,
      iconClass: 'text-[#0f223d] bg-slate-100 ring-1 ring-slate-200/70',
    },
    {
      label: '처리완료',
      sub: '처리완료율',
      value: completed.toLocaleString(),
      unit: '건',
      badge: formatPercent(completed, total),
      badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-200/90',
      barColor: 'bg-emerald-500',
      barWidth: pct(completed),
      topAccent: 'from-emerald-500 to-teal-400',
      icon: CheckCircle2,
      iconClass: 'text-emerald-700 bg-emerald-50 ring-1 ring-emerald-200/70',
    },
    {
      label: '진행 / 검토 중',
      sub: '접수 + 검토중',
      value: inProgress.toLocaleString(),
      unit: '건',
      badge: formatPercent(inProgress, total),
      badgeClass: 'bg-blue-50 text-blue-700 ring-blue-200/90',
      barColor: 'bg-blue-500',
      barWidth: pct(inProgress),
      topAccent: 'from-blue-600 to-sky-400',
      icon: Clock,
      iconClass: 'text-blue-700 bg-blue-50 ring-1 ring-blue-200/70',
    },
    {
      label: '불승인 · 반려',
      sub: '전체 대비 비율',
      value: rejected.toLocaleString(),
      unit: '건',
      badge: formatPercent(rejected, total),
      badgeClass: 'bg-rose-50 text-rose-700 ring-rose-200/90',
      barColor: 'bg-rose-500',
      barWidth: pct(rejected),
      topAccent: 'from-rose-500 to-red-400',
      icon: AlertCircle,
      iconClass: 'text-rose-700 bg-rose-50 ring-1 ring-rose-200/70',
    },
    {
      label: '고유 재해자 수',
      sub: '중복 제외 인원수',
      value: uniqueWorkers.toLocaleString(),
      unit: '명',
      badge: total > 0 ? `평균 ${(total / Math.max(uniqueWorkers, 1)).toFixed(1)}건/인` : null,
      badgeClass: 'bg-indigo-50 text-indigo-700 ring-indigo-200/90',
      barColor: 'bg-indigo-500',
      barWidth: total > 0 ? Math.min(100, (uniqueWorkers / total) * 100) : 0,
      topAccent: 'from-indigo-600 to-violet-400',
      icon: Users,
      iconClass: 'text-indigo-700 bg-indigo-50 ring-1 ring-indigo-200/70',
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
            className="surface-card group relative overflow-hidden rounded-2xl p-4 sm:p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
          >
            {/* Subtle top accent gradient line */}
            <div
              className={`absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${card.topAccent} opacity-90`}
              aria-hidden="true"
            />

            <div className="flex items-start justify-between gap-2">
              <span className="text-[12px] font-semibold tracking-tight text-slate-500">
                {card.label}
              </span>
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${card.iconClass}`}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
              </div>
            </div>

            <div className="mt-3 flex items-baseline gap-1">
              <span className="text-[28px] sm:text-[30px] leading-none font-bold tracking-tight text-slate-900 tabular-nums">
                {card.value}
              </span>
              <span className="text-xs font-semibold text-slate-400">{card.unit}</span>
            </div>

            {/* Mini proportion bar */}
            <div className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-500 ${card.barColor}`}
                style={{ width: `${Math.max(total > 0 ? 4 : 0, card.barWidth)}%` }}
              />
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-medium text-slate-400 truncate">{card.sub}</span>
              {card.badge && (
                <span
                  className={`shrink-0 inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset tabular-nums ${card.badgeClass}`}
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
