import { useRef, useState } from 'react';
import { FileSpreadsheet, Loader2, UploadCloud } from 'lucide-react';

interface UploadDropzoneProps {
  onFilesSelected: (files: File[]) => void;
  isProcessing: boolean;
  compact?: boolean;
}

export function UploadDropzone({
  onFilesSelected,
  isProcessing,
  compact = false,
}: UploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const valid = Array.from(fileList).filter((f) => /\.(xlsx|xls|csv)$/i.test(f.name));
    if (valid.length > 0) {
      onFilesSelected(valid);
    }
    if (inputRef.current) inputRef.current.value = '';
  };

  if (compact) {
    return (
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        className="relative"
      >
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          multiple
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
        <button
          type="button"
          disabled={isProcessing}
          onClick={() => inputRef.current?.click()}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition-all cursor-pointer shadow-sm ${
            isDragging
              ? 'bg-teal-800 text-white ring-2 ring-amber-300'
              : 'bg-[#0d3b36] text-white hover:bg-[#115e59]'
          } disabled:opacity-60 disabled:cursor-not-allowed`}
        >
          {isProcessing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <UploadCloud className="h-4 w-4" />
          )}
          <span>{isProcessing ? '병합 중...' : '엑셀 업로드'}</span>
        </button>
      </div>
    );
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      onClick={() => !isProcessing && inputRef.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !isProcessing) {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      className={`group flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-all cursor-pointer ${
        isDragging
          ? 'border-blue-500 bg-blue-50/70 scale-[1.005]'
          : 'border-slate-300 bg-white hover:border-[#1e3a5f]/60 hover:bg-slate-50/80'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        multiple
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
      <div
        className={`mb-4 flex h-14 w-14 items-center justify-center rounded-2xl transition-colors ${
          isDragging ? 'bg-teal-100 text-teal-800' : 'bg-[#eef5f3] text-[#0d3b36] group-hover:bg-teal-100'
        }`}
      >
        {isProcessing ? (
          <Loader2 className="h-7 w-7 animate-spin" />
        ) : (
          <FileSpreadsheet className="h-7 w-7" />
        )}
      </div>
      <p className="text-base font-semibold text-slate-900">
        {isProcessing
          ? '엑셀 파싱 및 중복 체크 중...'
          : '민원접수현황조회_보상.xlsx 파일을 드래그하거나 클릭해 업로드'}
      </p>
      <p className="mt-1.5 text-sm text-slate-500">
        다중 파일 동시 업로드 지원 · 100% 브라우저 로컬(IndexedDB) 저장 · 기간이 겹쳐도 자동 중복 제거 및 상태 갱신
      </p>
    </div>
  );
}
