import { Round } from '../../core/entities/Round';
import { Result, success, failure } from '../utils/Result';

export class NoTieWindowError extends Error {
  constructor() {
    super(`Nenhuma janela madura de empate identificada.`);
    this.name = 'NoTieWindowError';
  }
}

export type TieTier = 'EXTREME' | 'HIGH' | 'MEDIUM' | 'COMMON';

export interface TieOpportunitySignal {
  tier: TieTier;
  targetSums: number[];
  payoutOdds: number;
  roundsSinceLast: number;
  expectedFrequency: number;
  urgency: number;
}

export class LongTailTieEngine {
  private static EXPECTED_FREQUENCIES = {
    EXTREME: 648,  // 1/1296 + 1/1296 (2/1296 ou 1 em 648)
    HIGH: 72,
    MEDIUM: 22,
    COMMON: 6
  };

  public static analyze(rounds: Round[]): Result<TieOpportunitySignal, Error> {
    if (rounds.length === 0) return failure(new NoTieWindowError());

    let roundsSinceExtreme = 0;

    for (let i = rounds.length - 1; i >= 0; i--) {
      const round = rounds[i];
      if (round.getWinner() === 'TIE') {
        const sum = round.getPlayerSum().getValue();
        if (sum === 2 || sum === 12) break;
      }
      roundsSinceExtreme++;
    }

    const urgency = roundsSinceExtreme / this.EXPECTED_FREQUENCIES.EXTREME;

    if (urgency >= 1.5) {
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
