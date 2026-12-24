import { useEffect, useMemo, useRef } from 'react';
import {
  ArrowRight,
  Calendar,
  Clock,
  FileText,
  History,
  UserRound,
  X,
} from 'lucide-react';
import type { ClaimRecord } from '../types';
import { getStatusMeta } from '../lib/statusMeta';

interface WorkerTimelineDrawerProps {
  workerName: string | null;
  allClaims: ClaimRecord[];
  onClose: () => void;
}

export function WorkerTimelineDrawer({
  workerName,
  allClaims,
  onClose,
}: WorkerTimelineDrawerProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  const workerData = useMemo(() => {
    if (!workerName) return null;
    const records = allClaims
      .filter((c) => c.workerName === workerName)
      .sort(
        (a, b) =>
          b.receiptDate.localeCompare(a.receiptDate) || b.receiptNo.localeCompare(a.receiptNo)
      );

    if (records.length === 0) return null;

    const accidentDates = Array.from(
      new Set(records.map((r) => r.accidentDate).filter(Boolean))
    ).sort();
    const dates = records.map((r) => r.receiptDate).filter(Boolean).sort();
    const pendingCount = records.filter(
      (r) => r.status === '접수' || r.status === '검토중'
    ).length;
    const completedCount = records.filter((r) => r.status === '처리완료').length;

    const docCounts = new Map<string, number>();
    for (const r of records) {
      docCounts.set(r.documentName, (docCounts.get(r.documentName) ?? 0) + 1);
    }
    const topDocs = Array.from(docCounts.entries()).sort((a, b) => b[1] - a[1]);

    return {
      records,
      accidentDates,
      firstDate: dates[0] ?? '-',
      lastDate: dates[dates.length - 1] ?? '-',
      pendingCount,
      completedCount,
      topDocs,
    };
  }, [workerName, allClaims]);

  useEffect(() => {
    if (!workerName) return;
    closeBtnRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [workerName, onClose]);

  if (!workerName || !workerData) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <button
        type="button"
        aria-label="재해자 타임라인 닫기"
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/35 backdrop-blur-[1px] cursor-pointer"
      />

      {/* Drawer Panel */}
      <aside
        aria-label={`${workerName} 재해자 이력 타임라인`}
        className="relative z-10 flex h-full w-full max-w-xl flex-col bg-white shadow-2xl border-l border-slate-200"
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-100 bg-slate-50/90 px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1e3a5f] text-white">
              <UserRound className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-slate-900 truncate">{workerName}</h2>
              <p className="text-xs text-slate-500">
                전체 누적 이력 타임라인 ({workerData.records.length}건)
              </p>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="패널 닫기"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Profile Summary */}
        <div className="border-b border-slate-100 bg-white px-5 py-4 space-y-3">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-slate-50 px-3 py-2.5 ring-1 ring-slate-200/70">
              <span className="text-[11px] font-medium text-slate-500">총 청구/접수</span>
              <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                {workerData.records.length}
                <span className="ml-0.5 text-xs font-normal text-slate-500">건</span>
              </p>
            </div>
            <div className="rounded-xl bg-emerald-50/70 px-3 py-2.5 ring-1 ring-emerald-200/70">
              <span className="text-[11px] font-medium text-emerald-700">처리완료</span>
              <p className="mt-1 text-lg font-bold text-emerald-800 tabular-nums">
                {workerData.completedCount}
                <span className="ml-0.5 text-xs font-normal text-emerald-600">건</span>
              </p>
            </div>
            <div className="rounded-xl bg-blue-50/70 px-3 py-2.5 ring-1 ring-blue-200/70">
              <span className="text-[11px] font-medium text-blue-700">현재 미결</span>
              <p className="mt-1 text-lg font-bold text-blue-800 tabular-nums">
                {workerData.pendingCount}
                <span className="ml-0.5 text-xs font-normal text-blue-600">건</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-600">
            <div className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <span className="text-slate-500">접수기간:</span>
              <span className="font-semibold text-slate-800 tabular-nums">
                {workerData.firstDate} ~ {workerData.lastDate}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              <span className="text-slate-500">재해일자:</span>
              <span className="font-semibold text-slate-800 tabular-nums">
                {workerData.accidentDates.length > 0 ? workerData.accidentDates.join(', ') : '-'}
              </span>
            </div>
          </div>

          {/* Document pattern chips */}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {workerData.topDocs.map(([doc, count]) => (
              <span
                key={doc}
                className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
              >
                <FileText className="h-3 w-3 text-slate-400" />
                <span>{doc}</span>
                <strong className="text-[#1e3a5f] tabular-nums">{count}</strong>
              </span>
            ))}
          </div>
        </div>

        {/* Vertical Timeline List */}
        <div className="flex-1 overflow-y-auto px-5 py-5 bg-slate-50/40">
          <p className="mb-3 text-xs font-semibold text-slate-500">
            최신 접수일 순 타임라인 (장기·반복 청구 흐름 확인)
          </p>

          <ol className="relative border-l-2 border-slate-200 ml-2.5 space-y-4">
            {workerData.records.map((rec) => {
              const meta = getStatusMeta(rec.status);
              return (
                <li key={rec.receiptNo} className="ml-5 relative">
                  <span
                    className={`absolute -left-[27px] top-3 h-3 w-3 rounded-full ring-4 ring-white ${meta.dotColor}`}
                    aria-hidden="true"
                  />
                  <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs hover:border-blue-200 transition-colors">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-700 tabular-nums">
                        {rec.receiptDate}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {rec.lastSyncType === 'new' && (
                          <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                            신규
                          </span>
                        )}
                        {rec.lastSyncType === 'updated' && (
                          <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-700">
                            변경
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                        >
                          {rec.status}
                        </span>
                      </div>
                    </div>

                    <p className="mt-1.5 text-sm font-bold text-slate-900">{rec.documentName}</p>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                      <span className="font-mono tabular-nums">접수번호: {rec.receiptNo}</span>
                      {rec.accidentDate && (
                        <span className="tabular-nums">재해일: {rec.accidentDate}</span>
                      )}
                      {rec.agentName && <span>대리인: {rec.agentName}</span>}
                    </div>

                    {rec.changeHistory.length > 0 && (
                      <div className="mt-2.5 rounded-lg bg-blue-50/70 px-2.5 py-2 text-[11px] text-blue-900 ring-1 ring-blue-100 space-y-1">
                        <div className="flex items-center gap-1 font-semibold text-blue-800">
                          <History className="h-3 w-3" />
                          <span>상태 변경 이력</span>
                        </div>
                        {rec.changeHistory.map((log, i) => (
                          <div key={`${rec.receiptNo}_log_${i}`} className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium">{log.previousStatus}</span>
                            <ArrowRight className="h-3 w-3 text-blue-500" />
                            <span className="font-bold">{log.newStatus}</span>
                            <span className="text-blue-600/80 tabular-nums">
                              ({log.updatedAt.slice(0, 10)})
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </aside>
    </div>
  );
}
