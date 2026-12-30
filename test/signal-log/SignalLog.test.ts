import { describe, it, expect } from 'vitest';
import { SignalLog } from '../../src/application/signal-log/SignalLog';
import type { AnalysisPayload } from '../../src/application/BacBoOrchestrator';
import { Round } from '../../src/core/entities/Round';

const signal = {
  profile: 'MODERATE',
  strategyTag: 'CONTRA-CHOP + TIE',
  verdict: { status: 'ENTER_PLAYER_TIE' }
} as AnalysisPayload;

describe('SignalLog', () => {
  it('só registra quando havia sinal antes do resultado', () => {
    const log = new SignalLog();
    log.settle(Round.createQuick('a', 'PLAYER', 1));
    expect(log.getStats()).toEqual([]);
    log.setPending(signal);
    log.settle(Round.createQuick('b', 'PLAYER', 2));
    log.settle(Round.createQuick('c', 'BANKER', 3));
    expect(log.statsFor('CONTRA-CHOP')).toMatchObject({ hits: 1, misses: 0, reading: 'amostra pequena' });
  });

  it('desfazer remove o registro e os dados persistem', () => {
    const data = new Map<string, string>();
    const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
    const log = new SignalLog(store);
    log.setPending(signal);
    log.settle(Round.createQuick('a', 'BANKER', 5));
    expect(new SignalLog(store).statsFor('CONTRA-CHOP').misses).toBe(1);
    log.undo(Round.createQuick('z', 'TIE', 4));
    expect(log.getStats()).toEqual([]);
  });
});
