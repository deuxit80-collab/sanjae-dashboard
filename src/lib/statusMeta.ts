export interface StatusMeta {
  label: string;
  badgeClass: string;
  dotColor: string;
  chartColor: string;
}

const STATUS_META_MAP: Record<string, StatusMeta> = {
  처리완료: {
    label: '처리완료',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
    dotColor: 'bg-emerald-500',
    chartColor: '#10b981',
  },
  검토중: {
    label: '검토중',
    badgeClass: 'bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-200',
    dotColor: 'bg-blue-500',
    chartColor: '#3b82f6',
  },
  접수: {
    label: '접수',
    badgeClass: 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200',
    dotColor: 'bg-sky-500',
    chartColor: '#0ea5e9',
  },
  불승인: {
    label: '불승인',
    badgeClass: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200',
    dotColor: 'bg-rose-500',
    chartColor: '#e11d48',
  },
  반려: {
    label: '반려',
    badgeClass: 'bg-red-50 text-red-700 ring-1 ring-inset ring-red-200',
    dotColor: 'bg-red-500',
    chartColor: '#f43f5e',
  },
  이송: {
    label: '이송',
    badgeClass: 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200',
    dotColor: 'bg-amber-500',
    chartColor: '#f59e0b',
  },
  일부승인: {
    label: '일부승인',
    badgeClass: 'bg-orange-50 text-orange-800 ring-1 ring-inset ring-orange-200',
    dotColor: 'bg-orange-500',
    chartColor: '#f97316',
  },
  기타: {
    label: '기타',
    badgeClass: 'bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200',
    dotColor: 'bg-slate-400',
    chartColor: '#94a3b8',
  },
};

export function getStatusMeta(status: string): StatusMeta {
  return (
    STATUS_META_MAP[status] ?? {
      label: status || '기타',
      badgeClass: 'bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200',
      dotColor: 'bg-slate-400',
      chartColor: '#94a3b8',
    }
  );
}

export function formatPercent(part: number, total: number): string {
  if (total <= 0) return '0.0%';
  return `${((part / total) * 100).toFixed(1)}%`;
}
