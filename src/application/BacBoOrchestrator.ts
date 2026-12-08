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
  tieAdvisory: string | null;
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

    const tieAdvisory = this.buildTieAdvisory(rounds.length, tie);
    const verdict = this.computeVerdict(rounds.length, momentum, streak, tie);

    return {
      momentum,
      streak,
      tie,
      tieAdvisory,
      verdict,
      sampleSize: rounds.length
    };
  }

  private buildTieAdvisory(sampleSize: number, tie: TieOpportunitySignal | null): string | null {
    if (sampleSize < 6 || !tie || !tie.isActionable) return null;
    return tie.globalTieDelay >= 18
      ? `Seca global de empate: ${tie.globalTieDelay} rds (${(tie.globalPoissonConfidence * 100).toFixed(0)}%) — radar secundário.`
      : `Atraso Elite 25:1/88:1: ${tie.roundsSinceLast} rds — radar secundário.`;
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

    // Prioridade 1: Anomalia Térmica Direcional (EWMA >= 1.8 e Z >= 1.85σ) — nunca vetada por TIE
    if (momentum && momentum.ewmaDelta >= 1.8 && momentum.zScore >= 1.85 && momentum.dominant !== 'NEUTRAL') {
      if (streak && streak.isChoppy) {
        return {
          status: 'BLOCKED_CHOP',
          headline: `⛔ BLOQUEIO: MESA EM PING-PONG (${(streak.chopRate * 100).toFixed(0)}%)`,
          subtext: `Força em ${momentum.dominant}, mas a mesa está alternando cores.`
        };
      }

      if (streak && streak.dominant === momentum.dominant && streak.isExhausted) {
        return {
          status: 'BLOCKED_STREAK',
          headline: `⛔ BLOQUEIO: EXAUSTÃO EM ${streak.dominant} (${streak.consecutiveCount}x)`,
          subtext: `Cauda longa (${streak.consecutiveCount}x seguidas). Aguarde quebra antes de entrar.`
        };
      }

      if (!momentum.flowConfirmed) {
        return {
          status: 'BLOCKED_FLOW',
          headline: `⏸️ AGUARDANDO CONFIRMAÇÃO DE FLUXO`,
          subtext: `${momentum.dominant} domina (EWMA ${momentum.ewmaDelta.toFixed(2)}), mas última rodada foi contrária.`
        };
      }

      return {
        status: momentum.dominant === 'PLAYER' ? 'ENTER_PLAYER' : 'ENTER_BANKER',
        headline: `⚡ SNIPER: ENTRAR ${momentum.dominant}`,
        subtext: `Assimetria confirmada: EWMA ${momentum.ewmaDelta.toFixed(2)} | Z-Score ${momentum.zScore.toFixed(2)}σ`
      };
    }

    // Prioridade 2 (Secundária / Opcional): Pressão de Empate apenas quando não há entrada direcional
    if (tie && tie.isActionable) {
      const reason = tie.globalTieDelay >= 18
        ? `Seca global de ${tie.globalTieDelay} rds (${(tie.globalPoissonConfidence * 100).toFixed(1)}%) — aposta opcional (EV -4.48%)`
        : `Atraso Elite 25:1/88:1 de ${tie.roundsSinceLast} rds — aposta opcional (EV -4.48%)`;
      return {
        status: 'ENTER_TIE',
        headline: `🎯 RADAR SECUNDÁRIO: EMPATE (4:1–88:1)`,
        subtext: reason
      };
    }

    return {
      status: 'WAIT_NEUTRAL',
      headline: 'MESA EM EQUILÍBRIO ESTOCÁSTICO',
      subtext: 'Nenhuma vantagem matemática limpa neste giro. Preserve a banca.'
    };
  }
}
