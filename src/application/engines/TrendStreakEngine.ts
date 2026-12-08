import { Round, WinnerState } from '../../core/entities/Round';
import { Result, success, failure } from '../utils/Result';

export type TableRegime = 'TREND' | 'CHOP' | 'DOUBLE_BLOCK' | 'NEUTRAL';

export interface StreakSignal {
  dominant: WinnerState | 'NONE';
  consecutiveCount: number;
  exhaustionRisk: number;
  isExhausted: boolean;
  chopRate: number;
  repeatRate: number;
  isChoppy: boolean;
  isDoubleBlock: boolean;
  doubleBlockTarget: 'PLAYER' | 'BANKER' | null;
  regime: TableRegime;
}

export class TrendStreakEngine {
  /** 12 não-empates -> 11 transições. */
  private static readonly CHOP_WINDOW = 12;
  /** Mínimo de transições para poder estatístico. */
  private static readonly MIN_TRANSITIONS = 10;
  /** Nível de significância one-sided (H0: alternância = moeda justa). */
  private static readonly CHOP_ALPHA = 0.05;
  /** Só marca exaustão em caudas longas (6+ vitórias seguidas). */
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

  private static extractRunLengths(seq: readonly ('PLAYER' | 'BANKER')[]): number[] {
    if (seq.length === 0) return [];
    const runs: number[] = [];
    let current = seq[0];
    let len = 1;
    for (let i = 1; i < seq.length; i++) {
      if (seq[i] === current) {
        len++;
      } else {
        runs.push(len);
        current = seq[i];
        len = 1;
      }
    }
    runs.push(len);
    return runs;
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
        repeatRate: 0,
        isChoppy: false,
        isDoubleBlock: false,
        doubleBlockTarget: null,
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
    const repeatRate = transitions > 0 ? 1 - chopRate : 0;

    const hasEnoughData = transitions >= this.MIN_TRANSITIONS;
    const pValue = hasEnoughData ? this.binomialTail(transitions, alternations) : 1;
    const isChoppy = hasEnoughData && pValue < this.CHOP_ALPHA;

    // Detecção de padrão 2x2 (ex: PP-BB-PP-B -> entra na 2ª perna B)
    let isDoubleBlock = false;
    let doubleBlockTarget: 'PLAYER' | 'BANKER' | null = null;
    if (!isChoppy && recent.length >= 7 && count === 1) {
      const runs = this.extractRunLengths(recent);
      const completedRuns = runs.slice(0, -1);
      if (completedRuns.length >= 3) {
        const pairCount = completedRuns.filter(len => len === 2).length;
        const maxCompleted = Math.max(...completedRuns);
        if (pairCount / completedRuns.length >= 0.75 && maxCompleted <= 3) {
          isDoubleBlock = true;
          doubleBlockTarget = currentWinner;
        }
      }
    }

    const exhaustionRisk = 1 - Math.pow(0.5, count);
    const isExhausted = count >= this.EXHAUSTION_MIN_STREAK;
    const regime: TableRegime = isChoppy
      ? 'CHOP'
      : (isDoubleBlock ? 'DOUBLE_BLOCK' : (count >= 3 ? 'TREND' : 'NEUTRAL'));

    return success({
      dominant: currentWinner,
      consecutiveCount: count,
      exhaustionRisk,
      isExhausted,
      chopRate,
      repeatRate,
      isChoppy,
      isDoubleBlock,
      doubleBlockTarget,
      regime
    });
  }
}
