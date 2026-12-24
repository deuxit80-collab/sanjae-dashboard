import { useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  Users,
} from 'lucide-react';
import type { ClaimRecord } from '../types';
import { getStatusMeta } from '../lib/statusMeta';

interface RightCalendarPanelProps {
  allClaims: ClaimRecord[];
  onSelectWorker: (workerName: string) => void;
  onOpenUpload: () => void;
  onViewAllClaims: () => void;
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export function RightCalendarPanel({
  allClaims,
  onSelectWorker,
  onOpenUpload,
  onViewAllClaims,
}: RightCalendarPanelProps) {
  // 초기 표시 월은 DB에서 가장 최근 접수일이 있는 월 (없으면 현재 월)
  const latestDate = useMemo(() => {
    let max = '';
    for (const c of allClaims) {
      if (c.receiptDate && c.receiptDate > max) max = c.receiptDate;
    }
    return max;
  }, [allClaims]);

  const [cursor, setCursor] = useState<{ year: number; month: number }>(() => {
    if (latestDate && /^\d{4}-\d{2}/.test(latestDate)) {
      return { year: Number(latestDate.slice(0, 4)), month: Number(latestDate.slice(5, 7)) - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const [selectedDay, setSelectedDay] = useState<string>(() => latestDate || '');

  // 날짜별 민원 매핑
  const byDate = useMemo(() => {
    const map = new Map<string, ClaimRecord[]>();
    for (const c of allClaims) {
      if (!c.receiptDate) continue;
      const list = map.get(c.receiptDate) ?? [];
      list.push(c);
      map.set(c.receiptDate, list);
    }
    return map;
  }, [allClaims]);

  // 해당 월 달력 그리드 계산
  const calendarCells = useMemo(() => {
    const first = new Date(cursor.year, cursor.month, 1);
    const startWeekday = first.getDay();
    const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
    const prevMonthDays = new Date(cursor.year, cursor.month, 0).getDate();

    const cells: Array<{ dateStr: string; day: number; inMonth: boolean; count: number }> = [];

    // 이전 달 빈 칸
    for (let i = startWeekday - 1; i >= 0; i -= 1) {
      const d = prevMonthDays - i;
      const prev = new Date(cursor.year, cursor.month - 1, d);
      const dateStr = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ dateStr, day: d, inMonth: false, count: byDate.get(dateStr)?.length ?? 0 });
    }

    // 현재 달
    for (let d = 1; d <= daysInMonth; d += 1) {
      const dateStr = `${cursor.year}-${String(cursor.month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ dateStr, day: d, inMonth: true, count: byDate.get(dateStr)?.length ?? 0 });
    }

    // 다음 달 빈 칸 (6주/42칸 고정 또는 마지막 주 채우기)
    const remainder = cells.length % 7;
    if (remainder !== 0) {
      const need = 7 - remainder;
      for (let d = 1; d <= need; d += 1) {
        const next = new Date(cursor.year, cursor.month + 1, d);
        const dateStr = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        cells.push({ dateStr, day: d, inMonth: false, count: byDate.get(dateStr)?.length ?? 0 });
      }
    }

    return cells;
  }, [cursor, byDate]);

  const monthTotal = useMemo(() => {
    const prefix = `${cursor.year}-${String(cursor.month + 1).padStart(2, '0')}`;
    let count = 0;
    for (const [k, v] of byDate.entries()) {
      if (k.startsWith(prefix)) count += v.length;
    }
    return count;
  }, [cursor, byDate]);

  const activeDayStr = selectedDay || latestDate;
  const activeDayRecords = activeDayStr ? (byDate.get(activeDayStr) ?? []) : [];
  const pendingTotal = useMemo(
    () => allClaims.filter((c) => c.status === '접수' || c.status === '검토중').length,
    [allClaims]
  );

  const shiftMonth = (delta: number) => {
    setCursor((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  return (
    <aside aria-label="접수 달력 및 요약 패널" className="space-y-4">
      {/* Calendar Card */}
      <div className="surface-card rounded-2xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
              Calendar
            </p>
            <h2 className="text-sm font-bold text-stone-800 tabular-nums">
              {cursor.year}년 {cursor.month + 1}월 ({monthTotal}건)
            </h2>
          </div>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#4ead83] text-white shadow-xs">
            <CalendarDays className="h-4 w-4" />
          </div>
        </div>

        {/* Month Navigation */}
        <div className="flex items-center justify-between mb-2.5">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="이전 달"
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-xs font-bold text-stone-700 tabular-nums">
            {cursor.year}.{String(cursor.month + 1).padStart(2, '0')}
          </span>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="다음 달"
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Weekdays */}
        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-stone-400 mb-1">
          {WEEKDAYS.map((w, i) => (
            <span
              key={w}
              className={i === 0 ? 'text-rose-400' : i === 6 ? 'text-sky-500' : ''}
            >
              {w}
            </span>
          ))}
        </div>

        {/* Day Cells */}
        <div className="grid grid-cols-7 gap-1 text-center">
          {calendarCells.map((cell) => {
            const isSelected = cell.dateStr === activeDayStr;
            const hasData = cell.count > 0;
            const heatClass = !cell.inMonth
              ? 'text-stone-300'
              : isSelected
                ? 'bg-[#ea8a23] text-white font-bold shadow-xs'
                : cell.count >= 6
                  ? 'bg-[#0d3b36] text-white font-semibold'
                  : cell.count >= 3
                    ? 'bg-[#cce5dc] text-[#0d3b36] font-semibold'
                    : hasData
                      ? 'bg-[#e8f2ee] text-[#115e59] font-semibold'
                      : 'text-stone-600 hover:bg-stone-100';

            return (
              <button
                key={cell.dateStr}
                type="button"
                onClick={() => setSelectedDay(cell.dateStr)}
                title={hasData ? `${cell.dateStr}: ${cell.count}건 접수` : cell.dateStr}
                className={`relative flex flex-col items-center justify-center h-9 rounded-lg text-[11px] tabular-nums transition-colors cursor-pointer ${heatClass}`}
              >
                <span>{cell.day}</span>
                {hasData && (
                  <span
                    className={`h-1 w-1 rounded-full mt-0.5 ${
                      isSelected || cell.count >= 6 ? 'bg-amber-200' : 'bg-[#0d3b36]'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex items-center justify-end gap-2 text-[10px] text-stone-400">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#e8f2ee] ring-1 ring-teal-200" />
            1~2건
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#cce5dc]" />
            3~5건
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#0d3b36]" />
            6건+
          </span>
        </div>
      </div>

      {/* Selected Day Detail Card (Blue-Teal Solid Card like Reference) */}
      <div className="rounded-2xl bg-gradient-to-br from-[#56a3c7] to-[#3f86a8] p-5 text-white shadow-[0_10px_24px_-12px_rgba(63,134,168,0.6)] space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold text-white/80 uppercase tracking-wide">
              {activeDayStr || '날짜 선택'}
            </p>
            <p className="mt-0.5 text-2xl font-extrabold tabular-nums">
              {activeDayRecords.length}건 접수
            </p>
          </div>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/20">
            <Clock className="h-4 w-4" />
          </div>
        </div>

        {activeDayRecords.length === 0 ? (
          <p className="text-xs text-white/80 py-2">해당 날짜에 접수된 민원이 없습니다.</p>
        ) : (
          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
            {activeDayRecords.slice(0, 6).map((rec) => {
              const meta = getStatusMeta(rec.status);
              return (
                <button
                  key={rec.receiptNo}
                  type="button"
                  onClick={() => onSelectWorker(rec.workerName)}
                  className="flex w-full items-center justify-between gap-2 rounded-lg bg-white/15 hover:bg-white/25 px-2.5 py-1.5 text-left text-[11px] transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <span className="font-bold text-white">{rec.workerName}</span>
                    <span className="ml-1.5 text-white/80 truncate">{rec.documentName}</span>
                  </div>
                  <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}>
                    {rec.status}
                  </span>
                </button>
              );
            })}
            {activeDayRecords.length > 6 && (
              <p className="text-[10px] text-white/75 text-right">
                외 {activeDayRecords.length - 6}건 더 있음
              </p>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={onViewAllClaims}
          className="w-full rounded-xl bg-[#6f3f87] hover:bg-[#5f3474] py-2 text-xs font-bold text-white shadow-sm transition-colors cursor-pointer"
        >
          전체 민원 목록 보기
        </button>
      </div>

      {/* Quick Action Card (Mint Green Solid Card like Reference) */}
      <div className="rounded-2xl bg-gradient-to-br from-[#5ab38a] to-[#3f916c] p-5 text-white shadow-[0_10px_24px_-12px_rgba(63,145,108,0.55)] space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold text-white/80">현재 미결 (접수·검토중)</p>
            <p className="mt-0.5 text-2xl font-extrabold tabular-nums">{pendingTotal}건</p>
          </div>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/20">
            <Users className="h-4 w-4" />
          </div>
        </div>
        <p className="text-[11px] text-white/85 leading-relaxed">
          신규 엑셀 파일을 올리면 기존 데이터와 자동 비교해 진행상황 변경 건만 업데이트됩니다.
        </p>
        <button
          type="button"
          onClick={onOpenUpload}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#9b4a8c] hover:bg-[#873e79] py-2 text-xs font-bold text-white shadow-sm transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          엑셀 파일 추가 업로드
        </button>
      </div>
    </aside>
  );
}
