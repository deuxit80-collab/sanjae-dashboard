import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  GitCompare,
  PlusCircle,
  SkipForward,
  X,
} from 'lucide-react';
import type { UpsertReport } from '../types';
import { getStatusMeta } from '../lib/statusMeta';

interface UploadReportModalProps {
  report: UpsertReport | null;
  onClose: () => void;
}

export function UploadReportModal({ report, onClose }: UploadReportModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (report) {
      setShowDetails(report.updatedCount > 0 && report.updatedCount <= 20);
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [report]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onClose();
    };

    // closedby="any" 미지원 브라우저 fallback (pointerdown/up 외부 클릭)
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const handlePointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const handlePointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e) && dialog.open) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('close', handleClose);
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      dialog.addEventListener('pointerdown', handlePointerDown);
      dialog.addEventListener('pointerup', handlePointerUp);
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="upload-report-title"
      {...({ closedby: 'any' } as Record<string, string>)}
      className="w-full"
    >
      {report && (
        <div className="flex max-h-[85dvh] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200">
          {/* Header */}
          <div className="flex items-start justify-between border-b border-slate-100 bg-slate-50/80 px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <h1 id="upload-report-title" className="text-lg font-bold text-slate-900">
                  엑셀 업로드 및 병합 완료
                </h1>
                <p className="text-xs text-slate-500">
                  {report.fileNames.join(', ')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="결과 모달 닫기"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Body */}
          <div className="overflow-y-auto px-6 py-5 space-y-5">
            {/* 4 Summary Infographic Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                  <FileSpreadsheet className="h-3.5 w-3.5 text-slate-500" />
                  <span>전체 읽은 건수</span>
                </div>
                <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                  {report.totalRead.toLocaleString()}
                  <span className="ml-0.5 text-xs font-medium text-slate-500">건</span>
                </p>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-800">
                  <PlusCircle className="h-3.5 w-3.5 text-emerald-600" />
                  <span>신규 추가</span>
                </div>
                <p className="mt-2 text-2xl font-bold text-emerald-700 tabular-nums">
                  {report.insertedCount.toLocaleString()}
                  <span className="ml-0.5 text-xs font-medium text-emerald-600">건</span>
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                  <SkipForward className="h-3.5 w-3.5 text-slate-500" />
                  <span>중복 제외</span>
                </div>
                <p className="mt-2 text-2xl font-bold text-slate-700 tabular-nums">
                  {(report.skippedCount + report.internalDuplicates).toLocaleString()}
                  <span className="ml-0.5 text-xs font-medium text-slate-500">건</span>
                </p>
              </div>

              <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-blue-800">
                  <GitCompare className="h-3.5 w-3.5 text-blue-600" />
                  <span>진행상황 변경</span>
                </div>
                <p className="mt-2 text-2xl font-bold text-blue-700 tabular-nums">
                  {report.updatedCount.toLocaleString()}
                  <span className="ml-0.5 text-xs font-medium text-blue-600">건</span>
                </p>
              </div>
            </div>

            {/* Extra Metadata Note */}
            {(report.internalDuplicates > 0 ||
              report.invalidRows > 0 ||
              (report.mappedColumns && report.mappedColumns.length > 0)) && (
              <div className="space-y-1.5 rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 ring-1 ring-slate-200/80">
                {(report.internalDuplicates > 0 || report.invalidRows > 0) && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span>
                      기존 DB 동일 중복: <strong className="text-slate-900">{report.skippedCount.toLocaleString()}건</strong>
                    </span>
                    {report.internalDuplicates > 0 && (
                      <span>
                        파일 내 자체 중복 자동 제거:{' '}
                        <strong className="text-amber-700">{report.internalDuplicates.toLocaleString()}건</strong>
                      </span>
                    )}
                    {report.invalidRows > 0 && (
                      <span>
                        접수번호 누락 행 제외:{' '}
                        <strong className="text-rose-700">{report.invalidRows.toLocaleString()}건</strong>
                      </span>
                    )}
                  </div>
                )}
                {report.mappedColumns && report.mappedColumns.length > 0 && (
                  <p className="text-[11px] text-slate-500">
                    매핑 컬럼: <span className="font-mono text-slate-700">{report.mappedColumns.join(' · ')}</span>
                    {report.emptyDocCount !== undefined && report.emptyDocCount > 0 && (
                      <span className="ml-2 font-semibold text-rose-600">
                        (서류명 빈값 {report.emptyDocCount}건)
                      </span>
                    )}
                  </p>
                )}
              </div>
            )}

            {/* Status Update Details Toggle */}
            {report.updatedCount > 0 && (
              <div className="rounded-xl border border-blue-100 bg-white overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowDetails((prev) => !prev)}
                  className="flex w-full items-center justify-between bg-blue-50/50 px-4 py-3 text-sm font-semibold text-blue-900 hover:bg-blue-50 transition-colors cursor-pointer"
                >
                  <span>변경 상세 보기 ({report.updates.length}건)</span>
                  {showDetails ? (
                    <ChevronUp className="h-4 w-4 text-blue-600" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-blue-600" />
                  )}
                </button>
                {showDetails && (
                  <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                    {report.updates.map((u) => {
                      const prevMeta = getStatusMeta(u.previousStatus);
                      const nextMeta = getStatusMeta(u.newStatus);
                      return (
                        <div
                          key={u.receiptNo}
                          className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-slate-600 tabular-nums">{u.receiptNo}</span>
                            <span className="text-slate-300">|</span>
                            <span className="font-semibold text-slate-900 truncate">{u.workerName}</span>
                            <span className="hidden sm:inline text-slate-400 truncate max-w-[160px]">
                              ({u.documentName})
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className={`inline-flex items-center rounded-md px-2 py-0.5 font-medium ${prevMeta.badgeClass}`}>
                              {u.previousStatus}
                            </span>
                            <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                            <span className={`inline-flex items-center rounded-md px-2 py-0.5 font-semibold ${nextMeta.badgeClass}`}>
                              {u.newStatus}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex justify-end border-t border-slate-100 bg-slate-50/70 px-6 py-3.5">
            <button
              type="button"
              autoFocus
              onClick={() => dialogRef.current?.close()}
              className="rounded-lg bg-[#1e3a5f] px-5 py-2 text-sm font-semibold text-white hover:bg-[#162d4a] transition-colors cursor-pointer"
            >
              확인
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
