import { describe, it, expect } from 'vitest';
import { testSignals } from '../../src/application/experimental/strategies';
import { SignalLog } from '../../src/application/signal-log/SignalLog';
import { Round } from '../../src/core/entities/Round';

const rounds = 'PBPBPBPPBBB'.split('').map((c, i) =>
  Round.createQuick('r' + i, c === 'P' ? 'PLAYER' : 'BANKER', i));

describe('Estratégias em teste', () => {
  it('gera palpites e mede todas em paralelo', () => {
    const signals = testSignals(rounds);
    expect(signals.find(s => s.strategy === 'Repetir o último')?.side).toBe('BANKER');
    expect(signals.find(s => s.strategy === 'Quebrar sequência de 3')?.side).toBe('PLAYER');
    const log = new SignalLog(undefined, 'teste');
    log.setPendingMany(signals.map(s => ({ ...s, profile: 'TESTE' })));
    log.settle(Round.createQuick('x', 'PLAYER', 99));
    expect(log.statsFor('Repetir o último').misses).toBe(1);
    expect(log.statsFor('Quebrar sequência de 3').hits).toBe(1);
  });
});
