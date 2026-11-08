import { describe, it, expect } from 'vitest';
import { ThermalMomentumEngine } from '../../src/application/engines/ThermalMomentumEngine';
import { Round } from '../../src/core/entities/Round';
import { RoundSum } from '../../src/core/value-objects/RoundSum';

function mk(p: number, b: number, id: string): Round {
  return Round.create(id, RoundSum.create(p), RoundSum.create(b));
}

describe('ThermalMomentumEngine', () => {
  it('detecta dominância BANKER em mesa enviesada', () => {
    const rounds: Round[] = [];
    for (let i = 0; i < 10; i++) rounds.push(mk(6, 8, `r${i}`));
    const r = ThermalMomentumEngine.analyze(rounds);
    expect(r.isSuccess()).toBe(true);
    if (r.isSuccess()) expect(r.value.dominant).toBe('BANKER');
  });

  it('falha com zero rounds', () => {
    const r = ThermalMomentumEngine.analyze([]);
    expect(r.isFailure()).toBe(true);
  });
});
