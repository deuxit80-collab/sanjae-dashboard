export interface StatusChangeLog {
  previousStatus: string;
  newStatus: string;
  updatedAt: string; // ISO string
  sourceFile?: string;
}

export interface ClaimRecord {
  /** Primary key: 접수번호 (문자열 강제) */
  receiptNo: string;
  /** 접수일 (YYYY-MM-DD) */
  receiptDate: string;
  /** 신청민원서류명 */
  documentName: string;
  /** 재해자 (trim + 영문 대문자 통일) */
  workerName: string;
  /** 재해일자 (YYYY-MM-DD 또는 빈 문자열) */
  accidentDate: string;
  /** 진행상황 */
  status: string;
  /** 대리인명 */
  agentName: string;
  /** 서식출력 */
  formOutput: string;
  /** 최초 등록 시각 (ISO) */
  createdAt: string;
  /** 최종 갱신 시각 (ISO) */
  updatedAt: string;
  /** 최근 업로드 배지 구분 */
  lastSyncType?: 'new' | 'updated';
  /** 최근 업로드 배치 ID */
  lastBatchId?: string;
  /** 상태 변경 이력 */
  changeHistory: StatusChangeLog[];
}

export interface UploadBatch {
  id: string;
  fileName: string;
  uploadedAt: string;
  totalRead: number;
  internalDuplicates: number;
  insertedCount: number;
  skippedCount: number;
  updatedCount: number;
}

export interface StatusUpdateDetail {
  receiptNo: string;
  workerName: string;
  documentName: string;
  previousStatus: string;
  newStatus: string;
  receiptDate: string;
}

export interface UpsertReport {
  batchId: string;
  fileNames: string[];
  uploadedAt: string;
  totalRead: number;
  internalDuplicates: number;
  insertedCount: number;
  skippedCount: number;
  updatedCount: number;
  invalidRows: number;
  updates: StatusUpdateDetail[];
  mappedColumns?: string[];
  rawHeaders?: string[];
  emptyDocCount?: number;
}

export interface ParsedExcelRow {
  receiptNo: string;
  receiptDate: string;
  documentName: string;
  workerName: string;
  accidentDate: string;
  status: string;
  agentName: string;
  formOutput: string;
}

export interface ParseResult {
  fileName: string;
  sheetName: string;
  totalRows: number;
  validRows: ParsedExcelRow[];
  internalDuplicates: number;
  invalidRows: number;
  mappedColumns?: string[];
  rawHeaders?: string[];
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  appName: string;
  claims: ClaimRecord[];
  batches: UploadBatch[];
}

export const STATUS_ORDER = [
  '처리완료',
  '검토중',
  '접수',
  '일부승인',
  '이송',
  '불승인',
  '반려',
  '기타',
] as const;
