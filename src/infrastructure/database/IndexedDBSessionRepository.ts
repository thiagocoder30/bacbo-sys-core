import { IDBPDatabase } from 'idb';
import { ISessionRepository } from '../../application/ports/IRepository';
import { SessionSnapshot } from '../../core/entities/Session';
import { Result, success, failure } from '../../application/utils/Result';
import {
  BacboDBSchema,
  SESSIONS_STORE,
  openBacboDatabase
} from './bacboDb';

const ACTIVE_STORAGE_KEY = '__ACTIVE_SESSION__';

export class IndexedDBSessionRepository implements ISessionRepository {
  private dbPromise: Promise<IDBPDatabase<BacboDBSchema>> | null = null;

  private async db(): Promise<IDBPDatabase<BacboDBSchema>> {
    if (!this.dbPromise) {
      this.dbPromise = openBacboDatabase();
    }
    return this.dbPromise;
  }

  async saveActiveSession(snapshot: SessionSnapshot): Promise<Result<void, Error>> {
    try {
      const db = await this.db();
      await db.put(SESSIONS_STORE, {
        storageKey: ACTIVE_STORAGE_KEY,
        startedAt: snapshot.startedAt,
        snapshot
      });
      return success(undefined);
    } catch (e) {
      return failure(e as Error);
    }
  }

  async loadActiveSession(): Promise<Result<SessionSnapshot | null, Error>> {
    try {
      const db = await this.db();
      const rec = await db.get(SESSIONS_STORE, ACTIVE_STORAGE_KEY);
      return success(rec ? rec.snapshot : null);
    } catch (e) {
      return failure(e as Error);
    }
  }

  async archiveSession(snapshot: SessionSnapshot): Promise<Result<void, Error>> {
    try {
      const db = await this.db();
      await db.put(SESSIONS_STORE, {
        storageKey: snapshot.sessionId,
        startedAt: snapshot.startedAt,
        snapshot
      });
      return success(undefined);
    } catch (e) {
      return failure(e as Error);
    }
  }

  async getArchivedSessions(limit: number = 20): Promise<Result<SessionSnapshot[], Error>> {
    try {
      const db = await this.db();
      const tx = db.transaction(SESSIONS_STORE, 'readonly');
      const index = tx.objectStore(SESSIONS_STORE).index('by-startedAt');
      const items: SessionSnapshot[] = [];
      let cursor = await index.openCursor(null, 'prev');
      while (cursor && items.length < limit) {
        if (cursor.value.storageKey !== ACTIVE_STORAGE_KEY) {
          items.push(cursor.value.snapshot);
        }
        cursor = await cursor.continue();
      }
      await tx.done;
      return success(items);
    } catch (e) {
      return failure(e as Error);
    }
  }

  async clearAll(): Promise<Result<void, Error>> {
    try {
      const db = await this.db();
      await db.clear(SESSIONS_STORE);
      return success(undefined);
    } catch (e) {
      return failure(e as Error);
    }
  }
}
