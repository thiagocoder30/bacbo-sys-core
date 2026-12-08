import { describe, it, expect } from 'vitest';
import { TrendStreakEngine } from '../../src/application/engines/TrendStreakEngine';
import { Round } from '../../src/core/entities/Round';
import { RoundSum } from '../../src/core/value-objects/RoundSum';

function mk(p: number, b: number, id: string): Round {
  return Round.create(id, RoundSum.create(p), RoundSum.create(b));
}

describe('TrendStreakEngine', () => {
  it('marca como chop um ping-pong perfeito em 12 rodadas', () => {
    const rounds: Round[] = [];
    for (let i = 0; i < 12; i++) {
      if (i % 2 === 0) rounds.push(mk(6, 4, `r${i}`));
      else rounds.push(mk(4, 6, `r${i}`));
    }
    const r = TrendStreakEngine.analyze(rounds);
    expect(r.isSuccess()).toBe(true);
    if (r.isSuccess()) {
      expect(r.value.isChoppy).toBe(true);
      expect(r.value.regime).toBe('CHOP');
    }
  });

  it('NÃO marca como chop sequência de moeda justa', () => {
    const seq = [0,0,1,0,1,1,0,1,0,0,1,1];
    const rounds = seq.map((v, i) => v === 0 ? mk(6, 4, `r${i}`) : mk(4, 6, `r${i}`));
    const r = TrendStreakEngine.analyze(rounds);
    expect(r.isSuccess()).toBe(true);
    if (r.isSuccess()) expect(r.value.isChoppy).toBe(false);
  });

  it('não marca exaustão entre 3 e 5 vitórias seguidas, apenas em 6+', () => {
    const fourWins = [mk(7, 4, 'r1'), mk(7, 4, 'r2'), mk(7, 4, 'r3'), mk(7, 4, 'r4')];
    const r4 = TrendStreakEngine.analyze(fourWins);
    expect(r4.isSuccess()).toBe(true);
    if (r4.isSuccess()) {
      expect(r4.value.consecutiveCount).toBe(4);
      expect(r4.value.isExhausted).toBe(false);
    }

    const sixWins = [...fourWins, mk(7, 4, 'r5'), mk(7, 4, 'r6')];
    const r6 = TrendStreakEngine.analyze(sixWins);
    expect(r6.isSuccess()).toBe(true);
    if (r6.isSuccess()) {
      expect(r6.value.consecutiveCount).toBe(6);
      expect(r6.value.isExhausted).toBe(true);
    }
  });
});
