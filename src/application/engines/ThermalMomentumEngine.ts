import { Round } from '../../core/entities/Round';
import { Result, success, failure } from '../utils/Result';

// Erros Específicos para a Engine (Fail Fast sem Throw)
export class InsufficientDataError extends Error {
  constructor(required: number, current: number) {
    super(`Dados insuficientes para análise térmica. Necessário: ${required}, Atual: ${current}`);
    this.name = 'InsufficientDataError';
  }
}

export class WeakMomentumError extends Error {
  constructor(delta: number) {
    super(`Assimetria térmica muito baixa (${delta.toFixed(2)}). Padrão invisível ou inexistente.`);
    this.name = 'WeakMomentumError';
  }
}

// Tipo Literal do Sinal de Sucesso
export interface MomentumSignal {
  dominant: 'PLAYER' | 'BANKER';
  delta: number;           // Qual o tamanho da vantagem
  playerAvgForce: number;  // Força média (pontos de margem) do Player
  bankerAvgForce: number;  // Força média (pontos de margem) do Banker
}

export class ThermalMomentumEngine {
  /**
   * Analisa a assimetria térmica (Momentum) em complexidade O(n).
   * @param rounds Histórico extraído do RingBuffer (Array limpo)
   * @param windowSize Quantas rodadas olhar para trás (padrão: 10)
   * @param minDelta Diferença mínima exigida para sinalizar entrada (padrão: 1.5)
   */
  public static analyze(
    rounds: Round[], 
    windowSize: number = 10,
    minDelta: number = 1.5
  ): Result<MomentumSignal, Error> {
    
    // Fail Fast 1: Precisamos de uma janela mínima
    if (rounds.length < windowSize) {
      return failure(new InsufficientDataError(windowSize, rounds.length));
    }

    // Isola os últimos 'windowSize' elementos (Alocação mínima, apenas referências)
    const window = rounds.slice(-windowSize);

    let playerForceSum = 0;
    let playerWins = 0;
    let bankerForceSum = 0;
    let bankerWins = 0;

    // Loop estrito em O(n) iterando apenas na janela. Zero filter() ou reduce() aninhados.
    for (let i = 0; i < window.length; i++) {
      const round = window[i];
      const winner = round.getWinner();
      const force = round.getForceMargin(); // Traz o módulo da diferença matemática

      if (winner === 'PLAYER') {
        playerForceSum += force;
        playerWins++;
      } else if (winner === 'BANKER') {
        bankerForceSum += force;
        bankerWins++;
      }
    }

    const playerAvgForce = playerWins > 0 ? playerForceSum / playerWins : 0;
    const bankerAvgForce = bankerWins > 0 ? bankerForceSum / bankerWins : 0;

    const delta = Math.abs(playerAvgForce - bankerAvgForce);

    // Fail Fast 2: Se a assimetria for menor que o delta seguro, não há padrão acionável
    if (delta < minDelta) {
      return failure(new WeakMomentumError(delta));
    }

    const dominant: 'PLAYER' | 'BANKER' = playerAvgForce > bankerAvgForce ? 'PLAYER' : 'BANKER';

    return success({
      dominant,
      delta,
      playerAvgForce,
      bankerAvgForce
    });
  }
}
