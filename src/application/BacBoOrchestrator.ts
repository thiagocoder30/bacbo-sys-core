import { Round } from '../core/entities/Round';
import { ThermalMomentumEngine, MomentumSignal } from './engines/ThermalMomentumEngine';
import { TrendStreakEngine, StreakSignal } from './engines/TrendStreakEngine';
import { LongTailTieEngine, TieOpportunitySignal } from './engines/LongTailTieEngine';

export type RiskProfile = 'CONSERVATIVE' | 'MODERATE' | 'AGGRESSIVE';
export type TieCoverMode = 'ALWAYS' | 'OFF';

export type TacticalStatus =
  | 'ENTER_PLAYER'
  | 'ENTER_BANKER'
  | 'ENTER_PLAYER_TIE'
  | 'ENTER_BANKER_TIE'
  | 'ENTER_TIE'
  | 'COOLDOWN'
  | 'BLOCKED_STREAK'
  | 'BLOCKED_CHOP'
  | 'BLOCKED_FLOW'
  | 'WAIT_NEUTRAL';

export interface TacticalVerdict {
  status: TacticalStatus;
  headline: string;
  subtext: string;
}

export interface OrchestratorContext {
  profile?: RiskProfile;
  tieCoverMode?: TieCoverMode;
  consecutiveSignalLosses?: number;
  roundsSinceLastSignalLoss?: number;
}

export interface AnalysisPayload {
  profile: RiskProfile;
  tieCoverMode: TieCoverMode;
  hasTieCover: boolean;
  confluenceScore: number;
  strategyTag: string;
  cooldownRemaining: number;
  momentum: MomentumSignal | null;
  streak: StreakSignal | null;
  tie: TieOpportunitySignal | null;
  verdict: TacticalVerdict;
  sampleSize: number;
}

const PROFILE_MIN_CONFLUENCE: Record<RiskProfile, number> = {
  CONSERVATIVE: 78,
  MODERATE: 68,
  AGGRESSIVE: 62
};

export class BacBoOrchestrator {
  public analyze(rounds: readonly Round[], context?: OrchestratorContext): AnalysisPayload {
    const profile: RiskProfile = context?.profile ?? 'MODERATE';
    const tieCoverMode: TieCoverMode = context?.tieCoverMode ?? 'OFF';
    const consecutiveLosses = context?.consecutiveSignalLosses ?? 0;
    const roundsSinceLoss = context?.roundsSinceLastSignalLoss ?? 99;

    const momentumRes = ThermalMomentumEngine.analyze(rounds);
    const streakRes = TrendStreakEngine.analyze(rounds);
    const tieRes = LongTailTieEngine.analyze(rounds);

    const momentum = momentumRes.isSuccess() ? momentumRes.value : null;
    const streak = streakRes.isSuccess() ? streakRes.value : null;
    const tie = tieRes.isSuccess() ? tieRes.value : null;

    const cooldownRemaining =
      consecutiveLosses >= 2 && roundsSinceLoss < 2
        ? 2 - roundsSinceLoss
        : 0;

    const baseEval = this.computeVerdict(
      rounds.length,
      profile,
      cooldownRemaining,
      momentum,
      streak
    );

    const upgraded = this.applyTieCoverage(baseEval, tieCoverMode);

    return {
      profile,
      tieCoverMode,
      hasTieCover: upgraded.hasTieCover,
      confluenceScore: upgraded.confluenceScore,
      strategyTag: upgraded.strategyTag,
      cooldownRemaining,
      momentum,
      streak,
      tie,
      verdict: upgraded.verdict,
      sampleSize: rounds.length
    };
  }

