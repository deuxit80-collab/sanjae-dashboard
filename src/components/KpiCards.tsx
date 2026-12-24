import {
  ArrowUpRight,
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
      value: total.toLocaleString(),
      unit: '건',
      sub: `${yearLabel} · 재해자 ${uniqueWorkers.toLocaleString()}명`,
      bg: 'bg-gradient-to-br from-[#f59e0b] via-[#ea8a23] to-[#d97724]',
      shadow: 'shadow-[0_10px_24px_-10px_rgba(217,119,36,0.55)]',
      icon: FileText,
    },
    {
      label: '진행 / 검토 중',
      value: inProgress.toLocaleString(),
      unit: '건',
      sub: `전체 대비 ${formatPercent(inProgress, total)}`,
      bg: 'bg-gradient-to-br from-[#56a3c7] via-[#4d94b8] to-[#3f7ea3]',
      shadow: 'shadow-[0_10px_24px_-10px_rgba(63,126,163,0.55)]',
      icon: Clock,
    },
    {
      label: '처리완료',
      value: completed.toLocaleString(),
      unit: '건',
      sub: `완료율 ${formatPercent(completed, total)}`,
      bg: 'bg-gradient-to-br from-[#4ead83] via-[#429b73] to-[#358561]',
      shadow: 'shadow-[0_10px_24px_-10px_rgba(53,133,97,0.55)]',
      icon: CheckCircle2,
    },
    {
      label: '불승인 · 반려',
      value: rejected.toLocaleString(),
      unit: '건',
      sub: `비율 ${formatPercent(rejected, total)}`,
      bg: 'bg-gradient-to-br from-[#8b5a9f] via-[#7c4d90] to-[#683d7b]',
      shadow: 'shadow-[0_10px_24px_-10px_rgba(104,61,123,0.55)]',
      icon: AlertCircle,
    },
  ];

  return (
    <section aria-label="핵심 지표 요약" className="grid grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className={`relative overflow-hidden rounded-2xl p-4 sm:p-5 text-white transition-transform duration-200 hover:-translate-y-0.5 ${card.bg} ${card.shadow}`}
          >
            {/* Soft decorative circle */}
            <div
              className="pointer-events-none absolute -right-5 -bottom-6 h-24 w-24 rounded-full bg-white/12"
              aria-hidden="true"
            />
            <div className="flex items-start justify-between gap-2 relative z-10">
              <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-white/90">
                <Icon className="h-3.5 w-3.5 opacity-90" />
                <span>{card.label}</span>
              </div>
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-white/22 text-white">
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
            </div>

            <div className="mt-2.5 flex items-baseline gap-1 relative z-10">
              <span className="text-[28px] sm:text-[32px] font-extrabold leading-none tracking-tight tabular-nums">
                {card.value}
              </span>
              <span className="text-xs font-semibold text-white/85">{card.unit}</span>
            </div>

            <div className="mt-2.5 flex items-center gap-1 text-[11px] font-medium text-white/85 relative z-10 truncate">
              {card.label === '총 누적 민원' && <Users className="h-3 w-3 shrink-0 opacity-90" />}
              <span className="truncate tabular-nums">{card.sub}</span>
            </div>
          </div>
        );
      })}
    </section>
  );
}
