import { describe, it, expect } from 'vitest';
import { PaperCampaignUseCase } from '../../src/application/paper-trading/PaperCampaignUseCase';
import { Round } from '../../src/core/entities/Round';
import { RoundSum } from '../../src/core/value-objects/RoundSum';

function mkRound(p: number, b: number, id = 'r1'): Round {
  return Round.create(id, RoundSum.create(p), RoundSum.create(b));
}

describe('PaperCampaignUseCase (Regras Oficiais Evolution Bac Bo)', () => {
  it('PLAYER win paga 1:1', () => {
    const c = new PaperCampaignUseCase(100);
    expect(c.placeBet('PLAYER', 10)).toBe(true);
    c.reconcileRound(mkRound(8, 5));
    expect(c.getBalance()).toBe(110);
  });

  it('BANKER win paga 1:1 (sem comissão)', () => {
    const c = new PaperCampaignUseCase(100);
    c.placeBet('BANKER', 10);
    c.reconcileRound(mkRound(4, 9));
    expect(c.getBalance()).toBe(110);
  });

  it('TIE faz push de 90% em aposta PLAYER e BANKER', () => {
    const c = new PaperCampaignUseCase(100);
    c.placeBet('PLAYER', 10);
    c.reconcileRound(mkRound(7, 7));
    expect(c.getBalance()).toBe(99);

    c.placeBet('BANKER', 10);
    c.reconcileRound(mkRound(6, 6));
    expect(c.getBalance()).toBe(98);
  });

  it('PLAYER perde em BANKER', () => {
    const c = new PaperCampaignUseCase(100);
    c.placeBet('PLAYER', 10);
    c.reconcileRound(mkRound(4, 9));
    expect(c.getBalance()).toBe(90);
  });

  it('TIE liquida payout dinâmico conforme a soma exata empatada', () => {
    const c = new PaperCampaignUseCase(100);
    // Empate 7-7 -> 4:1
    c.placeBet('TIE', 10);
    c.reconcileRound(mkRound(7, 7));
    expect(c.getBalance()).toBe(140);

    // Empate 11-11 -> 25:1
    c.placeBet('TIE', 10);
    c.reconcileRound(mkRound(11, 11));
    expect(c.getBalance()).toBe(390);

    // Empate 12-12 -> 88:1
    c.placeBet('TIE', 10);
    c.reconcileRound(mkRound(12, 12));
    expect(c.getBalance()).toBe(1270);
  });

  it('não aceita segunda aposta enquanto ativa', () => {
    const c = new PaperCampaignUseCase(100);
    expect(c.placeBet('PLAYER', 10)).toBe(true);
    expect(c.placeBet('BANKER', 10)).toBe(false);
  });

  it('não aceita aposta maior que saldo', () => {
    const c = new PaperCampaignUseCase(5);
    expect(c.placeBet('PLAYER', 10)).toBe(false);
  });

  it('reset restaura saldo e zera aposta ativa', () => {
    const c = new PaperCampaignUseCase(100);
    c.placeBet('PLAYER', 10);
    c.reset(1000);
    expect(c.getBalance()).toBe(1000);
    expect(c.getActiveBet()).toBeNull();
  });
});
