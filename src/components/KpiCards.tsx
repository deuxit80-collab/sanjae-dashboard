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

  const cards = [
    {
      label: '총 누적 민원',
      sub: `${yearLabel} 기준 고유 접수번호`,
      value: total.toLocaleString(),
      unit: '건',
      badge: null,
      icon: FileText,
      accent: 'text-[#1e3a5f] bg-[#1e3a5f]/8',
      border: 'border-slate-200/90',
    },
    {
      label: '처리완료',
      sub: '처리완료율',
      value: completed.toLocaleString(),
      unit: '건',
      badge: formatPercent(completed, total),
      badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
      icon: CheckCircle2,
      accent: 'text-emerald-700 bg-emerald-50',
      border: 'border-slate-200/90',
    },
    {
      label: '진행 / 검토 중',
      sub: '접수 + 검토중',
      value: inProgress.toLocaleString(),
      unit: '건',
      badge: formatPercent(inProgress, total),
      badgeClass: 'bg-blue-50 text-blue-700 ring-blue-200',
      icon: Clock,
      accent: 'text-blue-700 bg-blue-50',
      border: 'border-slate-200/90',
    },
    {
      label: '불승인 · 반려',
      sub: '비율',
      value: rejected.toLocaleString(),
      unit: '건',
      badge: formatPercent(rejected, total),
      badgeClass: 'bg-rose-50 text-rose-700 ring-rose-200',
      icon: AlertCircle,
      accent: 'text-rose-700 bg-rose-50',
      border: 'border-slate-200/90',
    },
    {
      label: '고유 재해자 수',
      sub: '중복 제외 인원수',
      value: uniqueWorkers.toLocaleString(),
      unit: '명',
      badge: total > 0 ? `평균 ${(total / Math.max(uniqueWorkers, 1)).toFixed(1)}건/인` : null,
      badgeClass: 'bg-slate-100 text-slate-700 ring-slate-200',
      icon: Users,
      accent: 'text-indigo-700 bg-indigo-50',
      border: 'border-slate-200/90',
    },
  ];

  return (
    <section aria-label="핵심 지표 요약" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className={`relative overflow-hidden rounded-2xl border ${card.border} bg-white p-4 shadow-xs transition-shadow hover:shadow-sm`}
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">{card.label}</span>
              <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${card.accent}`}>
                <Icon className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline gap-1">
              <span className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900 tabular-nums">
                {card.value}
              </span>
              <span className="text-xs font-medium text-slate-500">{card.unit}</span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-1">
              <span className="text-[11px] text-slate-400 truncate">{card.sub}</span>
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
