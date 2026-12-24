import Dexie, { type Table } from 'dexie';
import type { ClaimRecord, UploadBatch } from './types';

class SanjaeDatabase extends Dexie {
  claims!: Table<ClaimRecord, string>;
  batches!: Table<UploadBatch, string>;

  constructor() {
    super('SanjaeDashboardDB');
    this.version(1).stores({
      claims: 'receiptNo, receiptDate, workerName, status, documentName, accidentDate, agentName, lastSyncType, updatedAt',
      batches: 'id, uploadedAt, fileName',
    });
  }
}

export const db = new SanjaeDatabase();
