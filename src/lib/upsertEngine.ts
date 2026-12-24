import { db } from '../db';
import type {
  ClaimRecord,
  ParseResult,
  StatusUpdateDetail,
  UploadBatch,
  UpsertReport,
} from '../types';

function createBatchId(): string {
  return `batch_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * 파싱된 1개 이상의 엑셀 결과를 IndexedDB에 접수번호 기준으로 Upsert합니다.
 * - 신규(New): DB에 없는 접수번호 -> 추가
 * - 동일 중복(Skip): DB에 존재하고 주요 값 동일 -> 건너뜀
 * - 상태 변경(Updated): DB에 존재하나 진행상황이 변경 -> 덮어쓰기 및 changeHistory 기록
 */
export async function upsertParsedResults(results: ParseResult[]): Promise<UpsertReport> {
  const now = new Date().toISOString();
  const batchId = createBatchId();

  let totalRead = 0;
  let internalDuplicates = 0;
  let invalidRows = 0;

  // 여러 파일을 동시에 올릴 때도 접수번호 기준으로 먼저 병합 (나중 파일 우선)
  const mergedIncoming = new Map<string, { row: ParseResult['validRows'][number]; fileName: string }>();
  for (const res of results) {
    totalRead += res.totalRows;
    internalDuplicates += res.internalDuplicates;
    invalidRows += res.invalidRows;

    for (const row of res.validRows) {
      if (mergedIncoming.has(row.receiptNo)) {
        internalDuplicates += 1;
      }
      mergedIncoming.set(row.receiptNo, { row, fileName: res.fileName });
    }
  }

  const incomingKeys = Array.from(mergedIncoming.keys());
  const existingList = await db.claims.bulkGet(incomingKeys);
  const existingMap = new Map<string, ClaimRecord>();
  existingList.forEach((item) => {
    if (item) existingMap.set(item.receiptNo, item);
  });

  const toPut: ClaimRecord[] = [];
  const updates: StatusUpdateDetail[] = [];
  let insertedCount = 0;
  let skippedCount = 0;
  let updatedCount = 0;

  for (const { row, fileName } of mergedIncoming.values()) {
    const existing = existingMap.get(row.receiptNo);

    if (!existing) {
      insertedCount += 1;
      toPut.push({
        receiptNo: row.receiptNo,
        receiptDate: row.receiptDate,
        documentName: row.documentName,
        workerName: row.workerName,
        accidentDate: row.accidentDate,
        status: row.status,
        agentName: row.agentName,
        formOutput: row.formOutput,
        createdAt: now,
        updatedAt: now,
        lastSyncType: 'new',
        lastBatchId: batchId,
        changeHistory: [],
      });
      continue;
    }

    const statusChanged = existing.status !== row.status;
    if (statusChanged) {
      updatedCount += 1;
      updates.push({
        receiptNo: row.receiptNo,
        workerName: row.workerName || existing.workerName,
        documentName: row.documentName || existing.documentName,
        previousStatus: existing.status,
        newStatus: row.status,
        receiptDate: row.receiptDate || existing.receiptDate,
      });

      toPut.push({
        ...existing,
        receiptDate: row.receiptDate || existing.receiptDate,
        documentName: row.documentName || existing.documentName,
        workerName: row.workerName || existing.workerName,
        accidentDate: row.accidentDate || existing.accidentDate,
        status: row.status,
        agentName: row.agentName || existing.agentName,
        formOutput: row.formOutput || existing.formOutput,
        updatedAt: now,
        lastSyncType: 'updated',
        lastBatchId: batchId,
        changeHistory: [
          ...existing.changeHistory,
          {
            previousStatus: existing.status,
            newStatus: row.status,
            updatedAt: now,
            sourceFile: fileName,
          },
        ],
      });
    } else {
      // 기존에 빈 값으로 저장된 핵심 필드(신청민원서류명 등)가 있으면 자동 보완
      const needsBackfill =
        (!existing.documentName && Boolean(row.documentName)) ||
        (!existing.accidentDate && Boolean(row.accidentDate)) ||
        (!existing.agentName && Boolean(row.agentName)) ||
        (!existing.formOutput && Boolean(row.formOutput));

      if (needsBackfill) {
        toPut.push({
          ...existing,
          documentName: existing.documentName || row.documentName,
          accidentDate: existing.accidentDate || row.accidentDate,
          agentName: existing.agentName || row.agentName,
          formOutput: existing.formOutput || row.formOutput,
          updatedAt: now,
        });
      }
      skippedCount += 1;
    }
  }

  const batch: UploadBatch = {
    id: batchId,
    fileName:
      results.length === 1
        ? results[0].fileName
        : `${results[0]?.fileName ?? '파일'} 외 ${results.length - 1}건`,
    uploadedAt: now,
    totalRead,
    internalDuplicates,
    insertedCount,
    skippedCount,
    updatedCount,
  };

  await db.transaction('rw', db.claims, db.batches, async () => {
    if (toPut.length > 0) {
      await db.claims.bulkPut(toPut);
    }
    await db.batches.put(batch);
  });

  const emptyDocCount = Array.from(mergedIncoming.values()).filter(
    ({ row }) => !row.documentName
  ).length;
  const lastResult = results[results.length - 1];

  return {
    batchId,
    fileNames: results.map((r) => r.fileName),
    uploadedAt: now,
    totalRead,
    internalDuplicates,
    insertedCount,
    skippedCount,
    updatedCount,
    invalidRows,
    updates,
    mappedColumns: lastResult?.mappedColumns,
    rawHeaders: lastResult?.rawHeaders,
    emptyDocCount,
  };
}
