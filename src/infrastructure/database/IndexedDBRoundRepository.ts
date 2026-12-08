import { openDB, IDBPDatabase } from 'idb';
import { IRoundRepository } from '../../application/ports/IRepository';
import { Round } from '../../core/entities/Round';
import { RoundSum } from '../../core/value-objects/RoundSum';
import { Result, success, failure } from '../../application/utils/Result';

interface SerializedRound {
  id: string;
  pSum: number;
  bSum: number;
  timestamp: number;
}

interface BacboDBSchema {
  rounds: {
    key: string;
    value: SerializedRound;
    indexes: { 'by-timestamp': number };
  };
}

const DB_NAME = 'bacbo-sys-core';
const DB_VERSION = 1;
const STORE_NAME = 'rounds';

export class IndexedDBRoundRepository implements IRoundRepository {
  private static readonly FLUSH_DELAY_MS = 2000;
  private static readonly FLUSH_BATCH_SIZE = 10;

  private dbPromise: Promise<IDBPDatabase<BacboDBSchema>> | null = null;
  private pending: SerializedRound[] = [];
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly maxRounds: number;

  constructor(maxRounds: number = 1000) {
    this.maxRounds = maxRounds;
    if (typeof window !== 'undefined') {
      window.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') void this.flush();
      });
      window.addEventListener('beforeunload', () => { void this.flush(); });
    }
  }

  private async db(): Promise<IDBPDatabase<BacboDBSchema>> {
    if (!this.dbPromise) {
      this.dbPromise = openDB<BacboDBSchema>(DB_NAME, DB_VERSION, {
        upgrade(db) {
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
            store.createIndex('by-timestamp', 'timestamp');
          }
        }
      });
    }
    return this.dbPromise;
  }

  async save(round: Round): Promise<Result<void, Error>> {
    try {
      this.pending.push({
        id: round.getId(),
        pSum: round.getPlayerSum().getValue(),
        bSum: round.getBankerSum().getValue(),
        timestamp: round.getTimestamp()
      });
      this.scheduleFlush();
      return success(undefined);
    } catch (e) {
      return failure(e as Error);
    }
  }

  async deleteById(id: string): Promise<Result<void, Error>> {
    try {
      this.pending = this.pending.filter(item => item.id !== id);
      const db = await this.db();
      await db.delete(STORE_NAME, id);
      return success(undefined);
    } catch (e) {
      return failure(e as Error);
    }
  }

  async getLatest(limit: number): Promise<Result<Round[], Error>> {
    try {
      await this.flush();
      const db = await this.db();
      const tx = db.transaction(STORE_NAME, 'readonly');
      const index = tx.objectStore(STORE_NAME).index('by-timestamp');
      const items: SerializedRound[] = [];
      let cursor = await index.openCursor(null, 'prev');
      while (cursor && items.length < limit) {
        items.push(cursor.value);
        cursor = await cursor.continue();
      }
      await tx.done;
      items.reverse();
      const rounds = items.map(s =>
        Round.create(s.id, RoundSum.create(s.pSum), RoundSum.create(s.bSum), s.timestamp)
      );
      return success(rounds);
    } catch (e) {
      return failure(e as Error);
    }
  }

  async clear(): Promise<Result<void, Error>> {
    try {
      this.pending = [];
      if (this.flushTimer) { clearTimeout(this.flushTimer); this.flushTimer = null; }
      const db = await this.db();
      await db.clear(STORE_NAME);
      return success(undefined);
    } catch (e) {
      return failure(e as Error);
    }
  }

  private scheduleFlush(): void {
    if (this.pending.length >= IndexedDBRoundRepository.FLUSH_BATCH_SIZE) {
      void this.flush();
      return;
    }
    if (this.flushTimer) clearTimeout(this.flushTimer);
    this.flushTimer = setTimeout(
      () => { void this.flush(); },
      IndexedDBRoundRepository.FLUSH_DELAY_MS
    );
  }

  private async flush(): Promise<void> {
    if (this.flushTimer) { clearTimeout(this.flushTimer); this.flushTimer = null; }
    if (this.pending.length === 0) return;
    const batch = this.pending;
    this.pending = [];
    try {
      const db = await this.db();
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const item of batch) await store.put(item);
      await tx.done;
      await this.capRows(db);
    } catch (e) {
      console.error('[IndexedDBRoundRepository] flush failed', e);
      this.pending = batch.concat(this.pending);
    }
  }

  private async capRows(db: IDBPDatabase<BacboDBSchema>): Promise<void> {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const count = await store.count();
    if (count <= this.maxRounds) { await tx.done; return; }
    const excess = count - this.maxRounds;
    const index = store.index('by-timestamp');
    let removed = 0;
    let cursor = await index.openCursor(null, 'next');
    while (cursor && removed < excess) {
      await cursor.delete();
      removed++;
      cursor = await cursor.continue();
    }
    await tx.done;
  }
}
