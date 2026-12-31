import type { Round } from '../../core/entities/Round';
import type { SessionSnapshot } from '../../core/entities/Session';
import { parseBackup, serializeRound, type Backup } from '../../application/backup/backupFormat';
import { IndexedDBSessionRepository } from './IndexedDBSessionRepository';
import { openBacboDatabase, ROUNDS_STORE, SESSIONS_STORE } from './bacboDb';

const PREFIX = '@BacBoCore:';
const ACTIVE_KEY = '__ACTIVE_SESSION__';

function readSettings(): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    // O aceite de 18+ não vai no backup: cada aparelho confirma o seu.
    if (key?.startsWith(PREFIX) && !key.includes('aceite')) out[key] = localStorage.getItem(key) ?? '';
  }
  return out;
}

export async function createBackup(rounds: readonly Round[], active: SessionSnapshot | null): Promise<Backup> {
  const archived = await new IndexedDBSessionRepository().getArchivedSessions(10000);
  if (archived.isFailure()) throw archived.error;
  return {
    app: 'bacbo-sys',
    version: 1,
    createdAt: Date.now(),
    rounds: rounds.map(serializeRound),
    activeSession: active,
    archivedSessions: archived.value,
    settings: readSettings()
  };
}

/** Substitui os dados do aparelho. Rodadas e sessões entram em uma única transação. */
export async function restoreBackup(text: string): Promise<void> {
  const data = parseBackup(text);
  const db = await openBacboDatabase();
  const tx = db.transaction([ROUNDS_STORE, SESSIONS_STORE], 'readwrite');
  const rounds = tx.objectStore(ROUNDS_STORE);
  const sessions = tx.objectStore(SESSIONS_STORE);
  await rounds.clear();
  await sessions.clear();
  for (const r of data.rounds) await rounds.put(r);
  for (const s of data.archivedSessions) {
    await sessions.put({ storageKey: s.sessionId, startedAt: s.startedAt, snapshot: s });
  }
  if (data.activeSession) {
    const s = data.activeSession;
    await sessions.put({ storageKey: ACTIVE_KEY, startedAt: s.startedAt, snapshot: s });
  }
  await tx.done;

  Object.keys(readSettings()).forEach(k => localStorage.removeItem(k));
  Object.entries(data.settings)
    .filter(([k]) => k.startsWith(PREFIX))
    .forEach(([k, v]) => localStorage.setItem(k, String(v)));
}
