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

  constructor(initialPaperBalance: number) {
    this.paperCampaign = new PaperCampaignUseCase(initialPaperBalance);
  }

  /**
   * Ponto de entrada central.
   * Chamado pela UI quando o usuário insere uma nova rodada.
   */
  public processNewRound(round: Round): AnalysisPayload {
    // 1. Reconcilia o caixa virtual (checa se a rodada atual ganhou apostas passadas)
    this.paperCampaign.reconcileRound(round.getWinner());

    // 2. Atualiza o estado da memória O(1) e reatividade do Svelte
    gameStore.addRound(round);

    // 3. Extrai a janela de histórico para análise
    let currentRounds: Round[] = [];
    const unsubscribe = gameStore.subscribe(state => {
      currentRounds = state.rounds;
    });
    unsubscribe();

    // 4. Aciona as Engines Estocásticas (Fail Fast / Result Pattern)
    const momentumResult = ThermalMomentumEngine.analyze(currentRounds);
    const streakResult = TrendStreakEngine.analyze(currentRounds);
    const tieResult = LongTailTieEngine.analyze(currentRounds);

    const payload: AnalysisPayload = {
      momentum: momentumResult.isSuccess() ? momentumResult.value : null,
      streak: streakResult.isSuccess() ? streakResult.value : null,
      tie: tieResult.isSuccess() ? tieResult.value : null
    };

    // 5. Motor de Decisão Defensiva (Cruza os sinais antes de apostar)
    this.evaluateAndTrade(payload);

    return payload;
  }

  private evaluateAndTrade(payload: AnalysisPayload): void {
    // Regra 1: Cauda Longa (Atraso de Empate 2 ou 12)
    if (payload.tie && payload.tie.urgency >= 1.0) {
      this.paperCampaign.placeBet('TIE', 5); 
      return; 
    }

    // Regra 2: Momentum Térmico vs Risco de Exaustão
    if (payload.momentum && payload.momentum.delta > 2.0) {
      if (payload.streak && payload.streak.dominant === payload.momentum.dominant && payload.streak.exhaustionRisk > 0.8) {
        // Trade Bloqueado: Há força, mas a tendência está esticada demais.
        return; 
      }
      this.paperCampaign.placeBet(payload.momentum.dominant, 10);
    }
  }

  public getPaperBalance(): number {
    return this.paperCampaign.getBalance();
  }
}
