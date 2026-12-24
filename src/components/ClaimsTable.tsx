import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  FilterX,
  Search,
} from 'lucide-react';
import { STATUS_ORDER, type ClaimRecord } from '../types';
import { getStatusMeta } from '../lib/statusMeta';

type SortKey = 'receiptDate' | 'receiptNo' | 'documentName' | 'workerName' | 'accidentDate' | 'status';

interface ClaimsTableProps {
  claims: ClaimRecord[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  statusFilter: string;
  onStatusFilterChange: (st: string) => void;
  docFilter: string;
  onDocFilterChange: (doc: string) => void;
  onSelectWorker: (workerName: string) => void;
  onResetFilters: () => void;
}

const PAGE_SIZE = 50;
const collator = new Intl.Collator('ko', { numeric: true, sensitivity: 'base' });

export function ClaimsTable({
  claims,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  docFilter,
  onDocFilterChange,
  onSelectWorker,
  onResetFilters,
}: ClaimsTableProps) {
  const [debouncedQuery, setDebouncedQuery] = useState(searchQuery);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('receiptDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [liveMsg, setLiveMsg] = useState('');

  // 검색어 디바운스 (180ms)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(searchQuery), 180);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  // 고유 서류명 목록
  const docOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of claims) {
      if (!c.documentName) continue;
      counts.set(c.documentName, (counts.get(c.documentName) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name);
  }, [claims]);

  // 복합 필터링 + 정렬
  const filteredAndSorted = useMemo(() => {
    const q = debouncedQuery.trim().toUpperCase();
    const list = claims.filter((c) => {
      if (statusFilter !== '전체' && c.status !== statusFilter) return false;
      if (docFilter !== '전체' && c.documentName !== docFilter) return false;
      if (startDate && c.receiptDate < startDate) return false;
      if (endDate && c.receiptDate > endDate) return false;
      if (q) {
        const hit =
          c.workerName.toUpperCase().includes(q) ||
          c.receiptNo.toUpperCase().includes(q) ||
          c.agentName.toUpperCase().includes(q) ||
          c.documentName.toUpperCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    const factor = sortDir === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      const valA = a[sortKey] ?? '';
      const valB = b[sortKey] ?? '';
      const cmp = collator.compare(valA, valB);
      if (cmp !== 0) return factor * cmp;
      return factor * collator.compare(a.receiptNo, b.receiptNo);
    });

    return list;
  }, [claims, debouncedQuery, statusFilter, docFilter, startDate, endDate, sortKey, sortDir]);

  // 필터 변경 시 1페이지로 리셋
  useEffect(() => {
    setPage(1);
  }, [debouncedQuery, statusFilter, docFilter, startDate, endDate, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filteredAndSorted.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const hasActiveFilter =
    searchQuery.trim() !== '' ||
    statusFilter !== '전체' ||
    docFilter !== '전체' ||
    startDate !== '' ||
    endDate !== '';

  const handleSort = (key: SortKey, label: string) => {
    const nextDir = sortKey === key ? (sortDir === 'asc' ? 'desc' : 'asc') : 'asc';
    setSortKey(key);
    setSortDir(nextDir);
    setLiveMsg(`${label} 기준 ${nextDir === 'asc' ? '오름차순' : '내림차순'} 정렬, 총 ${filteredAndSorted.length}건`);
  };

  const renderSortHeader = (key: SortKey, label: string, className = '') => {
    const isSorted = sortKey === key;
    const ariaSort = isSorted ? (sortDir === 'asc' ? 'ascending' : 'descending') : undefined;
    return (
      <th scope="col" aria-sort={ariaSort} className={`whitespace-nowrap px-0 py-0 ${className}`}>
        <button
          type="button"
          onClick={() => handleSort(key, label)}
          aria-description="정렬 가능"
          className="flex w-full items-center gap-1 px-3 py-3 text-left text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-500 transition-colors cursor-pointer"
        >
          <span>{label}</span>
          {isSorted ? (
            sortDir === 'asc' ? (
              <ArrowUp className="h-3.5 w-3.5 text-[#1e3a5f]" aria-hidden="true" />
            ) : (
              <ArrowDown className="h-3.5 w-3.5 text-[#1e3a5f]" aria-hidden="true" />
            )
          ) : (
            <ArrowUpDown className="h-3 w-3 text-slate-300" aria-hidden="true" />
          )}
        </button>
      </th>
    );
  };

  return (
    <section
      aria-label="전체 민원 데이터 테이블"
      className="rounded-2xl border border-slate-200/90 bg-white shadow-xs overflow-hidden"
    >
      <div className="sr-only-live" role="status" aria-live="polite">
        {liveMsg}
      </div>

      {/* Filter Toolbar */}
      <div className="border-b border-slate-100 bg-slate-50/70 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="claims-table-caption" className="text-base font-bold text-slate-900">
              민원 상세 내역
            </h2>
            <p className="text-xs text-slate-500 tabular-nums">
              조회 결과 <strong>{filteredAndSorted.length.toLocaleString()}</strong>건 / 전체{' '}
              {claims.length.toLocaleString()}건 · 재해자 이름을 클릭하면 타임라인이 열립니다.
            </p>
          </div>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                setStartDate('');
                setEndDate('');
                onResetFilters();
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-200/80 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-300/80 cursor-pointer"
            >
              <FilterX className="h-3.5 w-3.5" />
              모든 필터 초기화
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
          {/* Search Input */}
          <div className="relative lg:col-span-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="재해자, 접수번호, 대리인명, 서류명..."
              aria-label="민원 통합 검색"
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          {/* Status Select */}
          <div className="lg:col-span-2">
            <select
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value)}
              aria-label="진행상황 필터"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            >
              <option value="전체">진행상황: 전체</option>
              {STATUS_ORDER.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          {/* Document Select */}
          <div className="lg:col-span-3">
            <select
              value={docFilter}
              onChange={(e) => onDocFilterChange(e.target.value)}
              aria-label="신청민원서류명 필터"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            >
              <option value="전체">서류명: 전체</option>
              {docOptions.map((doc) => (
                <option key={doc} value={doc}>
                  {doc}
                </option>
              ))}
            </select>
          </div>

          {/* Date Range */}
          <div className="flex items-center gap-1.5 sm:col-span-2 lg:col-span-3">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              aria-label="접수 시작일"
              className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
            <span className="text-slate-400 text-xs">~</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              aria-label="접수 종료일"
              className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>
      </div>

      {/* Table Region */}
      <div
        tabIndex={0}
        role="region"
        aria-labelledby="claims-table-caption"
        className="table-scroll-region max-h-[600px]"
      >
        <table className="min-w-[880px] w-full border-separate border-spacing-0 text-sm">
          <caption className="sr-only">산재 보상 민원 상세 목록</caption>
          <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200">
            <tr className="shadow-[inset_0_-1px_0_#e2e8f0]">
              {renderSortHeader('receiptDate', '접수일')}
              {renderSortHeader('receiptNo', '접수번호')}
              {renderSortHeader('documentName', '신청민원서류명')}
              {renderSortHeader('workerName', '재해자')}
              {renderSortHeader('accidentDate', '재해일자')}
              {renderSortHeader('status', '진행상황')}
              <th scope="col" className="whitespace-nowrap px-3 py-3 text-left text-xs font-semibold text-slate-600">
                대리인명
              </th>
              <th scope="col" className="whitespace-nowrap px-3 py-3 text-left text-xs font-semibold text-slate-600">
                업데이트
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {pageItems.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-14 text-center text-sm text-slate-400">
                  조건에 맞는 민원 데이터가 없습니다.
                </td>
              </tr>
            ) : (
              pageItems.map((row) => {
                const meta = getStatusMeta(row.status);
                return (
                  <tr
                    key={row.receiptNo}
                    className="hover:bg-blue-50/40 transition-colors"
                  >
                    <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-700 tabular-nums border-b border-slate-100">
                      {row.receiptDate || '-'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs text-slate-600 tabular-nums border-b border-slate-100">
                      {row.receiptNo}
                    </td>
                    <td className="px-3 py-2.5 text-xs font-medium text-slate-900 border-b border-slate-100 max-w-[240px] truncate" title={row.documentName}>
                      {row.documentName || '-'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-xs border-b border-slate-100">
                      <button
                        type="button"
                        onClick={() => onSelectWorker(row.workerName)}
                        className="font-bold text-[#1e3a5f] hover:text-blue-700 hover:underline cursor-pointer"
                      >
                        {row.workerName || '-'}
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-600 tabular-nums border-b border-slate-100">
                      {row.accidentDate || '-'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 border-b border-slate-100">
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-600 border-b border-slate-100">
                      {row.agentName || '-'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 border-b border-slate-100">
                      {row.lastSyncType === 'new' && (
                        <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                          신규
                        </span>
                      )}
                      {row.lastSyncType === 'updated' && (
                        <span
                          title={
                            row.changeHistory.length > 0
                              ? `${row.changeHistory[row.changeHistory.length - 1].previousStatus} → ${row.status}`
                              : '상태 변경됨'
                          }
                          className="inline-flex items-center rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700 ring-1 ring-inset ring-blue-200"
                        >
                          변경
                        </span>
                      )}
                      {!row.lastSyncType && <span className="text-xs text-slate-300">-</span>}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-3 text-xs text-slate-600">
        <span className="tabular-nums">
          {filteredAndSorted.length === 0
            ? '0건'
            : `${((currentPage - 1) * PAGE_SIZE + 1).toLocaleString()}–${Math.min(
                currentPage * PAGE_SIZE,
                filteredAndSorted.length
              ).toLocaleString()} / 총 ${filteredAndSorted.length.toLocaleString()}건`}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            이전
          </button>
          <span className="px-2 font-semibold text-slate-900 tabular-nums">
            {currentPage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            다음
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
}
