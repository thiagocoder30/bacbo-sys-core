import { describe, it, expect } from 'vitest';
import { PaperCampaignUseCase } from '../../src/application/paper-trading/PaperCampaignUseCase';

describe('PaperCampaignUseCase — Pisos Mínimos de Mesa', () => {
  it('aplica piso mínimo de R$ 2,50 para BacBo Ao Vivo em banca de R$ 100', () => {
    const campaign = new PaperCampaignUseCase({
      initialBankroll: 100,
      tableVariant: 'BACBO_LIVE',
      stakeMode: 'FRACTIONAL_KELLY',
      kellyFraction: 0.25
    });

    expect(campaign.getConfig().minStake).toBe(2.5);
    expect(campaign.calculateRecommendedStake(null)).toBe(2.5);
    expect(campaign.placeBet('PLAYER', 1.0)).toBe(false);
    expect(campaign.placeBet('PLAYER', 2.5)).toBe(true);
    expect(campaign.getBalance()).toBe(97.5);
  });

  it('aplica piso mínimo de R$ 5,00 para BacBo Original', () => {
    const campaign = new PaperCampaignUseCase({
      initialBankroll: 100,
      tableVariant: 'BACBO_ORIGINAL',
      stakeMode: 'FRACTIONAL_KELLY',
      kellyFraction: 0.25
    });

    expect(campaign.getConfig().minStake).toBe(5.0);
    expect(campaign.calculateRecommendedStake(null)).toBe(5.0);
    expect(campaign.placeBet('BANKER', 2.5)).toBe(false);
    expect(campaign.placeBet('BANKER', 5.0)).toBe(true);
    expect(campaign.getBalance()).toBe(95.0);
  });
});
