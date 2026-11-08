import { Round } from '../core/entities/Round';
import { ThermalMomentumEngine, MomentumSignal } from './engines/ThermalMomentumEngine';
import { TrendStreakEngine, StreakSignal } from './engines/TrendStreakEngine';
import { LongTailTieEngine, TieOpportunitySignal } from './engines/LongTailTieEngine';

export type TacticalStatus =
  | 'ENTER_PLAYER'
  | 'ENTER_BANKER'
  | 'ENTER_TIE'
  | 'BLOCKED_STREAK'
  | 'BLOCKED_CHOP'
  | 'BLOCKED_FLOW'
  | 'WAIT_NEUTRAL';

export interface TacticalVerdict {
  status: TacticalStatus;
  headline: string;
  subtext: string;
}

export interface AnalysisPayload {
  momentum: MomentumSignal | null;
  streak: StreakSignal | null;
  tie: TieOpportunitySignal | null;
  verdict: TacticalVerdict;
  sampleSize: number;
}

export class BacBoOrchestrator {
  public analyze(rounds: readonly Round[]): AnalysisPayload {
    const momentumRes = ThermalMomentumEngine.analyze(rounds);
    const streakRes = TrendStreakEngine.analyze(rounds);
    const tieRes = LongTailTieEngine.analyze(rounds);

    const momentum = momentumRes.isSuccess() ? momentumRes.value : null;
    const streak = streakRes.isSuccess() ? streakRes.value : null;
    const tie = tieRes.isSuccess() ? tieRes.value : null;

    const verdict = this.computeVerdict(rounds.length, momentum, streak, tie);

    return {
      momentum,
      streak,
      tie,
      verdict,
      sampleSize: rounds.length
    };
  }

  private computeVerdict(
    sampleSize: number,
    momentum: MomentumSignal | null,
    streak: StreakSignal | null,
    tie: TieOpportunitySignal | null
  ): TacticalVerdict {
    if (sampleSize < 6) {
      return {
        status: 'WAIT_NEUTRAL',
        headline: `CALIBRANDO AMOSTRA (${sampleSize}/6)`,
        subtext: 'Insira mais rodadas para estabilizar o erro padrão.'
      };
    }

    // Prioridade 1: Anomalia Extrema de Empate (Poisson)
    if (tie && tie.isActionable) {
      const reason = tie.globalTieDelay >= 18
        ? `Seca global de ${tie.globalTieDelay} rds (${(tie.globalPoissonConfidence * 100).toFixed(1)}% saturação)`
        : `Atraso Elite 25:1/88:1 de ${tie.roundsSinceLast} rds`;
      return {
        status: 'ENTER_TIE',
        headline: `🎯 GATILHO SNIPER: EMPATE (${tie.payoutOdds}:1+)`,
        subtext: reason
      };
    }

    // Prioridade 2: Anomalia Térmica (Δ >= 2.0 e Z >= 1.85σ)
    if (momentum && momentum.delta >= 2.0 && momentum.zScore >= 1.85 && momentum.dominant !== 'NEUTRAL') {
      if (streak && streak.isChoppy) {
        return {
          status: 'BLOCKED_CHOP',
          headline: `⛔ BLOQUEIO: MESA EM PING-PONG (${(streak.chopRate * 100).toFixed(0)}%)`,
          subtext: `Força em ${momentum.dominant}, mas a mesa está alternando cores.`
        };
      }

      if (streak && streak.dominant === momentum.dominant && streak.exhaustionRisk > 0.8) {
        return {
          status: 'BLOCKED_STREAK',
          headline: `⛔ BLOQUEIO: EXAUSTÃO EM ${streak.dominant} (${streak.consecutiveCount}x)`,
          subtext: `Risco estatístico de quebra em ${(streak.exhaustionRisk * 100).toFixed(0)}%.`
        };
      }

      if (!momentum.flowConfirmed) {
        return {
          status: 'BLOCKED_FLOW',
          headline: `⏸️ AGUARDANDO CONFIRMAÇÃO DE FLUXO`,
          subtext: `${momentum.dominant} domina (Δ ${momentum.delta.toFixed(2)}), mas última rodada foi contrária.`
        };
      }

      return {
        status: momentum.dominant === 'PLAYER' ? 'ENTER_PLAYER' : 'ENTER_BANKER',
        headline: `⚡ SNIPER: ENTRAR ${momentum.dominant}`,
        subtext: `Assimetria confirmada: Δ ${momentum.delta.toFixed(2)} | Z-Score ${momentum.zScore.toFixed(2)}σ`
      };
    }

    return {
      status: 'WAIT_NEUTRAL',
      headline: 'MESA EM EQUILÍBRIO ESTOCÁSTICO',
      subtext: 'Nenhuma vantagem matemática limpa neste giro. Preserve a banca.'
    };
  }
}
