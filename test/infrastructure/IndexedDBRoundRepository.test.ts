import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { IndexedDBRoundRepository } from '../../src/infrastructure/database/IndexedDBRoundRepository';
import { Round } from '../../src/core/entities/Round';
import { RoundSum } from '../../src/core/value-objects/RoundSum';

function mk(p: number, b: number, id: string, ts: number): Round {
  return Round.create(id, RoundSum.create(p), RoundSum.create(b), ts);
}

describe('IndexedDBRoundRepository', () => {
  let repo: IndexedDBRoundRepository;

  beforeEach(async () => {
    repo = new IndexedDBRoundRepository(100);
    await repo.clear();
  });

  it('salva e recupera rounds em ordem cronológica', async () => {
    await repo.save(mk(5, 6, 'r1', 1000));
    await repo.save(mk(6, 5, 'r2', 2000));
    await repo.save(mk(7, 7, 'r3', 3000));

    const result = await repo.getLatest(10);
    expect(result.isSuccess()).toBe(true);
    if (result.isSuccess()) {
      expect(result.value.map(r => r.getId())).toEqual(['r1', 'r2', 'r3']);
    }
  });

  it('deleteById remove item tanto da fila pendente quanto do IndexedDB', async () => {
    await repo.save(mk(5, 6, 'r1', 1000));
    await repo.save(mk(6, 5, 'r2', 2000));
    // Remove r2 ainda na fila pendente (antes do flush)
    await repo.deleteById('r2');

    const afterPendingDelete = await repo.getLatest(10);
    expect(afterPendingDelete.isSuccess()).toBe(true);
    if (afterPendingDelete.isSuccess()) {
      expect(afterPendingDelete.value.map(r => r.getId())).toEqual(['r1']);
    }

    // Remove r1 já gravado no IndexedDB
    await repo.deleteById('r1');
    const afterDbDelete = await repo.getLatest(10);
    expect(afterDbDelete.isSuccess()).toBe(true);
    if (afterDbDelete.isSuccess()) {
      expect(afterDbDelete.value).toHaveLength(0);
    }
  });

  it('respeita limit retornando os mais recentes', async () => {
    await repo.save(mk(5, 6, 'r1', 1000));
    await repo.save(mk(6, 5, 'r2', 2000));
    await repo.save(mk(7, 7, 'r3', 3000));

    const result = await repo.getLatest(2);
    expect(result.isSuccess()).toBe(true);
    if (result.isSuccess()) {
      expect(result.value.map(r => r.getId())).toEqual(['r2', 'r3']);
    }
  });

  it('clear remove tudo', async () => {
    await repo.save(mk(5, 6, 'r1', 1000));
    await repo.clear();
    const result = await repo.getLatest(10);
    expect(result.isSuccess()).toBe(true);
    if (result.isSuccess()) expect(result.value).toHaveLength(0);
  });

  it('preserva timestamp = 0 (epoch)', async () => {
    await repo.save(mk(5, 6, 'r0', 0));
    const result = await repo.getLatest(10);
    expect(result.isSuccess()).toBe(true);
    if (result.isSuccess()) {
      expect(result.value[0].getTimestamp()).toBe(0);
    }
  });
});
