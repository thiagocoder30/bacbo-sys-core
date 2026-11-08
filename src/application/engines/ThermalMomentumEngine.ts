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
  // Desvio padrão teórico da diferença de 2d6 vs 2d6: sqrt(35/6 + 35/6) = 3.41565
  private static readonly THEORETICAL_DIFF_STD = 3.41565;

  public static analyze(rounds: readonly Round[]): Result<MomentumSignal, Error> {
    if (rounds.length === 0) return failure(new Error("Sem dados suficientes"));

    const window = rounds.slice(-this.WINDOW_SIZE);
    const n = window.length;
    const alpha = 2 / (n + 1);

    let pSumTotal = 0;
    let bSumTotal = 0;
    let ewmaDiff = window[0].getPlayerSum().getValue() - window[0].getBankerSum().getValue();

    for (let i = 0; i < n; i++) {
      const p = window[i].getPlayerSum().getValue();
      const b = window[i].getBankerSum().getValue();
      const diff = p - b;
      pSumTotal += p;
      bSumTotal += b;
      ewmaDiff = i === 0 ? diff : (alpha * diff) + ((1 - alpha) * ewmaDiff);
    }

    const rawDiff = (pSumTotal - bSumTotal) / n;
    const delta = Math.abs(rawDiff);
    const ewmaDelta = Math.abs(ewmaDiff);

    // Erro padrão ajustado pelo tamanho da janela atual
    const standardError = this.THEORETICAL_DIFF_STD / Math.sqrt(n);
    const zScore = ewmaDelta / standardError;

    const dominant: 'PLAYER' | 'BANKER' | 'NEUTRAL' =
      ewmaDiff > 0.05 ? 'PLAYER' : (ewmaDiff < -0.05 ? 'BANKER' : 'NEUTRAL');

    // Confirmação de fluxo imediato: o último giro não-empate deve convergir com o lado dominante
    let lastNonTieWinner: 'PLAYER' | 'BANKER' | null = null;
    for (let i = window.length - 1; i >= 0; i--) {
      const w = window[i].getWinner();
      if (w !== 'TIE') {
        lastNonTieWinner = w;
        break;
      }
    }

    const flowConfirmed = dominant !== 'NEUTRAL' && lastNonTieWinner === dominant;
    const isActionable = n >= 6 && delta >= 2.0 && zScore >= 1.85 && flowConfirmed;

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