  private applyTieCoverage(
    evaluated: { verdict: TacticalVerdict; confluenceScore: number; strategyTag: string },
    tieCoverMode: TieCoverMode
  ): { verdict: TacticalVerdict; confluenceScore: number; strategyTag: string; hasTieCover: boolean } {
    const st = evaluated.verdict.status;
    if (st !== 'ENTER_PLAYER' && st !== 'ENTER_BANKER') {
      return { ...evaluated, hasTieCover: false };
    }

    if (tieCoverMode !== 'ALWAYS') {
      return { ...evaluated, hasTieCover: false };
    }

    const side = st === 'ENTER_PLAYER' ? 'PLAYER' : 'BANKER';
    return {
      confluenceScore: evaluated.confluenceScore,
      strategyTag: `${evaluated.strategyTag} + TIE`,
      hasTieCover: true,
      verdict: {
        status: st === 'ENTER_PLAYER' ? 'ENTER_PLAYER_TIE' : 'ENTER_BANKER_TIE',
        headline: `PADRÃO: ${side} + TIE (força ${evaluated.confluenceScore})`,
        subtext: `${evaluated.verdict.subtext} • Cobertura Tie ligada por você`
      }
    };
  }

  private clampScore(value: number): number {
    return Math.round(Math.min(100, Math.max(0, value)));
  }

  private computeTrendConfluence(momentum: MomentumSignal, streak: StreakSignal | null): number {
    const zPart = Math.min(45, Math.max(0, ((momentum.zScore - 1.45) / 1.05) * 45));
    const markovPart = streak
      ? Math.min(25, Math.max(0, ((streak.repeatRate - 0.30) / 0.45) * 25))
      : 12;
    const flowPart = momentum.flowConfirmed ? 15 : 0;
    const stabilityPart = streak && !streak.isChoppy && !streak.isExhausted ? 15 : 0;
    return this.clampScore(zPart + markovPart + flowPart + stabilityPart);
  }

  private computeChopConfluence(streak: StreakSignal, momentum: MomentumSignal | null): number {
    const chopPart = Math.min(45, Math.max(0, ((streak.chopRate - 0.70) / 0.30) * 45));
    const neutralityPart = momentum
      ? Math.min(35, Math.max(0, ((2.2 - momentum.zScore) / 2.2) * 35))
      : 25;
    const runPart = streak.consecutiveCount === 1 ? 20 : 5;
    return this.clampScore(chopPart + neutralityPart + runPart);
  }

  private computeDoubleBlockConfluence(streak: StreakSignal, momentum: MomentumSignal | null): number {
    const structurePart = 50;
    const flowPart = streak.consecutiveCount === 1 ? 25 : 0;
    const balancePart = momentum && momentum.zScore < 1.9 ? 25 : 10;
    return this.clampScore(structurePart + flowPart + balancePart);
  }

  private evaluateThermalTrend(
    minScore: number,
    momentum: MomentumSignal,
    streak: StreakSignal | null
  ): { verdict: TacticalVerdict; confluenceScore: number; strategyTag: string } | null {
    if (streak && streak.dominant === momentum.dominant && streak.isExhausted) {
      return {
        confluenceScore: 38,
        strategyTag: 'EXAUSTÃO',
        verdict: {
          status: 'BLOCKED_STREAK',
          headline: `⛔ BLOQUEIO: EXAUSTÃO EM ${streak.dominant} (${streak.consecutiveCount}x)`,
          subtext: `Cauda longa (${streak.consecutiveCount}x seguidas). Aguarde quebra antes de entrar.`
        }
      };
    }

    if (!momentum.flowConfirmed || (streak && streak.repeatRate < 0.5)) {
      return {
        confluenceScore: 48,
        strategyTag: 'AGUARDANDO FLUXO',
        verdict: {
          status: 'BLOCKED_FLOW',
          headline: `⏸️ AGUARDANDO CONFIRMAÇÃO DE FLUXO`,
          subtext: `${momentum.dominant} domina (EWMA ${momentum.ewmaDelta.toFixed(2)}), mas persistência não confirmada.`
        }
      };
    }

    const score = this.computeTrendConfluence(momentum, streak);
    if (score >= minScore) {
      return {
        confluenceScore: score,
        strategyTag: 'SURF TENDÊNCIA',
        verdict: {
          status: momentum.dominant === 'PLAYER' ? 'ENTER_PLAYER' : 'ENTER_BANKER',
          headline: `PADRÃO TENDÊNCIA: ${momentum.dominant} (força ${score})`,
          subtext: `EWMA ${momentum.ewmaDelta.toFixed(2)} | Z-Score ${momentum.zScore.toFixed(2)}σ`
        }
      };
    }

    return null;
  }

