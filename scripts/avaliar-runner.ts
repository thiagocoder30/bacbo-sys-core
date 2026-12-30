// Mede o acerto de cada estratégia: aposta fixa, sem banca, stop ou cooldown.
import fs from 'node:fs';
import { BacBoOrchestrator, type RiskProfile } from '../src/application/BacBoOrchestrator';
import { Round, type WinnerState } from '../src/core/entities/Round';
import { RoundSum } from '../src/core/value-objects/RoundSum';

type Acc = { n: number; g: number; e: number };

function wilson(g: number, n: number): string {
  const z = 1.96, p = g / n, d = 1 + z * z / n;
  const c = p + z * z / (2 * n), m = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
  return `${(100 * (c - m) / d).toFixed(1)}–${(100 * (c + m) / d).toFixed(1)}%`;
}

export function avaliar(arquivo?: string, total = 200000): void {
  let seed = 12345;
  const rng = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let r = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
  const dado = () => 1 + Math.floor(rng() * 6);

  let rodadas: Round[];
  if (arquivo) {
    const mapa: Record<string, WinnerState> = { P: 'PLAYER', B: 'BANKER', T: 'TIE' };
    // Uma letra (P, B ou T) por linha, da mais antiga para a mais nova.
    rodadas = fs.readFileSync(arquivo, 'utf-8').split('\n')
      .map(l => mapa[l.trim().toUpperCase()]).filter(Boolean)
      .map((w, i) => Round.createQuick(`h${i}`, w, i));
    console.log(`Histórico real: ${rodadas.length} rodadas`);
  } else {
    rodadas = Array.from({ length: total }, (_, i) =>
      Round.create(`s${i}`, RoundSum.create(dado() + dado()), RoundSum.create(dado() + dado()), i));
    console.log(`Dados justos simulados: ${total} rodadas`);
  }

  const orq = new BacBoOrchestrator();
  for (const profile of ['CONSERVATIVE', 'MODERATE', 'AGGRESSIVE'] as RiskProfile[]) {
    const acc: Record<string, Acc> = {};
    for (let i = 6; i < rodadas.length; i++) {
      const a = orq.analyze(rodadas.slice(Math.max(0, i - 200), i), { profile, tieCoverMode: 'OFF' });
      const st = a.verdict.status;
      if (st !== 'ENTER_PLAYER' && st !== 'ENTER_BANKER') continue;
      const alvo = st === 'ENTER_PLAYER' ? 'PLAYER' : 'BANKER';
      const saiu = rodadas[i].getWinner();
      for (const k of ['TOTAL', a.strategyTag]) {
        const x = (acc[k] ??= { n: 0, g: 0, e: 0 });
        if (saiu === 'TIE') x.e++; else { x.n++; if (saiu === alvo) x.g++; }
      }
    }
    console.log(`\n${profile}`);
    for (const [k, x] of Object.entries(acc)) {
      if (!x.n) continue;
      const saldo = x.g - (x.n - x.g) - 0.1 * x.e;
      console.log(`  ${k.padEnd(16)} ${(100 * x.g / x.n).toFixed(2)}% em ${x.n} (IC95% ${wilson(x.g, x.n)}) | por aposta ${(100 * saldo / (x.n + x.e)).toFixed(2)}%`);
    }
  }
}
