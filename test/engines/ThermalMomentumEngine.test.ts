import { describe, it, expect } from 'vitest';
import { ThermalMomentumEngine } from '../../src/application/engines/ThermalMomentumEngine';
import { Round } from '../../src/core/entities/Round';
import { RoundSum } from '../../src/core/value-objects/RoundSum';

function mk(p: number, b: number, id: string): Round {
  return Round.create(id, RoundSum.create(p), RoundSum.create(b));
}

describe('ThermalMomentumEngine', () => {
  it('detecta dominância BANKER em mesa enviesada e dispara sinal acionável', () => {
    const rounds: Round[] = [];
    for (let i = 0; i < 10; i++) rounds.push(mk(5, 8, `r${i}`));
    const r = ThermalMomentumEngine.analyze(rounds);
    expect(r.isSuccess()).toBe(true);
    if (r.isSuccess()) {
      expect(r.value.dominant).toBe('BANKER');
      expect(r.value.ewmaDelta).toBeCloseTo(3.0, 4);
      expect(r.value.zScore).toBeCloseTo(3.0 / 1.20425, 2);
      expect(r.value.isActionable).toBe(true);
    }
  });

  it('funciona no modo 1-Toque (createQuick) usando expectativa condicional exata', () => {
    const rounds: Round[] = [];
    for (let i = 0; i < 10; i++) rounds.push(Round.createQuick(`q${i}`, 'PLAYER'));
    const r = ThermalMomentumEngine.analyze(rounds);
    expect(r.isSuccess()).toBe(true);
    if (r.isSuccess()) {
      expect(r.value.dominant).toBe('PLAYER');
      expect(r.value.ewmaDelta).toBeCloseTo(1778 / 575, 4);
      expect(r.value.zScore).toBeGreaterThan(2.5);
      expect(r.value.isActionable).toBe(true);
    }
  });

  it('não infla zScore usando erro padrão de média simples', () => {
    const rounds: Round[] = [];
    for (let i = 0; i < 10; i++) rounds.push(mk(8, 6, `r${i}`));
    const r = ThermalMomentumEngine.analyze(rounds);
    expect(r.isSuccess()).toBe(true);
    if (r.isSuccess()) {
      expect(r.value.zScore).toBeLessThan(1.85);
      expect(r.value.isActionable).toBe(false);
    }
  });

  it('falha com zero rounds', () => {
    const r = ThermalMomentumEngine.analyze([]);
    expect(r.isFailure()).toBe(true);
  });
});
