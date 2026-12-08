import { Round, WinnerState } from '../../core/entities/Round';
import { Result, success, failure } from '../utils/Result';

export type TableRegime = 'TREND' | 'CHOP' | 'NEUTRAL';

export interface StreakSignal {
  dominant: WinnerState | 'NONE';
  consecutiveCount: number;
  exhaustionRisk: number;
  isExhausted: boolean;
  chopRate: number;
  isChoppy: boolean;
  regime: TableRegime;
}

export class TrendStreakEngine {
  /** 12 não-empates -> 11 transições. */
  private static readonly CHOP_WINDOW = 12;
  /** Mínimo de transições para poder estatístico. */
  private static readonly MIN_TRANSITIONS = 10;
  /** Nível de significância one-sided (H0: alternância = moeda justa). */
  private static readonly CHOP_ALPHA = 0.05;
  /** Só veta tendência por exaustão em caudas longas (6+ vitórias seguidas). */
  private static readonly EXHAUSTION_MIN_STREAK = 6;

  /** P(X >= k) com X ~ Binomial(n, p). */
  private static binomialTail(n: number, k: number, p: number = 0.5): number {
    let sum = 0;
    for (let i = k; i <= n; i++) {
      let coeff = 1;
      for (let j = 0; j < i; j++) coeff = (coeff * (n - j)) / (j + 1);
      sum += coeff * Math.pow(p, i) * Math.pow(1 - p, n - i);
    }
    return sum;
  }

  public static analyze(rounds: readonly Round[]): Result<StreakSignal, Error> {
    if (rounds.length === 0) return failure(new Error('Sem dados suficientes'));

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
        isExhausted: false,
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

    const recent = nonTieWinners.slice(-this.CHOP_WINDOW);
    let alternations = 0;
    for (let i = 1; i < recent.length; i++) {
      if (recent[i] !== recent[i - 1]) alternations++;
    }
    const transitions = recent.length - 1;
    const chopRate = transitions > 0 ? alternations / transitions : 0;

    const hasEnoughData = transitions >= this.MIN_TRANSITIONS;
    const pValue = hasEnoughData ? this.binomialTail(transitions, alternations) : 1;
    const isChoppy = hasEnoughData && pValue < this.CHOP_ALPHA;

    const exhaustionRisk = 1 - Math.pow(0.5, count);
    const isExhausted = count >= this.EXHAUSTION_MIN_STREAK;
    const regime: TableRegime = isChoppy ? 'CHOP' : (count >= 3 ? 'TREND' : 'NEUTRAL');

    return success({
      dominant: currentWinner,
      consecutiveCount: count,
      exhaustionRisk,
      isExhausted,
      chopRate,
      isChoppy,
      regime
    });
  }
}
