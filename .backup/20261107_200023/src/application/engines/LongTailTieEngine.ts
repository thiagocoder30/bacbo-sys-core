import { Round } from '../../core/entities/Round';
import { Result, success, failure } from '../utils/Result';

export interface TieOpportunitySignal {
  tier: 'EXTREME' | 'HIGH' | 'GLOBAL';
  roundsSinceLast: number;
  expectedFrequency: number;
  urgency: number;
  poissonConfidence: number;
  globalTieDelay: number;
  globalTieExpected: number;
  globalPoissonConfidence: number;
  payoutOdds: number;
  isActionable: boolean;
}

export class LongTailTieEngine {
  // Combinatória real 2d6 vs 2d6 (1296 combinações):
  // Empates Elite (2, 3, 11, 12) = 10/1296 -> 1 a cada 129.6 rodadas
  private static readonly ELITE_PROB = 10 / 1296;
  private static readonly ELITE_EXPECTED = 130;

  // Qualquer Empate = 146/1296 -> 1 a cada 8.88 rodadas
  private static readonly GLOBAL_TIE_PROB = 146 / 1296;
  private static readonly GLOBAL_TIE_EXPECTED = 9;

  public static analyze(rounds: readonly Round[]): Result<TieOpportunitySignal, Error> {
    if (rounds.length === 0) return failure(new Error("Sem dados suficientes"));

    let roundsSinceLastElite = 0;
    let foundElite = false;

    let globalTieDelay = 0;
    let foundGlobal = false;

    for (let i = rounds.length - 1; i >= 0; i--) {
      const r = rounds[i];
      if (r.getWinner() === 'TIE') {
        if (!foundGlobal) foundGlobal = true;
        const val = r.getPlayerSum().getValue();
        if (val === 2 || val === 3 || val === 11 || val === 12) {
          foundElite = true;
          break;
        }
      }
      if (!foundGlobal) globalTieDelay++;
      if (!foundElite) roundsSinceLastElite++;
    }

    const urgency = roundsSinceLastElite / this.ELITE_EXPECTED;
    const globalUrgency = globalTieDelay / this.GLOBAL_TIE_EXPECTED;

    // Probabilidade Acumulada Geométrica: P(Atraso >= k) = 1 - (1 - p)^k
    const poissonConfidence = 1 - Math.pow(1 - this.ELITE_PROB, roundsSinceLastElite);
    const globalPoissonConfidence = 1 - Math.pow(1 - this.GLOBAL_TIE_PROB, globalTieDelay);

    const eliteTrigger = urgency >= 1.35; // >= 175 rodadas sem 2, 3, 11, 12 (~74% saturação)
    const globalTrigger = globalTieDelay >= 18; // >= 18 rodadas sem NENHUM empate (~88.4% saturação)

    const isActionable = eliteTrigger || globalTrigger;

    return success({
      tier: eliteTrigger ? 'HIGH' : 'GLOBAL',
      roundsSinceLast: roundsSinceLastElite,
      expectedFrequency: this.ELITE_EXPECTED,
      urgency: Math.max(urgency, globalUrgency),
      poissonConfidence,
      globalTieDelay,
      globalTieExpected: this.GLOBAL_TIE_EXPECTED,
      globalPoissonConfidence,
      payoutOdds: eliteTrigger ? 25 : 4,
      isActionable
    });
  }
}
