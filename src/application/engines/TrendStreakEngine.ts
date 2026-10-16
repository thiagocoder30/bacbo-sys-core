import { Round, WinnerState } from '../../core/entities/Round';
import { Result, success, failure } from '../utils/Result';

export class StreakExhaustedError extends Error {
  constructor() {
    super(`Padrão não encontrado ou sequência atual muito instável.`);
    this.name = 'StreakExhaustedError';
  }
}

export type StreakType = 'REPEATING' | 'PING_PONG';

export interface StreakSignal {
  type: StreakType;
  dominant: WinnerState | null; // Null se for ping-pong
  consecutiveCount: number;
  exhaustionRisk: number; // 0.0 a 1.0 (1.0 = quebra estatisticamente iminente)
}

export class TrendStreakEngine {
  /**
   * Analisa a sequência atual em O(n), partindo do mais recente para trás.
   * @param rounds Histórico (RingBuffer toArray - cronológico: índice 0 = antigo, último = atual)
   * @param minStreak Mínimo de repetições para considerar padrão
   */
  public static analyze(
    rounds: Round[],
    minStreak: number = 3
  ): Result<StreakSignal, Error> {
    if (rounds.length < minStreak) {
      return failure(new StreakExhaustedError());
    }

    // Lemos de trás para frente (O(n) limitado à quebra do padrão)
    let currentStreakCount = 1;
    const lastWinner = rounds[rounds.length - 1].getWinner();
    
    // Ignoramos Empates para contar Streaks de P/B puros, ou re-inserimos na regra
    // Regra BacBo: Empate geralmente não quebra streak de Player/Banker, mas para
    // rigor matemático estrito, se der empate, a streak de repetição pura pausa.
    
    // Teste 1: Repetição Contínua (Repeating)
    for (let i = rounds.length - 2; i >= 0; i--) {
      if (rounds[i].getWinner() === lastWinner) {
        currentStreakCount++;
      } else if (rounds[i].getWinner() === 'TIE') {
        continue; // Ignora o empate na contagem de quebra, mas não soma à streak
      } else {
        break; // Quebrou o padrão
      }
    }

    if (currentStreakCount >= minStreak && lastWinner !== 'TIE') {
      // Cálculo de exaustão simplificado (probabilidade de 50/50 em Bernoulli)
      // A cada rodada extra, a chance de continuar divide por 2. 
      // Em 5 rodadas, o risco de quebra beira 96%.
      const exhaustionRisk = Math.min(1.0, 1 - Math.pow(0.5, currentStreakCount));
      
      return success({
        type: 'REPEATING',
        dominant: lastWinner,
        consecutiveCount: currentStreakCount,
        exhaustionRisk
      });
    }

    // (Espaço reservado O(n) para a lógica de PING_PONG futura)
    
    return failure(new StreakExhaustedError());
  }
}
