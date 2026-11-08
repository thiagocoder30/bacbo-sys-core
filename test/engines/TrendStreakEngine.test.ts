import { describe, it, expect } from 'vitest';
import { TrendStreakEngine } from '../../src/application/engines/TrendStreakEngine';
import { Round } from '../../src/core/entities/Round';
import { RoundSum } from '../../src/core/value-objects/RoundSum';

function mk(p: number, b: number, id: string): Round {
  return Round.create(id, RoundSum.create(p), RoundSum.create(b));
}

describe('TrendStreakEngine.chop detector', () => {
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

  it('não marca chop com amostra abaixo do mínimo', () => {
    const rounds: Round[] = [];
    for (let i = 0; i < 6; i++) {
      if (i % 2 === 0) rounds.push(mk(6, 4, `r${i}`));
      else rounds.push(mk(4, 6, `r${i}`));
    }
    const r = TrendStreakEngine.analyze(rounds);
    expect(r.isSuccess()).toBe(true);
    if (r.isSuccess()) expect(r.value.isChoppy).toBe(false);
  });
});
