import * as XLSX from 'xlsx';
import type { ParseResult, ParsedExcelRow } from '../types';

const EXPECTED_HEADERS = [
  '접수일',
  '접수번호',
  '신청민원서류명',
  '재해자',
  '재해일자',
  '진행상황',
  '대리인명',
  '서식출력',
] as const;

type HeaderKey = (typeof EXPECTED_HEADERS)[number];

const HEADER_ALIASES: Record<HeaderKey, string[]> = {
  접수일: ['접수일', '접수일자', '신청일'],
  접수번호: ['접수번호', '민원접수번호'],
  신청민원서류명: [
    '신청민원서류명',
    '신청민원서류',
    '민원서류명',
    '신청서류명',
    '민원명',
    '서류명',
    '신청민원',
    '서식명',
  ],
  재해자: ['재해자', '재해자명', '피재자', '성명', '근로자명'],
  재해일자: ['재해일자', '재해일', '사고일자', '사고일'],
  진행상황: ['진행상황', '진행상태', '처리상태', '상태'],
  대리인명: ['대리인명', '대리인', '신청대리인'],
  서식출력: ['서식출력', '출력'],
};

function matchHeaderKey(header: string): HeaderKey | undefined {
  if (!header) return undefined;
  // 1) 정확 일치
  const exact = EXPECTED_HEADERS.find((key) => key === header);
  if (exact) return exact;
  // 2) 별칭 일치
  for (const key of EXPECTED_HEADERS) {
    if (HEADER_ALIASES[key].some((alias) => header === alias || header.includes(alias))) {
      return key;
    }
  }
  return undefined;
}

/** 헤더 문자열 공백·특수공백(NBSP/제로폭) 제거 정규화 */
function normalizeHeader(value: unknown): string {
  return String(value ?? '')
    .replace(/[\s\u00A0\u200B-\u200D\uFEFF]+/g, '')
    .trim();
}

/** 접수번호를 지수 표기 없는 순수 문자열로 정규화 */
export function normalizeReceiptNo(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '';
    return Math.round(value).toString();
  }
  const str = String(value).trim();
  if (!str) return '';
  // 과학적 지수 표기 (예: 3.00020264E+14) 처리
  if (/^[+-]?\d+(\.\d+)?[eE][+-]?\d+$/.test(str)) {
    const num = Number(str);
    if (Number.isFinite(num)) {
      return BigInt(Math.round(num)).toString();
    }
  }
  // 소수점 .0 제거 및 콤마 제거
  return str.replace(/,/g, '').replace(/\.0+$/, '').trim();
}

