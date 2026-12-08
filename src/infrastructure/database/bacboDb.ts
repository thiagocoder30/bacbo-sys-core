import { openDB, IDBPDatabase } from 'idb';
import { RoundInputMode, RoundOrigin, WinnerState } from '../../core/entities/Round';
import { SessionSnapshot } from '../../core/entities/Session';

export interface SerializedRound {
  id: string;
  pSum: number;
  bSum: number;
  timestamp: number;
  origin?: RoundOrigin;
  inputMode?: RoundInputMode;
  winner?: WinnerState;
}

export interface StoredSessionRecord {
  storageKey: string;
  startedAt: number;
  snapshot: SessionSnapshot;
}

export interface BacboDBSchema {
  rounds: {
    key: string;
    value: SerializedRound;
    indexes: { 'by-timestamp': number };
  };
  sessions: {
    key: string;
    value: StoredSessionRecord;
    indexes: { 'by-startedAt': number };
  };
}

export const DB_NAME = 'bacbo-sys-core';
export const DB_VERSION = 2;
export const ROUNDS_STORE = 'rounds';
export const SESSIONS_STORE = 'sessions';

export function openBacboDatabase(): Promise<IDBPDatabase<BacboDBSchema>> {
  return openDB<BacboDBSchema>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(ROUNDS_STORE)) {
        const roundStore = db.createObjectStore(ROUNDS_STORE, { keyPath: 'id' });
        roundStore.createIndex('by-timestamp', 'timestamp');
      }
      if (!db.objectStoreNames.contains(SESSIONS_STORE)) {
        const sessionStore = db.createObjectStore(SESSIONS_STORE, { keyPath: 'storageKey' });
        sessionStore.createIndex('by-startedAt', 'startedAt');
      }
    }
  });
}
