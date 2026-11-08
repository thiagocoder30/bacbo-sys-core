import { Round } from '../../core/entities/Round';
import { Result, success, failure } from '../utils/Result';

export type TieTier = 'ELITE' | 'GLOBAL' | 'NONE';

export interface TieOpportunitySignal {
  tier: TieTier;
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
  private static readonly ELITE_PROB = 10 / 1296;
  private static readonly ELITE_EXPECTED = 130;

  private static readonly GLOBAL_TIE_PROB = 146 / 1296;
  private static readonly GLOBAL_TIE_EXPECTED = 9;

  private static readonly ELITE_PAYOUT = 25;
  private static readonly GLOBAL_PAYOUT = 4;

  public static analyze(rounds: readonly Round[]): Result<TieOpportunitySignal, Error> {
    if (rounds.length === 0) return failure(new Error('Sem dados suficientes'));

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

    const eliteUrgency = roundsSinceLastElite / this.ELITE_EXPECTED;
    const globalUrgency = globalTieDelay / this.GLOBAL_TIE_EXPECTED;

    const poissonConfidence = 1 - Math.pow(1 - this.ELITE_PROB, roundsSinceLastElite);
    const globalPoissonConfidence = 1 - Math.pow(1 - this.GLOBAL_TIE_PROB, globalTieDelay);

    const eliteTrigger = eliteUrgency >= 1.35;
    const globalTrigger = globalTieDelay >= 18;
    const isActionable = eliteTrigger || globalTrigger;

    const tier: TieTier = eliteTrigger ? 'ELITE' : (globalTrigger ? 'GLOBAL' : 'NONE');
    const expectedFrequency = eliteTrigger ? this.ELITE_EXPECTED : this.GLOBAL_TIE_EXPECTED;
    const payoutOdds = eliteTrigger ? this.ELITE_PAYOUT : this.GLOBAL_PAYOUT;

    return success({
      tier,
      roundsSinceLast: roundsSinceLastElite,
      expectedFrequency,
      urgency: Math.max(eliteUrgency, globalUrgency),
      poissonConfidence,
      globalTieDelay,
      globalTieExpected: this.GLOBAL_TIE_EXPECTED,
      globalPoissonConfidence,
      payoutOdds,
      isActionable
    });
  }
}
