import { describe, it, expect } from 'vitest';
import { BacBoOrchestrator } from '../../src/application/BacBoOrchestrator';
import { Round } from '../../src/core/entities/Round';
import { RoundSum } from '../../src/core/value-objects/RoundSum';

function mk(p: number, b: number, id: string): Round {
  return Round.create(id, RoundSum.create(p), RoundSum.create(b));
}

describe('BacBoOrchestrator', () => {
  const orchestrator = new BacBoOrchestrator();

  it('libera sinal direcional com 4 vitórias seguidas e forte momentum (não bloqueia prematuramente)', () => {
    const rounds = [
      mk(6, 7, 'r1'),
      mk(6, 7, 'r2'),
      mk(10, 4, 'r3'),
      mk(10, 4, 'r4'),
      mk(11, 5, 'r5'),
      mk(10, 4, 'r6')
    ];
    const res = orchestrator.analyze(rounds);
    expect(res.verdict.status).toBe('ENTER_PLAYER');
  });

  it('bloqueia entrada direcional apenas em cauda longa de 6+ vitórias seguidas', () => {
    const rounds = [
      mk(10, 4, 'r1'),
      mk(10, 4, 'r2'),
      mk(10, 4, 'r3'),
      mk(10, 4, 'r4'),
      mk(10, 4, 'r5'),
      mk(10, 4, 'r6')
    ];
    const res = orchestrator.analyze(rounds);
    expect(res.verdict.status).toBe('BLOCKED_STREAK');
  });

  it('não permite que atraso de TIE vete sinal direcional forte, mantendo tieAdvisory', () => {
    const rounds: Round[] = [];
    // 15 rodadas sem empate alternando em blocos de 2 (sem disparar CHOP nem streak longa)
    for (let i = 0; i < 15; i++) {
      rounds.push(i % 4 < 2 ? mk(6, 5, `base_${i}`) : mk(5, 6, `base_${i}`));
    }
    rounds.push(mk(10, 3, 'm1'), mk(10, 3, 'm2'), mk(11, 4, 'm3'), mk(10, 3, 'm4'));

    const res = orchestrator.analyze(rounds);
    expect(res.verdict.status).toBe('ENTER_PLAYER');
    expect(res.tieAdvisory).not.toBeNull();
  });
});
