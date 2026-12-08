import { Round } from '../../core/entities/Round';
import { Result, success, failure } from '../utils/Result';

export interface MomentumSignal {
  dominant: 'PLAYER' | 'BANKER' | 'NEUTRAL';
  delta: number;
  ewmaDelta: number;
  zScore: number;
  flowConfirmed: boolean;
  isActionable: boolean;
}

export class ThermalMomentumEngine {
  private static readonly WINDOW_SIZE = 10;

  public static analyze(rounds: readonly Round[]): Result<MomentumSignal, Error> {
    if (rounds.length === 0) return failure(new Error('Sem dados suficientes'));

    const window = rounds.slice(-this.WINDOW_SIZE);
    const n = window.length;
    const alpha = 2 / (n + 1);
    const decay = 1 - alpha;

    let diffTotal = 0;
    let ewmaDiff = window[0].getEffectiveDiff();
    let ewmaVariance = window[0].getDiffVariance();

    for (let i = 0; i < n; i++) {
      const diff = window[i].getEffectiveDiff();
      const variance = window[i].getDiffVariance();
      diffTotal += diff;

      if (i > 0) {
        ewmaDiff = (alpha * diff) + (decay * ewmaDiff);
        ewmaVariance = (alpha * alpha * variance) + (decay * decay * ewmaVariance);
      }
    }

    const rawDiff = diffTotal / n;
    const delta = Math.abs(rawDiff);
    const ewmaDelta = Math.abs(ewmaDiff);
    const standardError = Math.sqrt(Math.max(1e-9, ewmaVariance));
    const zScore = ewmaDelta / standardError;

    const dominant: 'PLAYER' | 'BANKER' | 'NEUTRAL' =
      ewmaDiff > 0.05 ? 'PLAYER' : (ewmaDiff < -0.05 ? 'BANKER' : 'NEUTRAL');

    let lastNonTieWinner: 'PLAYER' | 'BANKER' | null = null;
    for (let i = window.length - 1; i >= 0; i--) {
      const w = window[i].getWinner();
      if (w !== 'TIE') {
        lastNonTieWinner = w;
        break;
      }
    }

    const flowConfirmed = dominant !== 'NEUTRAL' && lastNonTieWinner === dominant;
    const isActionable = n >= 6 && ewmaDelta >= 1.8 && zScore >= 1.85 && flowConfirmed;

    return success({
      dominant,
      delta,
      ewmaDelta,
      zScore,
      flowConfirmed,
      isActionable
    });
  }
}
