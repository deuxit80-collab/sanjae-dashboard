import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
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
import { DonutMetricsCard } from './components/DonutMetricsCard';
import { TrendAreaChart } from './components/TrendAreaChart';
import { RightCalendarPanel } from './components/RightCalendarPanel';
import { WorkerTimelineDrawer } from './components/WorkerTimelineDrawer';
import { WorkerDirectoryView } from './components/WorkerDirectoryView';
import { ClaimsTable } from './components/ClaimsTable';

type ActiveTab = 'overview' | 'workers' | 'table' | 'data';

const TAB_META: Record<ActiveTab, { title: string; subtitle: string }> = {
  overview: {
    title: '종합 분석 대시보드',
    subtitle: '누적 민원 핵심 지표 · 전년 대비 월별 실적 · 서류 및 진행상황 분포',
  },
  workers: {
    title: '재해자별 이력 디렉토리',
    subtitle: '재해자를 선택해 장기·반복 청구 타임라인과 상태 변경 이력을 확인하세요',
  },
  table: {
    title: '전체 민원 데이터 조회',
    subtitle: '접수번호·재해자·서류명·기간 복합 필터 및 정렬 지원',
  },
  data: {
    title: '데이터 백업 · 업로드 이력',
    subtitle: '통합 엑셀 내보내기 및 기기 간(PC ↔ 폴드7) JSON 백업·복원',
  },
};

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

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    mobileLabel: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    { id: 'overview', label: '종합 대시보드', mobileLabel: '대시보드', icon: LayoutDashboard },
    { id: 'workers', label: '재해자 이력', mobileLabel: '재해자', icon: Users },
    {
      id: 'table',
      label: '전체 민원 조회',
      mobileLabel: '전체 민원',
      icon: Table2,
      count: yearFilteredClaims.length || undefined,
    },
    { id: 'data', label: '백업 · 이력', mobileLabel: '백업·이력', icon: Database },
  ];

  const lastUpdatedText = useMemo(() => {
    if (batches.length === 0) return null;
    const latest = new Date(batches[0].uploadedAt);
    return latest.toLocaleDateString('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit' });
  }, [batches]);

  const currentMeta = TAB_META[activeTab];

  return (
    <div className="min-h-dvh bg-[#f6f4ef] text-stone-900 flex flex-col lg:flex-row">
      {/* Desktop / Fold7 Landscape Left Sidebar — Warm Medical Report Theme */}
      <aside className="hidden lg:flex lg:w-[248px] lg:shrink-0 lg:flex-col bg-gradient-to-b from-[#0a2d29] via-[#0d3b36] to-[#115e59] text-stone-100 border-r border-teal-950/30 lg:sticky lg:top-0 lg:h-dvh">
        {/* Brand */}
        <div className="flex items-center gap-3 px-5 py-6 border-b border-white/10">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#f6f4ef] text-[#0d3b36] shadow-sm ring-1 ring-amber-300/60">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[15px] font-bold tracking-tight text-[#faf8f4] truncate">산재보상 리포트</p>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-teal-200/80 truncate">
              Medical Welfare Log
            </p>
          </div>
        </div>

        {/* Navigation */}
        <nav aria-label="주 메뉴" className="flex-1 px-3 py-5 space-y-1">
          <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-teal-200/60">
            Report Index
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`group flex w-full items-center justify-between gap-2.5 rounded-lg px-3.5 py-2.5 text-[13px] font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-[#f6f4ef] text-[#0d3b36] shadow-xs'
                    : 'text-teal-50/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                      active ? 'text-[#0d3b36]' : 'text-teal-200/70 group-hover:text-white'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      active ? 'bg-[#0d3b36]/10 text-[#0d3b36]' : 'bg-white/10 text-teal-100'
                    }`}
                  >
                    {item.count.toLocaleString()}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Local Storage Status Card */}
        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="rounded-lg bg-black/15 p-3.5 ring-1 ring-white/10">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>로컬 전용 보안 저장소</span>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-teal-50/75">
              외부 서버 전송 없이 이 기기 브라우저(IndexedDB)에만 보관됩니다.
            </p>
            <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between text-[11px] text-teal-50/90 tabular-nums">
              <span className="flex items-center gap-1">
                <Activity className="h-3 w-3 text-teal-300" />
                누적 건수
              </span>
              <strong className="text-white">{allClaims.length.toLocaleString()}건</strong>
            </div>
            {lastUpdatedText && (
              <p className="mt-1 text-[10px] text-teal-200/60 tabular-nums text-right">
                최근 갱신 {lastUpdatedText}
              </p>
            )}
          </div>
        </div>
      </aside>

      {/* Right Main Shell */}
      <div className="flex-1 min-w-0 flex flex-col pb-20 lg:pb-8">
        {/* Top Bar — Deep Teal on Mobile, Warm Ivory Paper on Desktop */}
        <header className="sticky top-0 z-30 border-b border-teal-900/15 bg-[#0d3b36] text-white lg:border-[#e4e0d6] lg:bg-[#faf8f4]/90 lg:text-stone-900 backdrop-blur-xl">
          <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 h-16 sm:h-[70px] flex items-center justify-between gap-3">
            {/* Mobile Brand / Desktop Page Title */}
            <div className="flex items-center gap-3 min-w-0">
              <div className="lg:hidden flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#f6f4ef] text-[#0d3b36] shadow-xs">
                <BarChart3 className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="hidden lg:block text-[10px] font-bold uppercase tracking-widest text-teal-800/80">
                  Industrial Accident Compensation Report
                </p>
                <h1 className="text-[15px] sm:text-lg font-bold tracking-tight truncate">
                  {currentMeta.title}
                </h1>
              </div>
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              {/* Quick nav on tablet (md only) */}
              <div className="hidden md:flex lg:hidden items-center gap-1 rounded-lg bg-white/10 p-1 mr-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                        active ? 'bg-[#f6f4ef] text-[#0d3b36] shadow-xs' : 'text-teal-50/80'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{item.mobileLabel}</span>
                    </button>
                  );
                })}
              </div>

              {availableYears.length > 0 && (
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  aria-label="기준 연도 선택"
                  className="rounded-lg border border-white/25 bg-white/15 px-3 py-2 text-xs font-semibold text-white lg:border-[#d6d2c7] lg:bg-white lg:text-stone-800 shadow-2xs focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100 cursor-pointer"
                >
                  <option value="전체" className="text-stone-900">전체 연도</option>
                  {availableYears.map((y) => (
                    <option key={y} value={y} className="text-stone-900">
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

        {/* Main Content Area */}
        <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-5 sm:space-y-6">
          {isLoadingDb ? (
            <div className="flex h-64 items-center justify-center text-sm text-slate-400">
              로컬 데이터베이스를 불러오는 중...
            </div>
          ) : allClaims.length === 0 && activeTab !== 'data' ? (
            <div className="space-y-5">
              <UploadDropzone onFilesSelected={handleFilesSelected} isProcessing={isProcessing} />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-slate-600">
                <div className="surface-card rounded-2xl p-5">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#0f223d] text-[11px] font-bold text-white">
                    01
                  </span>
                  <p className="mt-3 text-sm font-bold text-slate-900">자동 정제 & 중복 제거</p>
                  <p className="mt-1.5 text-slate-500 leading-relaxed">
                    병합된 빈 D열 자동 제거, 날짜(YYYY-MM-DD)·접수번호 문자열 정규화, 동일 파일 내 중복 행을 즉시 정리합니다.
                  </p>
                </div>
                <div className="surface-card rounded-2xl p-5">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-[11px] font-bold text-white">
                    02
                  </span>
                  <p className="mt-3 text-sm font-bold text-slate-900">누적 Upsert & 상태 이력</p>
                  <p className="mt-1.5 text-slate-500 leading-relaxed">
                    기간이 겹치는 엑셀을 다시 올려도 신규만 추가하고 진행상황이 바뀐 건은 변경 이력과 함께 갱신합니다.
                  </p>
                </div>
                <div className="surface-card rounded-2xl p-5">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-[11px] font-bold text-white">
                    03
                  </span>
                  <p className="mt-3 text-sm font-bold text-slate-900">전년 대비 실적 & 타임라인</p>
                  <p className="mt-1.5 text-slate-500 leading-relaxed">
                    연도별 데이터가 쌓이면 작년 vs 올해 월별 실적 비교표와 재해자별 반복 청구 타임라인을 즉시 확인할 수 있습니다.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_308px] gap-5 items-start">
                  {/* Left Main Dashboard Area */}
                  <div className="space-y-5 min-w-0">
                    <KpiCards
                      claims={yearFilteredClaims}
                      yearLabel={selectedYear === '전체' ? '전체 기간' : `${selectedYear}년`}
                    />

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <DonutMetricsCard
                        claims={yearFilteredClaims}
                        onSelectStatus={(st) =>
                          setStatusFilter((prev) => (prev === st ? '전체' : st))
                        }
                      />
                      <TrendAreaChart
                        claims={yearFilteredClaims}
                        onSelectDoc={(doc) =>
                          setDocFilter((prev) => (prev === doc ? '전체' : doc))
                        }
                      />
                    </div>

                    <YoYComparisonChart allClaims={allClaims} selectedYear={selectedYear} />

                    <DistributionCharts
                      claims={yearFilteredClaims}
                      activeDocFilter={docFilter}
                      activeStatusFilter={statusFilter}
                      onSelectDoc={setDocFilter}
                      onSelectStatus={setStatusFilter}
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

                  {/* Right Calendar & Solid Summary Cards Panel */}
                  <div className="xl:sticky xl:top-[86px]">
                    <RightCalendarPanel
                      allClaims={allClaims}
                      onSelectWorker={setSelectedWorker}
                      onOpenUpload={() => setActiveTab('data')}
                      onViewAllClaims={() => setActiveTab('table')}
                    />
                  </div>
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
                    <div className="surface-card rounded-2xl p-5 flex flex-col justify-between gap-4">
                      <div>
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70 mb-3">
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

                    <div className="surface-card rounded-2xl p-5 flex flex-col justify-between gap-4">
                      <div>
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700 ring-1 ring-blue-200/70 mb-3">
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
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0f223d] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#173256] disabled:opacity-40 cursor-pointer transition-colors"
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

                    <div className="surface-card rounded-2xl p-5 flex flex-col justify-between gap-4 border-rose-200/70">
                      <div>
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-700 ring-1 ring-rose-200/70 mb-3">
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
                  <section className="surface-card rounded-2xl overflow-hidden">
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
      </div>

      {/* Mobile Bottom Navigation (Fold7 Folded / Small Screens) */}
      <nav
        aria-label="모바일 하단 메뉴"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-xl pb-safe"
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
                  active ? 'text-[#0d3b36]' : 'text-stone-400'
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? 'text-[#0d3b36]' : 'text-stone-400'}`} />
                <span>{item.mobileLabel}</span>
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
          className={`fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-xl px-4 py-2.5 text-xs font-semibold shadow-xl ring-1 ${
            toast.type === 'success'
              ? 'bg-[#0d3b36] text-[#faf8f4] ring-teal-700'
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
