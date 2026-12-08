import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { IndexedDBSessionRepository } from '../../src/infrastructure/database/IndexedDBSessionRepository';
import { IndexedDBRoundRepository } from '../../src/infrastructure/database/IndexedDBRoundRepository';
import { PaperCampaignUseCase } from '../../src/application/paper-trading/PaperCampaignUseCase';
import { Round } from '../../src/core/entities/Round';
import { RoundSum } from '../../src/core/value-objects/RoundSum';

describe('IndexedDBSessionRepository & Round Origin', () => {
  let sessionRepo: IndexedDBSessionRepository;
  let roundRepo: IndexedDBRoundRepository;

  beforeEach(async () => {
    sessionRepo = new IndexedDBSessionRepository();
    roundRepo = new IndexedDBRoundRepository(100);
    await sessionRepo.clearAll();
    await roundRepo.clear();
  });

  it('salva, carrega sessão ativa e arquiva sessões encerradas', async () => {
    const campaign = new PaperCampaignUseCase({ initialBankroll: 200, stakeMode: 'FIXED_AMOUNT', fixedAmount: 20 });
    campaign.placeBet('PLAYER', 20);
    campaign.reconcileRound(Round.create('r1', RoundSum.create(9), RoundSum.create(4), 1000, 'LIVE'));

    await sessionRepo.saveActiveSession(campaign.toSnapshot());

    const loaded = await sessionRepo.loadActiveSession();
    expect(loaded.isSuccess()).toBe(true);
    if (loaded.isSuccess() && loaded.value) {
      expect(loaded.value.balance).toBe(220);
      expect(loaded.value.ledger).toHaveLength(1);
    }

    campaign.closeSession();
    await sessionRepo.archiveSession(campaign.toSnapshot());

    const archived = await sessionRepo.getArchivedSessions(10);
    expect(archived.isSuccess()).toBe(true);
    if (archived.isSuccess()) {
      expect(archived.value).toHaveLength(1);
      expect(archived.value[0].status).toBe('CLOSED');
    }
  });

  it('preserva origem WARMUP e LIVE nas rodadas persistidas', async () => {
    await roundRepo.save(Round.create('w1', RoundSum.create(6), RoundSum.create(5), 1000, 'WARMUP'));
    await roundRepo.save(Round.create('l1', RoundSum.create(8), RoundSum.create(4), 2000, 'LIVE'));

    const res = await roundRepo.getLatest(10);
    expect(res.isSuccess()).toBe(true);
    if (res.isSuccess()) {
      expect(res.value[0].getOrigin()).toBe('WARMUP');
      expect(res.value[1].getOrigin()).toBe('LIVE');
    }
  });
});
