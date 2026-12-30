import { describe, it, expect } from 'vitest';
import { BacBoOrchestrator } from '../../src/application/BacBoOrchestrator';
import { PaperCampaignUseCase } from '../../src/application/paper-trading/PaperCampaignUseCase';
import { Round } from '../../src/core/entities/Round';
import { RoundSum } from '../../src/core/value-objects/RoundSum';

function mk(p: number, b: number, id: string): Round {
  return Round.create(id, RoundSum.create(p), RoundSum.create(b));
}

describe('Sinal Combo Direcional + Tie (v2.5.0)', () => {
  const orchestrator = new BacBoOrchestrator();

  it('eleva sinal direcional para ENTER_PLAYER_TIE com a cobertura ligada', () => {
    const rounds: Round[] = [
      mk(6, 5, 'b1'), mk(6, 5, 'b2'),
      mk(5, 6, 'b3'), mk(5, 6, 'b4'),
      mk(6, 5, 'b5'), mk(6, 5, 'b6'),
      mk(5, 6, 'b7'), mk(5, 6, 'b8'),
      mk(10, 4, 'p1'), mk(10, 4, 'p2'), mk(11, 5, 'p3'), mk(10, 4, 'p4')
    ];

    const res = orchestrator.analyze(rounds, { profile: 'MODERATE', tieCoverMode: 'ALWAYS' });
    expect(res.verdict.status).toBe('ENTER_PLAYER_TIE');
    expect(res.hasTieCover).toBe(true);
    expect(res.strategyTag).toContain('+ TIE');
  });

  it('liquida combo PLAYER R$ 5,00 + TIE R$ 2,50 com lucro alto ao bater Tie 10x', () => {
    const campaign = new PaperCampaignUseCase({
      initialBankroll: 100,
      tableVariant: 'BACBO_LIVE'
    });

    expect(campaign.placeComboBet('PLAYER', 5.0, 2.5, 'ENTER_PLAYER_TIE')).toBe(true);
    expect(campaign.getBalance()).toBe(92.5);

    // Saiu empate de 10x (soma 4-4)
    const tie10x = Round.createTieWithMultiplier('r_tie10', 10);
    campaign.reconcileRound(tie10x);

    // Player Push 90% (+4.50) + Tie 10:1 (+27.50) = +32.00 -> Saldo 124.50 (Lucro líquido +R$ 24,50)
    expect(campaign.getBalance()).toBe(124.5);
    expect(campaign.getMetrics().netPnl).toBe(24.5);
  });
});
