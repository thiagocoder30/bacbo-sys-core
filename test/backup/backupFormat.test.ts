import { describe, it, expect } from 'vitest';
import { parseBackup, serializeRound } from '../../src/application/backup/backupFormat';
import { Round } from '../../src/core/entities/Round';

const base = { app: 'bacbo-sys', version: 1, createdAt: 1, activeSession: null, archivedSessions: [], settings: {} };

describe('Backup', () => {
  it('aceita um backup válido', () => {
    const rounds = [serializeRound(Round.createQuick('a', 'BANKER', 1))];
    expect(parseBackup(JSON.stringify({ ...base, rounds })).rounds).toHaveLength(1);
  });

  it('rejeita arquivo estranho e rodada com soma inválida', () => {
    const rejects = (text: string) => {
      try { parseBackup(text); return false; } catch { return true; }
    };
    expect(rejects('oi')).toBe(true);
    expect(rejects('{"app":"outro"}')).toBe(true);
    expect(rejects(JSON.stringify({ ...base, rounds: [{ id: 'a', pSum: 99, bSum: 2, timestamp: 1 }] }))).toBe(true);
  });
});
