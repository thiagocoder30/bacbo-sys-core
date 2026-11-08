import { describe, it, expect } from 'vitest';
import { PaperCampaignUseCase } from '../../src/application/paper-trading/PaperCampaignUseCase';

describe('PaperCampaignUseCase', () => {
  it('PLAYER win paga 1:1', () => {
    const c = new PaperCampaignUseCase(100);
    expect(c.placeBet('PLAYER', 10, 1)).toBe(true);
    c.reconcileRound('PLAYER');
    expect(c.getBalance()).toBe(110);
  });

  it('BANKER win paga 0.95:1', () => {
    const c = new PaperCampaignUseCase(100);
    c.placeBet('BANKER', 10, 0.95);
    c.reconcileRound('BANKER');
    expect(c.getBalance()).toBeCloseTo(109.5, 2);
  });

  it('TIE faz push 100% em aposta PLAYER', () => {
    const c = new PaperCampaignUseCase(100);
    c.placeBet('PLAYER', 10, 1);
    c.reconcileRound('TIE');
    expect(c.getBalance()).toBe(100);
  });

  it('PLAYER perde em BANKER', () => {
    const c = new PaperCampaignUseCase(100);
    c.placeBet('PLAYER', 10, 1);
    c.reconcileRound('BANKER');
    expect(c.getBalance()).toBe(90);
  });

  it('TIE win paga 25:1 (elite)', () => {
    const c = new PaperCampaignUseCase(100);
    c.placeBet('TIE', 10, 25);
    c.reconcileRound('TIE');
    expect(c.getBalance()).toBe(350);
  });

  it('não aceita segunda aposta enquanto ativa', () => {
    const c = new PaperCampaignUseCase(100);
    expect(c.placeBet('PLAYER', 10, 1)).toBe(true);
    expect(c.placeBet('BANKER', 10, 0.95)).toBe(false);
  });

  it('não aceita aposta maior que saldo', () => {
    const c = new PaperCampaignUseCase(5);
    expect(c.placeBet('PLAYER', 10, 1)).toBe(false);
  });

  it('reset restaura saldo e zera aposta ativa', () => {
    const c = new PaperCampaignUseCase(100);
    c.placeBet('PLAYER', 10, 1);
    c.reset(1000);
    expect(c.getBalance()).toBe(1000);
    expect(c.getActiveBet()).toBeNull();
  });
});
