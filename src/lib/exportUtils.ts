import * as XLSX from 'xlsx';
import { db } from '../db';
import type { BackupPayload, ClaimRecord } from '../types';

function todayStamp(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}

/** 현재 누적된 전체 민원 데이터를 통합 .xlsx 파일로 다운로드 */
export function exportClaimsToExcel(claims: ClaimRecord[], yearFilter: string) {
  const rows = claims
    .slice()
    .sort((a, b) => b.receiptDate.localeCompare(a.receiptDate) || b.receiptNo.localeCompare(a.receiptNo))
    .map((c) => ({
      접수일: c.receiptDate,
      접수번호: c.receiptNo,
      신청민원서류명: c.documentName,
      재해자: c.workerName,
      재해일자: c.accidentDate,
      진행상황: c.status,
      대리인명: c.agentName,
      서식출력: c.formOutput,
      상태변경이력: c.changeHistory
        .map((h) => `${h.previousStatus}→${h.newStatus} (${h.updatedAt.slice(0, 10)})`)
        .join(' / '),
      최종갱신일: c.updatedAt.slice(0, 10),
    }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 12 },
    { wch: 18 },
    { wch: 28 },
    { wch: 16 },
    { wch: 12 },
    { wch: 12 },
    { wch: 16 },
    { wch: 10 },
    { wch: 28 },
    { wch: 12 },
  ];

  // 접수번호 컬럼을 텍스트(@) 형식으로 지정해 지수표기 방지
  const range = XLSX.utils.decode_range(worksheet['!ref'] ?? 'A1');
  for (let r = 1; r <= range.e.r; r += 1) {
    const addr = XLSX.utils.encode_cell({ r, c: 1 });
    const cell = worksheet[addr];
    if (cell) {
      cell.t = 's';
      cell.z = '@';
    }
  }

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, '산재보상민원_통합');

  const suffix = yearFilter === '전체' ? '전체' : `${yearFilter}년`;
  XLSX.writeFile(workbook, `산재보상민원_통합_${suffix}_${todayStamp()}.xlsx`);
}

/** IndexedDB 전체 데이터를 JSON 백업 파일로 다운로드 */
export async function exportDatabaseToJson() {
  const [claims, batches] = await Promise.all([db.claims.toArray(), db.batches.toArray()]);
  const payload: BackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    appName: 'sanjae-dashboard',
    claims,
    batches,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `산재보상민원_백업_${todayStamp()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/** JSON 백업 파일을 읽어 IndexedDB에 복원(병합 또는 덮어쓰기) */
export async function restoreDatabaseFromJson(
  file: File,
  mode: 'merge' | 'replace' = 'replace'
): Promise<{ claimsCount: number; batchesCount: number }> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<BackupPayload>;

  if (!Array.isArray(parsed.claims)) {
    throw new Error('올바른 산재 보상 민원 JSON 백업 파일이 아닙니다.');
  }

  const claims: ClaimRecord[] = parsed.claims.filter(
    (c): c is ClaimRecord => Boolean(c && typeof c.receiptNo === 'string' && c.receiptNo.trim())
  );
  const batches = Array.isArray(parsed.batches) ? parsed.batches : [];

  await db.transaction('rw', db.claims, db.batches, async () => {
    if (mode === 'replace') {
      await db.claims.clear();
      await db.batches.clear();
    }
    if (claims.length > 0) await db.claims.bulkPut(claims);
    if (batches.length > 0) await db.batches.bulkPut(batches);
  });

  return { claimsCount: claims.length, batchesCount: batches.length };
}
