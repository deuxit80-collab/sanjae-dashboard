import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Database,
  Download,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  ShieldCheck,
  Table2,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { db } from './db';
import { parseCompensationExcel } from './lib/excelParser';
import { upsertParsedResults } from './lib/upsertEngine';
import {
  exportClaimsToExcel,
  exportDatabaseToJson,
  restoreDatabaseFromJson,
} from './lib/exportUtils';
import type { ClaimRecord, UploadBatch, UpsertReport } from './types';
import { UploadDropzone } from './components/UploadDropzone';
import { UploadReportModal } from './components/UploadReportModal';
import { KpiCards } from './components/KpiCards';
import { YoYComparisonChart } from './components/YoYComparisonChart';
import { DistributionCharts } from './components/DistributionCharts';
import { WorkerTimelineDrawer } from './components/WorkerTimelineDrawer';
import { WorkerDirectoryView } from './components/WorkerDirectoryView';
import { ClaimsTable } from './components/ClaimsTable';

type ActiveTab = 'overview' | 'workers' | 'table' | 'data';

export function App() {
  const [allClaims, setAllClaims] = useState<ClaimRecord[]>([]);
  const [batches, setBatches] = useState<UploadBatch[]>([]);
  const [isLoadingDb, setIsLoadingDb] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');

  // 필터 상태
  const [selectedYear, setSelectedYear] = useState<string>('전체');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('전체');
  const [docFilter, setDocFilter] = useState('전체');

  // 모달 & 드로어 상태
  const [uploadReport, setUploadReport] = useState<UpsertReport | null>(null);
  const [selectedWorker, setSelectedWorker] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const jsonInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    window.setTimeout(() => setToast(null), 4000);
  }, []);

  const loadFromDb = useCallback(async () => {
    try {
      const [claimsData, batchesData] = await Promise.all([
        db.claims.toArray(),
        db.batches.orderBy('uploadedAt').reverse().toArray(),
      ]);
      setAllClaims(claimsData);
      setBatches(batchesData);
    } catch (err) {
      console.error('IndexedDB load error:', err);
      showToast('error', '로컬 DB를 불러오는 중 오류가 발생했습니다.');
    } finally {
      setIsLoadingDb(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadFromDb();
  }, [loadFromDb]);

  // DB에 존재하는 연도 목록 자동 생성
  const availableYears = useMemo(() => {
    const years = new Set<string>();
    for (const c of allClaims) {
      const y = c.receiptDate?.slice(0, 4);
      if (y && /^\d{4}$/.test(y)) years.add(y);
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [allClaims]);

  // 연도 필터 적용된 데이터
  const yearFilteredClaims = useMemo(() => {
    if (selectedYear === '전체') return allClaims;
    return allClaims.filter((c) => c.receiptDate?.startsWith(selectedYear));
  }, [allClaims, selectedYear]);

  // 엑셀 업로드 & Upsert
  const handleFilesSelected = useCallback(
    async (files: File[]) => {
      setIsProcessing(true);
      try {
        const parseResults = await Promise.all(files.map((f) => parseCompensationExcel(f)));
        const report = await upsertParsedResults(parseResults);
        await loadFromDb();
        setUploadReport(report);
        if (activeTab === 'data' && report.insertedCount > 0) {
          setActiveTab('overview');
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : '엑셀 파일 처리 중 오류가 발생했습니다.';
        showToast('error', message);
      } finally {
        setIsProcessing(false);
      }
    },
    [loadFromDb, activeTab, showToast]
  );

  // JSON 복원
  const handleJsonRestore = async (file: File) => {
    try {
      const confirmed = window.confirm(
        'JSON 백업 파일로 현재 데이터를 복원하시겠습니까?\n(기존 데이터와 병합되지 않고 백업 파일 내용으로 덮어씁니다.)'
      );
      if (!confirmed) return;
      const result = await restoreDatabaseFromJson(file, 'replace');
      await loadFromDb();
      showToast('success', `복원 완료: 민원 ${result.claimsCount.toLocaleString()}건`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'JSON 복원에 실패했습니다.');
    } finally {
      if (jsonInputRef.current) jsonInputRef.current.value = '';
    }
  };

  // DB 전체 삭제
  const handleClearDb = async () => {
    const ok = window.confirm(
      '저장된 모든 로컬 민원 데이터와 업로드 이력을 삭제하시겠습니까?\n이 작업은 되돌릴 수 없으므로 필요 시 먼저 JSON 백업을 받으세요.'
    );
    if (!ok) return;
    await db.transaction('rw', db.claims, db.batches, async () => {
      await db.claims.clear();
      await db.batches.clear();
    });
    setSelectedYear('전체');
    setStatusFilter('전체');
    setDocFilter('전체');
    setSearchQuery('');
    await loadFromDb();
    showToast('success', '로컬 DB 데이터가 초기화되었습니다.');
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setStatusFilter('전체');
    setDocFilter('전체');
  };

  const navItems: Array<{ id: ActiveTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: '대시보드', icon: LayoutDashboard },
    { id: 'workers', label: '재해자 이력', icon: Users },
    { id: 'table', label: '전체 민원', icon: Table2 },
    { id: 'data', label: '백업·이력', icon: Database },
  ];

  const handleSelectChartDoc = (docName: string) => {
    setDocFilter(docName);
  };

  const handleSelectChartStatus = (status: string) => {
    setStatusFilter(status);
  };

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 flex flex-col pb-20 md:pb-8">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1e3a5f] text-white shadow-xs">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold tracking-tight text-slate-900 truncate">
                산재 보상 민원 현황 대시보드
              </h1>
              <p className="hidden sm:flex items-center gap-1 text-[11px] text-slate-500">
                <ShieldCheck className="h-3 w-3 text-emerald-600" />
                100% 로컬 저장 (IndexedDB) · 외부 전송 없음
              </p>
            </div>
          </div>

          {/* Desktop Navigation Tabs */}
          <nav aria-label="주 메뉴" className="hidden md:flex items-center gap-1 rounded-xl bg-slate-100 p-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-white text-[#1e3a5f] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Header Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {availableYears.length > 0 && (
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                aria-label="기준 연도 선택"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer"
              >
                <option value="전체">전체 연도</option>
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y}년
                  </option>
                ))}
              </select>
            )}
            <UploadDropzone
              onFilesSelected={handleFilesSelected}
              isProcessing={isProcessing}
              compact
            />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 py-5 sm:py-6 space-y-5">
        {isLoadingDb ? (
          <div className="flex h-64 items-center justify-center text-sm text-slate-400">
            로컬 데이터베이스를 불러오는 중...
          </div>
        ) : allClaims.length === 0 && activeTab !== 'data' ? (
          <div className="space-y-5">
            <UploadDropzone onFilesSelected={handleFilesSelected} isProcessing={isProcessing} />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-slate-600">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="font-bold text-slate-900">1. 자동 정제 & 중복 제거</p>
                <p className="mt-1 text-slate-500 leading-relaxed">
                  병합된 빈 D열 자동 제거, 날짜(YYYY-MM-DD)·접수번호 문자열 정규화, 동일 파일 내 중복 행을 즉시 정리합니다.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="font-bold text-slate-900">2. 누적 Upsert & 상태 이력</p>
                <p className="mt-1 text-slate-500 leading-relaxed">
                  기간이 겹치는 엑셀을 다시 올려도 신규만 추가하고 진행상황이 바뀐 건은 변경 이력과 함께 갱신합니다.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="font-bold text-slate-900">3. 3개년 YoY & 재해자 타임라인</p>
                <p className="mt-1 text-slate-500 leading-relaxed">
                  연도별 데이터가 쌓이면 최근 3개년 월별 비교 차트와 재해자별 반복 청구 타임라인을 즉시 확인할 수 있습니다.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <>
            {activeTab === 'overview' && (
              <div className="space-y-5">
                <KpiCards
                  claims={yearFilteredClaims}
                  yearLabel={selectedYear === '전체' ? '전체 기간' : `${selectedYear}년`}
                />
                <YoYComparisonChart allClaims={allClaims} selectedYear={selectedYear} />
                <DistributionCharts
                  claims={yearFilteredClaims}
                  activeDocFilter={docFilter}
                  activeStatusFilter={statusFilter}
                  onSelectDoc={handleSelectChartDoc}
                  onSelectStatus={handleSelectChartStatus}
                />
                <ClaimsTable
                  claims={yearFilteredClaims}
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  statusFilter={statusFilter}
                  onStatusFilterChange={setStatusFilter}
                  docFilter={docFilter}
                  onDocFilterChange={setDocFilter}
                  onSelectWorker={setSelectedWorker}
                  onResetFilters={handleResetFilters}
                />
              </div>
            )}

            {activeTab === 'workers' && (
              <WorkerDirectoryView
                allClaims={yearFilteredClaims}
                onSelectWorker={setSelectedWorker}
              />
            )}

            {activeTab === 'table' && (
              <ClaimsTable
                claims={yearFilteredClaims}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                statusFilter={statusFilter}
                onStatusFilterChange={setStatusFilter}
                docFilter={docFilter}
                onDocFilterChange={setDocFilter}
                onSelectWorker={setSelectedWorker}
                onResetFilters={handleResetFilters}
              />
            )}

            {activeTab === 'data' && (
              <div className="space-y-5">
                <UploadDropzone
                  onFilesSelected={handleFilesSelected}
                  isProcessing={isProcessing}
                />

                {/* Backup & Export Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 mb-3">
                        <FileSpreadsheet className="h-5 w-5" />
                      </div>
                      <h2 className="text-sm font-bold text-slate-900">통합 엑셀 다운로드 (.xlsx)</h2>
                      <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                        현재 누적된 전체 민원({allClaims.length.toLocaleString()}건)과 상태 변경 이력을 하나의 엑셀 파일로 내보냅니다.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={allClaims.length === 0}
                      onClick={() => {
                        exportClaimsToExcel(allClaims, '전체');
                        showToast('success', '통합 엑셀 파일 다운로드를 시작했습니다.');
                      }}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40 cursor-pointer transition-colors"
                    >
                      <Download className="h-4 w-4" />
                      통합 엑셀 다운로드
                    </button>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700 mb-3">
                        <Database className="h-5 w-5" />
                      </div>
                      <h2 className="text-sm font-bold text-slate-900">JSON 백업 / 복원</h2>
                      <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                        PC ↔ 갤럭시 Z 폴드7 기기 이동 시 IndexedDB 전체 데이터를 JSON으로 백업하고 그대로 복원합니다.
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={allClaims.length === 0}
                        onClick={async () => {
                          await exportDatabaseToJson();
                          showToast('success', 'JSON 백업 파일을 저장했습니다.');
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1e3a5f] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#162d4a] disabled:opacity-40 cursor-pointer transition-colors"
                      >
                        <Download className="h-3.5 w-3.5" />
                        백업
                      </button>
                      <input
                        ref={jsonInputRef}
                        type="file"
                        accept=".json"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleJsonRestore(file);
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => jsonInputRef.current?.click()}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer transition-colors"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        복원
                      </button>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-rose-200/80 bg-white p-5 shadow-xs flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-700 mb-3">
                        <Trash2 className="h-5 w-5" />
                      </div>
                      <h2 className="text-sm font-bold text-slate-900">로컬 데이터 초기화</h2>
                      <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                        이 브라우저에 저장된 모든 민원 및 업로드 이력을 영구 삭제합니다.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={allClaims.length === 0 && batches.length === 0}
                      onClick={handleClearDb}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-40 cursor-pointer transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                      전체 데이터 삭제
                    </button>
                  </div>
                </div>

                {/* Upload History */}
                <section className="rounded-2xl border border-slate-200/90 bg-white shadow-xs overflow-hidden">
                  <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3.5">
                    <History className="h-4 w-4 text-slate-500" />
                    <h2 className="text-sm font-bold text-slate-900">업로드 이력 ({batches.length}건)</h2>
                  </div>
                  {batches.length === 0 ? (
                    <div className="px-5 py-10 text-center text-xs text-slate-400">
                      아직 업로드 이력이 없습니다.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {batches.map((b) => (
                        <div
                          key={b.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 truncate">{b.fileName}</p>
                            <p className="text-[11px] text-slate-400 tabular-nums">
                              {new Date(b.uploadedAt).toLocaleString('ko-KR')}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-1.5 tabular-nums font-medium">
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-700">
                              읽음 {b.totalRead}
                            </span>
                            <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-emerald-700">
                              신규 +{b.insertedCount}
                            </span>
                            <span className="rounded-md bg-blue-50 px-2 py-0.5 text-blue-700">
                              변경 {b.updatedCount}
                            </span>
                            <span className="rounded-md bg-slate-50 px-2 py-0.5 text-slate-500 ring-1 ring-slate-200/70">
                              제외 {b.skippedCount + b.internalDuplicates}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}
          </>
        )}
      </main>

      {/* Mobile Bottom Navigation (Fold7 Folded / Small Screens) */}
      <nav
        aria-label="모바일 하단 메뉴"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-4 h-14">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                  active ? 'text-[#1e3a5f]' : 'text-slate-400'
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? 'text-[#1e3a5f]' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Upload Result Report Modal (Native <dialog>) */}
      <UploadReportModal report={uploadReport} onClose={() => setUploadReport(null)} />

      {/* Worker Timeline Slide-Over Drawer */}
      <WorkerTimelineDrawer
        workerName={selectedWorker}
        allClaims={allClaims}
        onClose={() => setSelectedWorker(null)}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-xl px-4 py-2.5 text-xs font-semibold shadow-lg ring-1 ${
            toast.type === 'success'
              ? 'bg-slate-900 text-white ring-slate-700'
              : 'bg-rose-600 text-white ring-rose-500'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}

export default App;