  private computeVerdict(
    sampleSize: number,
    profile: RiskProfile,
    cooldownRemaining: number,
    momentum: MomentumSignal | null,
    streak: StreakSignal | null
  ): { verdict: TacticalVerdict; confluenceScore: number; strategyTag: string } {
    if (sampleSize < 6) {
      return {
        confluenceScore: 0,
        strategyTag: 'CALIBRAÇÃO',
        verdict: {
          status: 'WAIT_NEUTRAL',
          headline: `CALIBRANDO AMOSTRA (${sampleSize}/6)`,
          subtext: 'Use 1-Toque ou importe o placar da mesa para estabilizar.'
        }
      };
    }

    if (cooldownRemaining > 0) {
      return {
        confluenceScore: 0,
        strategyTag: 'PAUSA',
        verdict: {
          status: 'COOLDOWN',
          headline: `🛡️ PAUSA DE DISCIPLINA (${cooldownRemaining} RD${cooldownRemaining > 1 ? 'S' : ''})`,
          subtext: '2 perdas seguidas em sinais. A pausa não muda a chance da próxima rodada.'
        }
      };
    }

    const minScore = PROFILE_MIN_CONFLUENCE[profile];
    const hasThermalSignal =
      momentum !== null &&
      momentum.ewmaDelta >= 1.8 &&
      momentum.zScore >= 1.85 &&
      momentum.dominant !== 'NEUTRAL';

    // 1. Regime PING-PONG (CHOP confirmado por teste binomial)
    if (streak && streak.isChoppy && streak.dominant !== 'NONE') {
      if (profile === 'CONSERVATIVE') {
        return {
          confluenceScore: 32,
          strategyTag: 'FILTRO CHOP',
          verdict: {
            status: 'BLOCKED_CHOP',
            headline: `⛔ BLOQUEIO: MESA EM PING-PONG (${(streak.chopRate * 100).toFixed(0)}%)`,
            subtext: 'Perfil Conservador opera apenas tendências confirmadas.'
          }
        };
      }

      const target: 'PLAYER' | 'BANKER' = streak.dominant === 'PLAYER' ? 'BANKER' : 'PLAYER';
      const score = this.computeChopConfluence(streak, momentum);
      if (score >= minScore) {
        return {
          confluenceScore: score,
          strategyTag: 'CONTRA-CHOP',
          verdict: {
            status: target === 'PLAYER' ? 'ENTER_PLAYER' : 'ENTER_BANKER',
            headline: `PADRÃO PING-PONG: ${target} (força ${score})`,
            subtext: `Alternância binomial (${(streak.chopRate * 100).toFixed(0)}%). Invertendo ${streak.dominant}.`
          }
        };
      }
    }

    // 2. Tendência Térmica tem prioridade sobre Bloco 2x2
    if (hasThermalSignal && momentum) {
      const trendEval = this.evaluateThermalTrend(minScore, momentum, streak);
      if (trendEval) return trendEval;
    }

    // 3. Regime BLOCO 2x2 (PP-BB-PP-B)
    if (streak && streak.isDoubleBlock && streak.doubleBlockTarget && profile !== 'CONSERVATIVE') {
      const score = this.computeDoubleBlockConfluence(streak, momentum);
      if (score >= minScore) {
        const target = streak.doubleBlockTarget;
        return {
          confluenceScore: score,
          strategyTag: 'BLOCO 2x2',
          verdict: {
            status: target === 'PLAYER' ? 'ENTER_PLAYER' : 'ENTER_BANKER',
            headline: `PADRÃO BLOCO 2x2: ${target} (força ${score})`,
            subtext: `Padrão pareado detectado. Buscando 2ª perna de ${target}.`
          }
        };
      }
    }

    const baselineScore = momentum
      ? this.clampScore(Math.min(55, (momentum.zScore / 2.2) * 55))
      : 15;

    return {
      confluenceScore: baselineScore,
      strategyTag: 'EQUILÍBRIO',
      verdict: {
        status: 'WAIT_NEUTRAL',
        headline: `MESA EM EQUILÍBRIO (${baselineScore}/100)`,
        subtext: `Abaixo do corte (${minScore}/100) do perfil ${profile}. Preserve a banca.`
      }
    };
  }
}
