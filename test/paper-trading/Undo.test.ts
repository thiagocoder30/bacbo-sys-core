import { describe, it, expect } from 'vitest';
import { PaperCampaignUseCase } from '../../src/application/paper-trading/PaperCampaignUseCase';
import { Round } from '../../src/core/entities/Round';

describe('Desfazer e métricas', () => {
  it('↩ restaura saldo, extrato e aposta pendente, mesmo após recarregar', () => {
    const c = new PaperCampaignUseCase(100);
    c.placeBet('PLAYER', 10, undefined, 'ENTER_PLAYER');
    c.reconcileRound(Round.createQuick('r1', 'BANKER', 1));
    const restored = new PaperCampaignUseCase(100);
    restored.restoreFromSnapshot(c.toSnapshot());
    expect(restored.undoRound('r1')).toBe(true);
    expect(restored.getBalance()).toBe(90);
    expect(restored.getLedger()).toHaveLength(0);
    expect(restored.getActiveBet()?.amount).toBe(10);
    expect(restored.getCooldownStats().consecutiveSignalLosses).toBe(0);
  });

  it('cobertura Tie perdida não conta como derrota separada', () => {
    const c = new PaperCampaignUseCase(100);
    c.placeComboBet('PLAYER', 5, 2.5);
    c.reconcileRound(Round.createQuick('r1', 'PLAYER', 1));
    expect(c.getMetrics()).toMatchObject({ wins: 1, losses: 0, winRate: 100 });
  });
});
