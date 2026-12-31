import { Round } from '../../core/entities/Round';
import { RoundSum } from '../../core/value-objects/RoundSum';
import type { SessionSnapshot } from '../../core/entities/Session';
import type { SerializedRound } from '../../infrastructure/database/bacboDb';

export interface Backup {
  app: 'bacbo-sys';
  version: 1;
  createdAt: number;
  rounds: SerializedRound[];
  activeSession: SessionSnapshot | null;
  archivedSessions: SessionSnapshot[];
  settings: Record<string, string>;
}

export function serializeRound(r: Round): SerializedRound {
  return {
    id: r.getId(),
    pSum: r.getPlayerSum().getValue(),
    bSum: r.getBankerSum().getValue(),
    timestamp: r.getTimestamp(),
    origin: r.getOrigin(),
    inputMode: r.getInputMode(),
    winner: r.getWinner()
  };
}

function isSession(s: unknown): boolean {
  const x = s as SessionSnapshot | null;
  return !!x && typeof x.sessionId === 'string' && typeof x.startedAt === 'number' &&
    typeof x.balance === 'number' && Array.isArray(x.ledger) && !!x.config;
}

/** Valida o arquivo inteiro antes de qualquer gravação. */
export function parseBackup(text: string): Backup {
  let data: Backup;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Arquivo inválido: não é um backup.');
  }
  if (data?.app !== 'bacbo-sys' || data.version !== 1 || !Array.isArray(data.rounds) ||
      !Array.isArray(data.archivedSessions) || typeof data.settings !== 'object' || data.settings === null) {
    throw new Error('Arquivo não reconhecido como backup deste app.');
  }
  for (const r of data.rounds) {
    if (typeof r.id !== 'string' || !r.id || typeof r.timestamp !== 'number') {
      throw new Error('Backup com rodada corrompida.');
    }
    Round.create(r.id, RoundSum.create(r.pSum), RoundSum.create(r.bSum), r.timestamp);
  }
  const sessions = [...data.archivedSessions, ...(data.activeSession ? [data.activeSession] : [])];
  if (!sessions.every(isSession)) throw new Error('Backup com sessão corrompida.');
  return data;
}
