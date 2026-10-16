import { Round } from '../../core/entities/Round';
import { Result, success, failure } from '../utils/Result';

export class NoTieWindowError extends Error {
  constructor() {
    super(`Nenhuma janela madura de empate identificada.`);
    this.name = 'NoTieWindowError';
  }
}

// Grupos de pagamento do Bac Bo
export type TieTier = 'EXTREME' | 'HIGH' | 'MEDIUM' | 'COMMON';

export interface TieOpportunitySignal {
  tier: TieTier;
  targetSums: number[]; // Ex: [2, 12]
  payoutOdds: number;   // Ex: 88
  roundsSinceLast: number;
  expectedFrequency: number; // Média de rodadas que demora para sair (1 em X)
  urgency: number; // 1.0 ou maior significa "atraso matemático" (Maduro)
}

export class LongTailTieEngine {
  // Probabilidades (1 em X) baseadas em 4d6 cruzados (curva normal)
  private static EXPECTED_FREQUENCIES = {
    EXTREME: 36,  // Para soma 2 ou 12 (Simplificação: 1 em ~36 considerando as permutações de P/B)
    HIGH: 18,     // Para soma 3 ou 11
    MEDIUM: 8,    // Para soma 4 ou 10
    COMMON: 4     // Para somas centrais 5, 6, 7, 8, 9
  };

  /**
   * Monitora a ausência (dormência) dos empates O(n).
   */
  public static analyze(rounds: Round[]): Result<TieOpportunitySignal, Error> {
    if (rounds.length === 0) return failure(new NoTieWindowError());

    // Conta quantos passos atrás do mais recente ocorreu o último TIE Extreme
    let roundsSinceExtreme = 0;

    for (let i = rounds.length - 1; i >= 0; i--) {
      const round = rounds[i];
      if (round.getWinner() === 'TIE') {
        const sum = round.getPlayerSum().getValue(); // Em caso de TIE, playerSum e bankerSum são iguais
        if (sum === 2 || sum === 12) {
          break; // Encontrou o último
        }
      }
      roundsSinceExtreme++;
    }

    const urgency = roundsSinceExtreme / this.EXPECTED_FREQUENCIES.EXTREME;

    // Se o atraso chegou ou ultrapassou a média estatística (urgency >= 1.0)
    // O evento está 'maduro' para entrar no funil de apostas fracionadas
    if (urgency >= 1.0) {
      return success({
        tier: 'EXTREME',
        targetSums: [2, 12],
        payoutOdds: 88,
        roundsSinceLast: roundsSinceExtreme,
        expectedFrequency: this.EXPECTED_FREQUENCIES.EXTREME,
        urgency
      });
    }

    return failure(new NoTieWindowError());
  }
}
