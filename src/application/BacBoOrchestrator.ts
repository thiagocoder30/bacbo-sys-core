import { Round } from '../core/entities/Round';
import { gameStore } from '../presentation/stores/gameStore';
import { ThermalMomentumEngine, MomentumSignal } from './engines/ThermalMomentumEngine';
import { TrendStreakEngine, StreakSignal } from './engines/TrendStreakEngine';
import { LongTailTieEngine, TieOpportunitySignal } from './engines/LongTailTieEngine';
import { PaperCampaignUseCase } from './paper-trading/PaperCampaignUseCase';

export interface AnalysisPayload {
  momentum: MomentumSignal | null;
  streak: StreakSignal | null;
  tie: TieOpportunitySignal | null;
}

export class BacBoOrchestrator {
  private paperCampaign: PaperCampaignUseCase;
  private isWarmedUp: boolean = false;

  constructor(initialPaperBalance: number) {
    this.paperCampaign = new PaperCampaignUseCase(initialPaperBalance);
  }

  public syncHistory(rounds: Round[]): void {
    for (const round of rounds) {
      gameStore.addRound(round);
    }
    this.isWarmedUp = true;
  }

  public processNewRound(round: Round): AnalysisPayload {
    if (!this.isWarmedUp && gameStore.getSnapshotSize() === 0) {
      console.warn("[Aviso] Iniciando operações sem Sync/Warmup da mesa.");
    }

    this.paperCampaign.reconcileRound(round.getWinner());
    gameStore.addRound(round);

    let currentRounds: Round[] = [];
    const unsubscribe = gameStore.subscribe(state => {
      currentRounds = state.rounds;
    });
    unsubscribe();

    // Motores isolados temporalmente
    // Momentum usa apenas as últimas X rodadas (Memória Curta)
    const momentumResult = ThermalMomentumEngine.analyze(currentRounds);
    
    // Streaks foca nas repetições recentes
    const streakResult = TrendStreakEngine.analyze(currentRounds);
    
    // Cauda Longa varre o RingBuffer inteiro (Até 1000 rodadas - Memória Longa)
    const tieResult = LongTailTieEngine.analyze(currentRounds);

    const payload: AnalysisPayload = {
      momentum: momentumResult.isSuccess() ? momentumResult.value : null,
      streak: streakResult.isSuccess() ? streakResult.value : null,
      tie: tieResult.isSuccess() ? tieResult.value : null
    };

    this.evaluateAndTrade(payload);
    return payload;
  }

  private evaluateAndTrade(payload: AnalysisPayload): void {
    if (payload.tie && payload.tie.urgency >= 1.5) {
      this.paperCampaign.placeBet('TIE', 5); 
      return; 
    }

    if (payload.momentum && payload.momentum.delta > 2.0) {
      if (payload.streak && payload.streak.dominant === payload.momentum.dominant && payload.streak.exhaustionRisk > 0.8) {
        return; 
      }
      this.paperCampaign.placeBet(payload.momentum.dominant, 10);
    }
  }

  public getPaperBalance(): number {
    return this.paperCampaign.getBalance();
  }
}
