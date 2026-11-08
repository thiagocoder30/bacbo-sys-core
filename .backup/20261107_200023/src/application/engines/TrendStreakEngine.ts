import { Round, WinnerState } from '../../core/entities/Round';
import { Result, success, failure } from '../utils/Result';

export type TableRegime = 'TREND' | 'CHOP' | 'NEUTRAL';

export interface StreakSignal {
  dominant: WinnerState | 'NONE';
  consecutiveCount: number;
  exhaustionRisk: number;
  chopRate: number;
  isChoppy: boolean;
  regime: TableRegime;
}

export class TrendStreakEngine {
  private static readonly CHOP_WINDOW = 8;

  public static analyze(rounds: readonly Round[]): Result<StreakSignal, Error> {
    if (rounds.length === 0) return failure(new Error("Sem dados suficientes"));

    const nonTieWinners: ('PLAYER' | 'BANKER')[] = [];
    for (let i = 0; i < rounds.length; i++) {
      const w = rounds[i].getWinner();
      if (w === 'PLAYER' || w === 'BANKER') nonTieWinners.push(w);
    }

    if (nonTieWinners.length === 0) {
      return success({
        dominant: 'NONE',
        consecutiveCount: 0,
        exhaustionRisk: 0,
        chopRate: 0,
        isChoppy: false,
        regime: 'NEUTRAL'
      });
    }

    const currentWinner = nonTieWinners[nonTieWinners.length - 1];
    let count = 0;
    for (let i = nonTieWinners.length - 1; i >= 0; i--) {
      if (nonTieWinners[i] === currentWinner) count++;
      else break;
    }

    // Cálculo de Entropia de Transição (Detector de Ping-Pong / Xadrez)
    const recent = nonTieWinners.slice(-this.CHOP_WINDOW);
    let alternations = 0;
    for (let i = 1; i < recent.length; i++) {
      if (recent[i] !== recent[i - 1]) alternations++;
    }

    const transitions = recent.length - 1;
    const chopRate = transitions > 0 ? alternations / transitions : 0;
    const isChoppy = transitions >= 4 && chopRate >= 0.65;

    const exhaustionRisk = 1 - Math.pow(0.5, count);
    const regime: TableRegime = isChoppy ? 'CHOP' : (count >= 3 ? 'TREND' : 'NEUTRAL');

    return success({
      dominant: currentWinner,
      consecutiveCount: count,
      exhaustionRisk,
      chopRate,
      isChoppy,
      regime
    });
  }
}
