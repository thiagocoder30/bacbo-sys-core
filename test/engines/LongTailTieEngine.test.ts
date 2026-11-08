import { describe, it, expect } from 'vitest';
import { LongTailTieEngine } from '../../src/application/engines/LongTailTieEngine';
import { Round } from '../../src/core/entities/Round';
import { RoundSum } from '../../src/core/value-objects/RoundSum';

function mkRound(p: number, b: number, id: string): Round {
  return Round.create(id, RoundSum.create(p), RoundSum.create(b));
}

describe('LongTailTieEngine', () => {
  it('não dispara com amostra pequena', () => {
    const rounds = [mkRound(5, 6, 'r1')];
    const r = LongTailTieEngine.analyze(rounds);
    expect(r.isSuccess()).toBe(true);
    if (r.isSuccess()) expect(r.value.isActionable).toBe(false);
  });

  it('detecta elite tie após 175+ rodadas sem 2/3/11/12', () => {
    const rounds: Round[] = [];
    for (let i = 0; i < 200; i++) rounds.push(mkRound(5, 4, `r${i}`));
    rounds.push(mkRound(7, 7, 'tie1'));
    for (let i = 0; i < 200; i++) rounds.push(mkRound(5, 4, `r2_${i}`));

    const r = LongTailTieEngine.analyze(rounds);
    expect(r.isSuccess()).toBe(true);
    if (r.isSuccess()) {
      expect(r.value.tier).toBe('ELITE');
      expect(r.value.payoutOdds).toBe(25);
      expect(r.value.expectedFrequency).toBe(130);
    }
  });

  it('detecta seca global de 18+ rodadas sem qualquer tie', () => {
    const rounds: Round[] = [];
    for (let i = 0; i < 20; i++) rounds.push(mkRound(5, 4, `r${i}`));
    const r = LongTailTieEngine.analyze(rounds);
    expect(r.isSuccess()).toBe(true);
    if (r.isSuccess()) {
      expect(r.value.tier).toBe('GLOBAL');
      expect(r.value.payoutOdds).toBe(4);
      expect(r.value.expectedFrequency).toBe(9);
    }
  });
});
