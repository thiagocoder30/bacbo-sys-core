import { describe, it, expect } from 'vitest';
import { BacBoOrchestrator } from '../../src/application/BacBoOrchestrator';
import { Round } from '../../src/core/entities/Round';
import { RoundSum } from '../../src/core/value-objects/RoundSum';

function mk(p: number, b: number, id: string): Round {
  return Round.create(id, RoundSum.create(p), RoundSum.create(b));
}

function mkQ(w: 'PLAYER' | 'BANKER' | 'TIE', id: string): Round {
  return Round.createQuick(id, w);
}

describe('BacBoOrchestrator (Multi-Regime v2.3)', () => {
  const orchestrator = new BacBoOrchestrator();

  it('libera sinal direcional com 4 vitórias seguidas e forte momentum', () => {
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
    expect(res.strategyTag).toBe('SURF TENDÊNCIA');
    expect(res.confluenceScore).toBeGreaterThanOrEqual(68);
  });

  it('opera Contra-Chop no perfil Moderado e bloqueia no perfil Conservador', () => {
    const chopRounds: Round[] = [];
    for (let i = 0; i < 12; i++) {
      chopRounds.push(i % 2 === 0 ? mkQ('PLAYER', `c${i}`) : mkQ('BANKER', `c${i}`));
    }
    // Último vencedor foi BANKER -> Contra-Chop sugere PLAYER
    const modRes = orchestrator.analyze(chopRounds, { profile: 'MODERATE', tieCoverMode: 'OFF' });
    expect(modRes.verdict.status).toBe('ENTER_PLAYER');
    expect(modRes.strategyTag).toBe('CONTRA-CHOP');
    const modCombo = orchestrator.analyze(chopRounds, { profile: 'MODERATE', tieCoverMode: 'AUTO' });
    expect(modCombo.verdict.status).toBe('ENTER_PLAYER_TIE');

    const consRes = orchestrator.analyze(chopRounds, { profile: 'CONSERVATIVE' });
    expect(consRes.verdict.status).toBe('BLOCKED_CHOP');
  });

  it('detecta Bloco 2x2 (PP-BB-PP-B) e entra na 2ª perna do par no perfil Moderado', () => {
    const seq: ('PLAYER' | 'BANKER')[] = [
      'PLAYER', 'PLAYER',
      'BANKER', 'BANKER',
      'PLAYER', 'PLAYER',
      'BANKER'
    ];
    const rounds = seq.map((w, i) => mkQ(w, `b${i}`));
    const res = orchestrator.analyze(rounds, { profile: 'MODERATE' });
    expect(res.verdict.status).toBe('ENTER_BANKER');
    expect(res.strategyTag).toBe('BLOCO 2x2');
  });

  it('bloqueia cauda de 6+ vitórias no Moderado e sugere Quebra de Cauda no Agressivo', () => {
    const rounds = [
      mk(10, 4, 'r1'),
      mk(10, 4, 'r2'),
      mk(10, 4, 'r3'),
      mk(10, 4, 'r4'),
      mk(10, 4, 'r5'),
      mk(10, 4, 'r6')
    ];
    const modRes = orchestrator.analyze(rounds, { profile: 'MODERATE' });
    expect(modRes.verdict.status).toBe('BLOCKED_STREAK');

    const agrRes = orchestrator.analyze(rounds, { profile: 'AGGRESSIVE' });
    expect(agrRes.verdict.status).toBe('ENTER_BANKER');
    expect(agrRes.strategyTag).toBe('QUEBRA CAUDA');
  });

  it('ativa Cooldown Anti-Tilt após 2 perdas consecutivas em sinais', () => {
    const rounds = [
      mk(6, 7, 'r1'),
      mk(6, 7, 'r2'),
      mk(10, 4, 'r3'),
      mk(10, 4, 'r4'),
      mk(11, 5, 'r5'),
      mk(10, 4, 'r6')
    ];
    const res = orchestrator.analyze(rounds, {
      profile: 'MODERATE',
      consecutiveSignalLosses: 2,
      roundsSinceLastSignalLoss: 0
    });
    expect(res.verdict.status).toBe('COOLDOWN');
    expect(res.cooldownRemaining).toBe(2);
  });

  it('mantém tieAdvisory sem vetar sinal direcional forte', () => {
    const rounds: Round[] = [];
    for (let i = 0; i < 15; i++) {
      rounds.push(i % 4 < 2 ? mk(6, 5, `base_${i}`) : mk(5, 6, `base_${i}`));
    }
    rounds.push(mk(10, 3, 'm1'), mk(10, 3, 'm2'), mk(11, 4, 'm3'), mk(10, 3, 'm4'));

    const res = orchestrator.analyze(rounds);
    expect(res.verdict.status).toBe('ENTER_PLAYER_TIE');
    expect(res.hasTieCover).toBe(true);
    expect(res.tieAdvisory).not.toBeNull();
  });
});
