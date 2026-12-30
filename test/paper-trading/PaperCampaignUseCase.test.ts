import { describe, it, expect } from 'vitest';
import { PaperCampaignUseCase } from '../../src/application/paper-trading/PaperCampaignUseCase';
import { BacBoOrchestrator } from '../../src/application/BacBoOrchestrator';
import { Round } from '../../src/core/entities/Round';
import { RoundSum } from '../../src/core/value-objects/RoundSum';

function mkRound(p: number, b: number, id = 'r1'): Round {
  return Round.create(id, RoundSum.create(p), RoundSum.create(b));
}

describe('PaperCampaignUseCase (Gestor de Sessão v2.2)', () => {
  it('PLAYER e BANKER pagam 1:1 e fazem push de 90% no TIE', () => {
    const c = new PaperCampaignUseCase(100);
    expect(c.placeBet('PLAYER', 10)).toBe(true);
    c.reconcileRound(mkRound(8, 5));
    expect(c.getBalance()).toBe(110);

    expect(c.placeBet('BANKER', 10)).toBe(true);
    c.reconcileRound(mkRound(4, 9));
    expect(c.getBalance()).toBe(120);

    expect(c.placeBet('PLAYER', 10)).toBe(true);
    c.reconcileRound(mkRound(7, 7));
    expect(c.getBalance()).toBe(119);
  });

  it('TIE liquida payout dinâmico conforme a soma exata empatada', () => {
    const c = new PaperCampaignUseCase({ initialBankroll: 100, takeProfitPct: 2000 });
    c.placeBet('TIE', 10);
    c.reconcileRound(mkRound(7, 7)); // 4:1
    expect(c.getBalance()).toBe(140);

    c.placeBet('TIE', 10);
    c.reconcileRound(mkRound(11, 11)); // 25:1
    expect(c.getBalance()).toBe(390);

    c.placeBet('TIE', 10);
    c.reconcileRound(mkRound(12, 12)); // 88:1
    expect(c.getBalance()).toBe(1270);
  });

  it('aciona circuit breaker STOP_LOSS_HIT e bloqueia novas entradas', () => {
    const c = new PaperCampaignUseCase({ initialBankroll: 100, stopLossPct: 20 });
    expect(c.placeBet('PLAYER', 20)).toBe(true);
    c.reconcileRound(mkRound(4, 9)); // saldo vai para 80 (= piso SL)
    expect(c.getBalance()).toBe(80);
    expect(c.getStatus()).toBe('STOP_LOSS_HIT');
    expect(c.placeBet('PLAYER', 10)).toBe(false);
  });

  it('aciona circuit breaker TAKE_PROFIT_HIT ao atingir meta de lucro', () => {
    const c = new PaperCampaignUseCase({ initialBankroll: 100, takeProfitPct: 25 });
    expect(c.placeBet('PLAYER', 25)).toBe(true);
    c.reconcileRound(mkRound(9, 4)); // saldo vai para 125 (= meta TP)
    expect(c.getBalance()).toBe(125);
    expect(c.getStatus()).toBe('TAKE_PROFIT_HIT');
    expect(c.placeBet('PLAYER', 10)).toBe(false);
  });

  it('calcula stake proporcional por % Fixa e Kelly Fracionário', () => {
    const fixedPct = new PaperCampaignUseCase({ initialBankroll: 1000, stakeMode: 'FIXED_PCT', baseStakePct: 2.5 });
    expect(fixedPct.calculateRecommendedStake(null)).toBe(25);

    const kelly = new PaperCampaignUseCase({ initialBankroll: 1000, stakeMode: 'FRACTIONAL_KELLY', kellyFraction: 0.25 });
    const orch = new BacBoOrchestrator();
    const biased = [
      mkRound(6, 7, 'r1'),
      mkRound(6, 7, 'r2'),
      mkRound(10, 4, 'r3'),
      mkRound(10, 4, 'r4'),
      mkRound(11, 5, 'r5'),
      mkRound(10, 4, 'r6')
    ];
    const analysis = orch.analyze(biased);
    const stake = kelly.calculateRecommendedStake(analysis);
    // Sem vantagem comprovada, o Kelly não aumenta a aposta acima do mínimo.
    expect(stake).toBe(kelly.getConfig().minStake);
  });

  it('permite cancelar aposta pendente antes da resolução e calcula métricas do ledger', () => {
    const c = new PaperCampaignUseCase({ initialBankroll: 100, takeProfitPct: 100, stopLossPct: 50 });
    c.placeBet('PLAYER', 15);
    expect(c.getBalance()).toBe(85);
    expect(c.cancelActiveBet()).toBe(true);
    expect(c.getBalance()).toBe(100);
    expect(c.hasActiveBet()).toBe(false);

    c.placeBet('PLAYER', 10);
    c.reconcileRound(mkRound(8, 4)); // +10
    c.placeBet('BANKER', 10);
    c.reconcileRound(mkRound(8, 4)); // -10
    c.placeBet('PLAYER', 10);
    c.reconcileRound(mkRound(9, 3)); // +10

    const m = c.getMetrics();
    expect(m.totalBets).toBe(3);
    expect(m.wins).toBe(2);
    expect(m.losses).toBe(1);
    expect(m.winRate).toBeCloseTo(66.67, 1);
    expect(m.profitFactor).toBeCloseTo(2.0, 2);
    expect(m.netPnl).toBe(10);
  });

  it('preserva estado completo via toSnapshot / restoreFromSnapshot', () => {
    const c1 = new PaperCampaignUseCase({ initialBankroll: 500, stakeMode: 'FIXED_AMOUNT', fixedAmount: 25 });
    c1.placeBet('PLAYER', 25, 1, 'ENTER_PLAYER');
    c1.reconcileRound(mkRound(9, 5));

    const snap = c1.toSnapshot();
    const c2 = new PaperCampaignUseCase(100);
    c2.restoreFromSnapshot(snap);

    expect(c2.getBalance()).toBe(525);
    expect(c2.getLedger()).toHaveLength(1);
    expect(c2.getConfig().fixedAmount).toBe(25);
  });
});
