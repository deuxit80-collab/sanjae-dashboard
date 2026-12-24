import { useMemo, useState } from 'react';
import { Calendar, ChevronRight, Search, UserRound } from 'lucide-react';
import type { ClaimRecord } from '../types';

interface WorkerDirectoryViewProps {
  allClaims: ClaimRecord[];
  onSelectWorker: (workerName: string) => void;
}

interface WorkerSummary {
  workerName: string;
  total: number;
  pending: number;
  completed: number;
  rejected: number;
  firstDate: string;
  lastDate: string;
  accidentDates: string[];
  latestDoc: string;
}

export function WorkerDirectoryView({ allClaims, onSelectWorker }: WorkerDirectoryViewProps) {
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'count' | 'recent' | 'pending'>('count');

  const workers = useMemo<WorkerSummary[]>(() => {
    const map = new Map<string, ClaimRecord[]>();
    for (const c of allClaims) {
      if (!c.workerName) continue;
      const list = map.get(c.workerName) ?? [];
      list.push(c);
      map.set(c.workerName, list);
    }

    const q = query.trim().toUpperCase();
    const summaries: WorkerSummary[] = [];

    for (const [workerName, list] of map.entries()) {
      if (q) {
        const hit =
          workerName.includes(q) ||
          list.some(
            (r) =>
              r.receiptNo.includes(q) ||
              r.documentName.toUpperCase().includes(q) ||
              r.agentName.toUpperCase().includes(q)
          );
        if (!hit) continue;
      }

      const sorted = list.slice().sort((a, b) => b.receiptDate.localeCompare(a.receiptDate));
      const dates = sorted.map((r) => r.receiptDate).filter(Boolean);
      summaries.push({
        workerName,
        total: list.length,
        pending: list.filter((r) => r.status === '접수' || r.status === '검토중').length,
        completed: list.filter((r) => r.status === '처리완료').length,
        rejected: list.filter((r) => r.status === '불승인' || r.status === '반려').length,
        firstDate: dates[dates.length - 1] ?? '-',
        lastDate: dates[0] ?? '-',
        accidentDates: Array.from(new Set(list.map((r) => r.accidentDate).filter(Boolean))).sort(),
        latestDoc: sorted[0]?.documentName ?? '',
      });
    }

    return summaries.sort((a, b) => {
      if (sortBy === 'pending') return b.pending - a.pending || b.total - a.total;
      if (sortBy === 'recent') return b.lastDate.localeCompare(a.lastDate) || b.total - a.total;
      return b.total - a.total || b.lastDate.localeCompare(a.lastDate);
    });
  }, [allClaims, query, sortBy]);

  return (
    <section aria-label="재해자별 이력 디렉토리" className="space-y-4">
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="재해자명, 접수번호, 서류명, 대리인명 검색..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-slate-500 mr-1 hidden sm:inline">정렬:</span>
          {[
            { key: 'count', label: '청구 건수순' },
            { key: 'recent', label: '최근 접수순' },
            { key: 'pending', label: '미결 건수순' },
          ].map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setSortBy(opt.key as 'count' | 'recent' | 'pending')}
              className={`rounded-lg px-2.5 py-1.5 font-semibold transition-colors cursor-pointer ${
                sortBy === opt.key
                  ? 'bg-[#1e3a5f] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {workers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center text-sm text-slate-400">
          일치하는 재해자 이력이 없습니다.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {workers.map((w) => (
            <button
              key={w.workerName}
              type="button"
              onClick={() => onSelectWorker(w.workerName)}
              className="group text-left rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs transition-all hover:border-blue-300 hover:shadow-md cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#1e3a5f] group-hover:bg-blue-50">
                    <UserRound className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">{w.workerName}</p>
                    <p className="text-[11px] text-slate-500 truncate">최근: {w.latestDoc}</p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-blue-600 shrink-0 mt-1 transition-colors" />
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-semibold tabular-nums">
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-800">
                  총 {w.total}건
                </span>
                <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-emerald-700">
                  완료 {w.completed}
                </span>
                {w.pending > 0 && (
                  <span className="rounded-md bg-blue-50 px-2 py-0.5 text-blue-700">
                    미결 {w.pending}
                  </span>
                )}
                {w.rejected > 0 && (
                  <span className="rounded-md bg-rose-50 px-2 py-0.5 text-rose-700">
                    불승인/반려 {w.rejected}
                  </span>
                )}
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 tabular-nums">
                <span className="flex items-center gap-1 truncate">
                  <Calendar className="h-3 w-3 shrink-0" />
                  {w.firstDate} ~ {w.lastDate}
                </span>
                {w.accidentDates.length > 0 && (
                  <span className="shrink-0 text-slate-400">
                    재해일 {w.accidentDates.length > 1 ? `${w.accidentDates.length}건` : w.accidentDates[0]}
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