/** 날짜 셀을 YYYY-MM-DD 표준 문자열로 정규화 */
export function normalizeDate(value: unknown): string {
  if (value === null || value === undefined || value === '') return '';

  // Date 객체인 경우 (cellDates: true 등)
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, '0');
    const d = String(value.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  // Excel 시리얼 넘버인 경우 (1900 date system, UTC 기준 순수 계산으로 XLSX.SSF undefined 방지)
  if (typeof value === 'number' && Number.isFinite(value)) {
    const serial = Math.floor(value);
    if (serial > 0) {
      // Excel 1900 epoch: 1899-12-30 (1900-02-29 윤년 버그 보정 포함)
      const utcMs = Date.UTC(1899, 11, 30) + serial * 86400000;
      const d = new Date(utcMs);
      const y = d.getUTCFullYear();
      const m = String(d.getUTCMonth() + 1).padStart(2, '0');
      const day = String(d.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    }
  }

  const raw = String(value).trim();
  if (!raw) return '';

  // YYYY-MM-DD, YYYY/MM/DD, YYYY.MM.DD
  const ymdMatch = raw.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
  if (ymdMatch) {
    const [, y, m, d] = ymdMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  // YYYYMMDD
  const compactMatch = raw.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (compactMatch) {
    const [, y, m, d] = compactMatch;
    return `${y}-${m}-${d}`;
  }

  return raw;
}

/** 재해자명 앞뒤 공백 제거, 연속 공백 단일화, 영문 대문자 통일 */
export function normalizeWorkerName(value: unknown): string {
  const str = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (!str) return '';
  return str.toUpperCase();
}

function normalizeText(value: unknown): string {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function findHeaderRowIndex(rows: unknown[][]): number {
  const maxScan = Math.min(rows.length, 15);
  for (let i = 0; i < maxScan; i += 1) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;
    const normalized = row.map(normalizeHeader);
    if (normalized.includes('접수번호') && normalized.includes('재해자')) {
      return i;
    }
  }
  return 0;
}

/**
 * 근로복지공단 산재 보상 민원 엑셀 파일을 파싱 및 정제합니다.
 * - 헤더가 없는 완전 공란 열(예: D열 병합 빈 열) 자동 제거
 * - 접수일, 재해일자 YYYY-MM-DD 정규화
 * - 접수번호 문자열 강제 변환
 * - 재해자 공백 정리 및 대소문자 통일
 * - 파일 내부 동일 접수번호 1차 중복 제거
 */
export async function parseCompensationExcel(file: File): Promise<ParseResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, {
    type: 'array',
    cellDates: false,
    raw: true,
  });

  if (workbook.SheetNames.length === 0) {
    throw new Error(`'${file.name}' 파일에 시트가 존재하지 않습니다.`);
  }

  const sheetName =
    workbook.SheetNames.find((name) => name.toLowerCase() === 'sheet') ?? workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    defval: '',
    blankrows: false,
  });

  if (matrix.length === 0) {
    return {
      fileName: file.name,
      sheetName,
      totalRows: 0,
      validRows: [],
      internalDuplicates: 0,
      invalidRows: 0,
    };
  }

  const headerRowIndex = findHeaderRowIndex(matrix);
  const rawHeaderRow = (matrix[headerRowIndex] ?? []).map((cell) => normalizeHeader(cell));

  // 헤더가 없는 완전 공란 열 제거 및 유효 열 인덱스 매핑
  const colIndexMap = new Map<HeaderKey, number>();
  const validColIndices: number[] = [];

  rawHeaderRow.forEach((header, idx) => {
    if (!header) {
      // 빈 헤더 열은 데이터까지 전부 공란인지 확인해 자동 제거
      const hasAnyValue = matrix
        .slice(headerRowIndex + 1)
        .some((row) => normalizeText(row?.[idx]) !== '');
      if (hasAnyValue) {
        validColIndices.push(idx);
      }
      return;
    }
    validColIndices.push(idx);
    const matched = matchHeaderKey(header);
    if (matched && !colIndexMap.has(matched)) {
      colIndexMap.set(matched, idx);
    }
  });

  if (!colIndexMap.has('접수번호')) {
    throw new Error(
      `'${file.name}' 파일의 '${sheetName}' 시트에서 '접수번호' 헤더를 찾을 수 없습니다.`
    );
  }

  const dataRows = matrix.slice(headerRowIndex + 1);

  // 신청민원서류명 병합 셀(C1:D1 등) 또는 빈 컬럼 자동 보정
  const hasNonEmptyInCol = (colIdx: number) =>
    dataRows.some((row) => Array.isArray(row) && normalizeText(row[colIdx]) !== '');

  const currentDocIdx = colIndexMap.get('신청민원서류명');
  if (currentDocIdx === undefined || !hasNonEmptyInCol(currentDocIdx)) {
    const receiptNoIdx = colIndexMap.get('접수번호') ?? -1;
    const workerIdx = colIndexMap.get('재해자') ?? -1;
    const DOC_KEYWORDS = ['청구서', '신청서', '진료계획', '휴업급여', '요양', '치료비', '상병', '합병증'];

    const scoreDocColumn = (colIdx: number): number => {
      let score = 0;
      const sample = dataRows.slice(0, 60);
      for (const row of sample) {
        if (!Array.isArray(row)) continue;
        const txt = normalizeText(row[colIdx]);
        if (DOC_KEYWORDS.some((kw) => txt.includes(kw))) score += 1;
      }
      return score;
    };

    // 1) 병합 헤더 인접 열 확인 (currentDocIdx + 1, currentDocIdx - 1)
    if (currentDocIdx !== undefined && hasNonEmptyInCol(currentDocIdx + 1)) {
      colIndexMap.set('신청민원서류명', currentDocIdx + 1);
    } else if (currentDocIdx !== undefined && currentDocIdx > 0 && hasNonEmptyInCol(currentDocIdx - 1)) {
      colIndexMap.set('신청민원서류명', currentDocIdx - 1);
    } else if (receiptNoIdx >= 0 && workerIdx > receiptNoIdx + 1) {
      // 2) 접수번호와 재해자 사이에 있는 비어있지 않은 열을 신청민원서류명으로 자동 매핑
      for (let c = receiptNoIdx + 1; c < workerIdx; c += 1) {
        if (hasNonEmptyInCol(c)) {
          colIndexMap.set('신청민원서류명', c);
          break;
        }
      }
    }

    // 3) 최후 수단: 전체 열 중 서류명 키워드가 가장 많이 포함된 열 자동 선택
    const stillIdx = colIndexMap.get('신청민원서류명');
    if (stillIdx === undefined || !hasNonEmptyInCol(stillIdx)) {
      let bestCol = -1;
      let bestScore = 0;
      const maxCols = Math.max(rawHeaderRow.length, ...dataRows.slice(0, 20).map((r) => (Array.isArray(r) ? r.length : 0)));
      for (let c = 0; c < maxCols; c += 1) {
        if (Array.from(colIndexMap.values()).includes(c)) continue;
        const s = scoreDocColumn(c);
        if (s > bestScore) {
          bestScore = s;
          bestCol = c;
        }
      }
      if (bestCol >= 0 && bestScore > 0) {
        colIndexMap.set('신청민원서류명', bestCol);
      }
    }
  }

  const colLetter = (idx: number): string => {
    let n = idx;
    let out = '';
    while (n >= 0) {
      out = String.fromCharCode((n % 26) + 65) + out;
      n = Math.floor(n / 26) - 1;
    }
    return out;
  };
  const mappedColumns = EXPECTED_HEADERS.filter((k) => colIndexMap.has(k)).map(
    (k) => `${k}(${colLetter(colIndexMap.get(k)!)})`
  );

  const getCell = (row: unknown[], key: HeaderKey): unknown => {
    const idx = colIndexMap.get(key);
    return idx === undefined ? '' : row[idx];
  };

  const dedupedMap = new Map<string, ParsedExcelRow>();
  let totalRows = 0;
  let internalDuplicates = 0;
  let invalidRows = 0;

  for (const row of dataRows) {
    if (!Array.isArray(row)) continue;
    const hasContent = validColIndices.some((idx) => normalizeText(row[idx]) !== '');
    if (!hasContent) continue;

    totalRows += 1;
    const receiptNo = normalizeReceiptNo(getCell(row, '접수번호'));
    if (!receiptNo) {
      invalidRows += 1;
      continue;
    }

    const parsed: ParsedExcelRow = {
      receiptNo,
      receiptDate: normalizeDate(getCell(row, '접수일')),
      documentName: normalizeText(getCell(row, '신청민원서류명')),
      workerName: normalizeWorkerName(getCell(row, '재해자')),
      accidentDate: normalizeDate(getCell(row, '재해일자')),
      status: normalizeText(getCell(row, '진행상황')) || '기타',
      agentName: normalizeText(getCell(row, '대리인명')),
      formOutput: normalizeText(getCell(row, '서식출력')),
    };

    if (dedupedMap.has(receiptNo)) {
      internalDuplicates += 1;
      // 동일 접수번호 중복 시 진행상황/정보가 더 최신이거나 비어있지 않은 값으로 보완
      const existing = dedupedMap.get(receiptNo)!;
      dedupedMap.set(receiptNo, {
        ...existing,
        ...parsed,
        documentName: parsed.documentName || existing.documentName,
        workerName: parsed.workerName || existing.workerName,
        accidentDate: parsed.accidentDate || existing.accidentDate,
        agentName: parsed.agentName || existing.agentName,
        formOutput: parsed.formOutput || existing.formOutput,
      });
    } else {
      dedupedMap.set(receiptNo, parsed);
    }
  }

  return {
    fileName: file.name,
    sheetName,
    totalRows,
    validRows: Array.from(dedupedMap.values()),
    internalDuplicates,
    invalidRows,
    mappedColumns,
    rawHeaders: rawHeaderRow,
  };
}
