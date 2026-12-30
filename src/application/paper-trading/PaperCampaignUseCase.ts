import { Round, WinnerState } from '../../core/entities/Round';
import {
  ActiveBet,
  BetOutcome,
  DEFAULT_SESSION_CONFIG,
  SessionConfig,
  SessionMetrics,
  SessionSnapshot,
  SessionStatus,
  SettledBet,
  TableVariant,
  UndoPoint
} from '../../core/entities/Session';
import { AnalysisPayload } from '../BacBoOrchestrator';

function generateSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `sess_${crypto.randomUUID()}`;
  }
  return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function generateBetId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `bet_${crypto.randomUUID()}`;
  }
  return `bet_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function resolveMinStake(variant: TableVariant, customValue?: number): number {
  if (variant === 'BACBO_LIVE') return 2.5;
  if (variant === 'BACBO_ORIGINAL') return 5.0;
  const parsed = Number(customValue);
  return Number.isFinite(parsed) && parsed >= 0.5
    ? Math.round(parsed * 100) / 100
    : DEFAULT_SESSION_CONFIG.minStake;
}

function sanitizeConfig(input?: number | Partial<SessionConfig>): SessionConfig {
  if (typeof input === 'number') {
    return {
      ...DEFAULT_SESSION_CONFIG,
      initialBankroll: Math.max(10, input)
    };
  }
  const merged = { ...DEFAULT_SESSION_CONFIG, ...(input ?? {}) };
  const variant: TableVariant =
    merged.tableVariant === 'BACBO_LIVE' ||
    merged.tableVariant === 'BACBO_ORIGINAL' ||
    merged.tableVariant === 'CUSTOM'
      ? merged.tableVariant
      : 'BACBO_LIVE';
  const minStake = resolveMinStake(variant, merged.minStake);

  return {
    initialBankroll: Math.max(10, Number(merged.initialBankroll) || DEFAULT_SESSION_CONFIG.initialBankroll),
    tableVariant: variant,
    minStake,
    stakeMode: merged.stakeMode,
    baseStakePct: Math.min(50, Math.max(0.25, Number(merged.baseStakePct) || DEFAULT_SESSION_CONFIG.baseStakePct)),
    fixedAmount: Math.max(minStake, Number(merged.fixedAmount) || DEFAULT_SESSION_CONFIG.fixedAmount),
    kellyFraction: Math.min(1, Math.max(0.05, Number(merged.kellyFraction) || DEFAULT_SESSION_CONFIG.kellyFraction)),
    stopLossPct: Math.min(100, Math.max(1, Number(merged.stopLossPct) || DEFAULT_SESSION_CONFIG.stopLossPct)),
    takeProfitPct: Math.min(1000, Math.max(1, Number(merged.takeProfitPct) || DEFAULT_SESSION_CONFIG.takeProfitPct))
  };
}

export class PaperCampaignUseCase {
  private sessionId!: string;
  private status!: SessionStatus;
  private startedAt!: number;
  private closedAt!: number | null;
  private config!: SessionConfig;
  private initialBalance!: number;
  private balance!: number;
  private peakBalance!: number;
  private maxDrawdownAbs!: number;
  private maxDrawdownPct!: number;
  private consecutiveSignalLosses!: number;
  private roundsSinceLastSignalLoss!: number;
  private activeBet!: ActiveBet | null;
  private tieCoverBet!: ActiveBet | null;
  private ledger!: SettledBet[];
  private undoPoints: UndoPoint[] = [];

  constructor(initialConfig?: number | Partial<SessionConfig>) {
    this.startNewSession(initialConfig);
  }

  public startNewSession(initialConfig?: number | Partial<SessionConfig>): void {
    const resolved = sanitizeConfig(initialConfig ?? this.config);
    this.sessionId = generateSessionId();
    this.status = 'ACTIVE';
    this.startedAt = Date.now();
    this.closedAt = null;
    this.config = resolved;
    this.initialBalance = resolved.initialBankroll;
    this.balance = resolved.initialBankroll;
    this.peakBalance = resolved.initialBankroll;
    this.maxDrawdownAbs = 0;
    this.maxDrawdownPct = 0;
    this.consecutiveSignalLosses = 0;
    this.roundsSinceLastSignalLoss = 99;
    this.activeBet = null;
    this.tieCoverBet = null;
    this.ledger = [];
    this.undoPoints = [];
  }

  public restoreFromSnapshot(snapshot: SessionSnapshot): void {
    this.sessionId = snapshot.sessionId;
    this.status = snapshot.status;
    this.startedAt = snapshot.startedAt;
    this.closedAt = snapshot.closedAt;
    this.config = sanitizeConfig(snapshot.config);
    this.initialBalance = snapshot.initialBalance;
    this.balance = snapshot.balance;
    this.peakBalance = snapshot.peakBalance;
    this.maxDrawdownAbs = snapshot.maxDrawdownAbs;
    this.maxDrawdownPct = snapshot.maxDrawdownPct;
    this.consecutiveSignalLosses = snapshot.consecutiveSignalLosses ?? 0;
    this.roundsSinceLastSignalLoss = snapshot.roundsSinceLastSignalLoss ?? 99;
    this.activeBet = snapshot.activeBet ? { ...snapshot.activeBet } : null;
    this.tieCoverBet = snapshot.tieCoverBet ? { ...snapshot.tieCoverBet } : null;
    this.ledger = snapshot.ledger.map(item => ({ ...item }));
    this.undoPoints = (snapshot.undoPoints ?? []).map(p => ({ ...p }));
  }

  public toSnapshot(): SessionSnapshot {
    return {
      sessionId: this.sessionId,
      status: this.status,
      startedAt: this.startedAt,
      closedAt: this.closedAt,
      config: { ...this.config },
      initialBalance: this.initialBalance,
      balance: this.balance,
      peakBalance: this.peakBalance,
      maxDrawdownAbs: this.maxDrawdownAbs,
      maxDrawdownPct: this.maxDrawdownPct,
      consecutiveSignalLosses: this.consecutiveSignalLosses,
      roundsSinceLastSignalLoss: this.roundsSinceLastSignalLoss,
      activeBet: this.activeBet ? { ...this.activeBet } : null,
      tieCoverBet: this.tieCoverBet ? { ...this.tieCoverBet } : null,
      ledger: this.ledger.map(item => ({ ...item })),
      undoPoints: this.undoPoints.map(p => ({ ...p }))
    };
  }

  public calculateRecommendedStake(_analysis: AnalysisPayload | null): number {
    const minStake = this.config.minStake;
    if (this.balance < minStake - 1e-6) return 0;

    let rawStake = 0;
    const mode = this.config.stakeMode;

    if (mode === 'FIXED_AMOUNT') {
      rawStake = this.config.fixedAmount;
    } else if (mode === 'FIXED_PCT') {
      rawStake = (this.balance * this.config.baseStakePct) / 100;
    } else {
      // Kelly: sem vantagem comprovada (EV P/B = -1,13%), a fração ótima é zero.
      // O score dos padrões não é probabilidade: usa apenas o mínimo da mesa.
      rawStake = minStake;
    }

    const rounded = Math.round(rawStake * 100) / 100;
    const withFloor = Math.max(minStake, rounded);
    return Math.min(this.balance, withFloor);
  }

  /**
   * Calcula a divisão ideal para entrada combo (Direcional 2x mínimo + Tie 1x mínimo).
   */
  public calculateComboStake(analysis: AnalysisPayload | null): { primary: number; tie: number; total: number } {
    const minStake = this.config.minStake;
    if (this.balance < minStake * 2 - 1e-6) {
      return { primary: 0, tie: 0, total: 0 };
    }
    const baseSingle = this.calculateRecommendedStake(analysis);
    const tie = minStake;
    const maxPrimary = Math.round((this.balance - tie) * 100) / 100;
    const desiredPrimary = this.balance >= minStake * 3 ? Math.max(minStake * 2, baseSingle) : minStake;
    const primary = Math.min(maxPrimary, desiredPrimary);
    return {
      primary,
      tie,
      total: Math.round((primary + tie) * 100) / 100
    };
  }

  public placeBet(
    target: WinnerState,
    amount: number,
    payoutOdds?: number,
    signalSource: string = 'MANUAL'
  ): boolean {
    if (this.status !== 'ACTIVE') return false;
    const cleanAmount = Math.round(amount * 100) / 100;
    if (cleanAmount < this.config.minStake - 1e-6) return false;
    if (cleanAmount > this.balance + 1e-6) return false;
    if (this.hasActiveBet()) return false;

    const finalAmount = Math.min(this.balance, cleanAmount);
    const resolvedOdds =
      target === 'TIE'
        ? (payoutOdds ?? 4)
        : (payoutOdds ?? 1.0);

    this.balance = Math.round((this.balance - finalAmount) * 100) / 100;
    this.activeBet = {
      target,
      amount: finalAmount,
      payoutOdds: resolvedOdds,
      signalSource
    };
    return true;
  }

  /**
   * Posiciona entrada simultânea: Lado Direcional (PLAYER ou BANKER) + Cobertura TIE.
   */
  public placeComboBet(
    primaryTarget: 'PLAYER' | 'BANKER',
    primaryAmount: number,
    tieAmount: number,
    signalSource: string = 'COMBO'
  ): boolean {
    if (this.status !== 'ACTIVE') return false;
    if (this.hasActiveBet()) return false;

    const cleanPrimary = Math.round(primaryAmount * 100) / 100;
    const cleanTie = Math.round(tieAmount * 100) / 100;
    const total = Math.round((cleanPrimary + cleanTie) * 100) / 100;

    if (cleanPrimary < this.config.minStake - 1e-6 || cleanTie < this.config.minStake - 1e-6) {
      return false;
    }
    if (total > this.balance + 1e-6) return false;

    this.balance = Math.round((this.balance - total) * 100) / 100;
    this.activeBet = {
      target: primaryTarget,
      amount: cleanPrimary,
      payoutOdds: 1.0,
      signalSource
    };
    this.tieCoverBet = {
      target: 'TIE',
      amount: cleanTie,
      payoutOdds: 4,
      signalSource: `${signalSource}_TIE`
    };
    return true;
  }

  public cancelActiveBet(): boolean {
    if (!this.hasActiveBet() || this.status !== 'ACTIVE') return false;
    const refund = (this.activeBet?.amount ?? 0) + (this.tieCoverBet?.amount ?? 0);
    this.balance = Math.round((this.balance + refund) * 100) / 100;
    this.activeBet = null;
    this.tieCoverBet = null;
    return true;
  }

  private settleSingleLeg(bet: ActiveBet, round: Round): SettledBet {
    const winner = round.getWinner();
    let outcome: BetOutcome;
    let effectiveOdds = bet.payoutOdds;
    let returned = 0;

    if (bet.target === winner) {
      outcome = 'WON';
      effectiveOdds =
        winner === 'TIE'
          ? (round.isQuick() ? 4 : Round.getTiePayoutForSum(round.getPlayerSum().getValue()))
          : bet.payoutOdds;
      returned = bet.amount * (effectiveOdds + 1);
    } else if (winner === 'TIE' && (bet.target === 'PLAYER' || bet.target === 'BANKER')) {
      outcome = 'PUSH_90';
      effectiveOdds = 0;
      returned = bet.amount * 0.9;
    } else {
      outcome = 'LOST';
      effectiveOdds = 0;
      returned = 0;
    }

    this.balance = Math.round((this.balance + returned) * 100) / 100;
    const pnl = Math.round((returned - bet.amount) * 100) / 100;

    const settled: SettledBet = {
      id: generateBetId(),
      roundId: round.getId(),
      target: bet.target,
      outcome,
      stake: bet.amount,
      payoutOdds: effectiveOdds,
      pnl,
      balanceAfter: this.balance,
      signalSource: bet.signalSource,
      timestamp: round.getTimestamp()
    };

    this.ledger.push(settled);
    return settled;
  }

  /** Reverte o efeito da última rodada: saldo, extrato, aposta pendente e pausa. */
  public undoRound(roundId: string): boolean {
    const point = this.undoPoints[this.undoPoints.length - 1];
    if (!point || point.roundId !== roundId) return false;
    this.undoPoints.pop();
    const { roundId: _id, ledgerLength, ...state } = point;
    Object.assign(this, state);
    this.ledger = this.ledger.slice(0, ledgerLength);
    return true;
  }

  public reconcileRound(round: Round): SettledBet | null {
    this.undoPoints.push({
      roundId: round.getId(),
      status: this.status,
      closedAt: this.closedAt,
      balance: this.balance,
      peakBalance: this.peakBalance,
      maxDrawdownAbs: this.maxDrawdownAbs,
      maxDrawdownPct: this.maxDrawdownPct,
      consecutiveSignalLosses: this.consecutiveSignalLosses,
      roundsSinceLastSignalLoss: this.roundsSinceLastSignalLoss,
      activeBet: this.activeBet,
      tieCoverBet: this.tieCoverBet,
      ledgerLength: this.ledger.length
    });
    this.undoPoints = this.undoPoints.slice(-20);

    if (!this.activeBet && !this.tieCoverBet) {
      if (this.consecutiveSignalLosses > 0) {
        this.roundsSinceLastSignalLoss++;
      }
      return null;
    }

    const legs: ActiveBet[] = [];
    if (this.activeBet) legs.push(this.activeBet);
    if (this.tieCoverBet) legs.push(this.tieCoverBet);

    const settledLegs = legs.map(leg => this.settleSingleLeg(leg, round));

    const isSignalBet = legs.some(leg => leg.signalSource !== 'MANUAL');
    const anyWon = settledLegs.some(s => s.outcome === 'WON');
    const allLost = settledLegs.every(s => s.outcome === 'LOST');

    if (isSignalBet) {
      if (allLost) {
        this.consecutiveSignalLosses++;
        this.roundsSinceLastSignalLoss = 0;
      } else if (anyWon) {
        this.consecutiveSignalLosses = 0;
        this.roundsSinceLastSignalLoss = 99;
      }
    } else if (this.consecutiveSignalLosses > 0) {
      this.roundsSinceLastSignalLoss++;
    }

    if (this.balance > this.peakBalance) {
      this.peakBalance = this.balance;
    }
    const currentDdAbs = Math.max(0, Math.round((this.peakBalance - this.balance) * 100) / 100);
    const currentDdPct = this.peakBalance > 0 ? (currentDdAbs / this.peakBalance) * 100 : 0;
    if (currentDdAbs > this.maxDrawdownAbs) {
      this.maxDrawdownAbs = currentDdAbs;
    }
    if (currentDdPct > this.maxDrawdownPct) {
      this.maxDrawdownPct = currentDdPct;
    }

    this.activeBet = null;
    this.tieCoverBet = null;
    this.evaluateCircuitBreakers();
    return settledLegs[settledLegs.length - 1];
  }

  private evaluateCircuitBreakers(): void {
    const metrics = this.getMetrics();
    if (this.balance <= metrics.stopLossFloor + 1e-6) {
      this.status = 'STOP_LOSS_HIT';
      this.closedAt = Date.now();
    } else if (this.balance >= metrics.takeProfitTarget - 1e-6) {
      this.status = 'TAKE_PROFIT_HIT';
      this.closedAt = Date.now();
    }
  }

  public closeSession(): void {
    this.undoPoints = [];
    if (this.hasActiveBet()) {
      const refund = (this.activeBet?.amount ?? 0) + (this.tieCoverBet?.amount ?? 0);
      this.balance = Math.round((this.balance + refund) * 100) / 100;
      this.activeBet = null;
      this.tieCoverBet = null;
    }
    if (this.status === 'ACTIVE') {
      this.status = 'CLOSED';
      this.closedAt = Date.now();
    }
  }

  public getMetrics(): SessionMetrics {
    let wins = 0;
    let losses = 0;
    let pushes = 0;
    let grossProfit = 0;
    let grossLoss = 0;

    // W/L conta só a aposta principal: a cobertura Tie entra no lucro, não no acerto.
    const comPrincipal = new Set(this.ledger.filter(b => b.target !== 'TIE').map(b => b.roundId));
    for (const bet of this.ledger) {
      if (bet.outcome === 'WON') grossProfit += bet.pnl;
      else grossLoss += Math.abs(bet.pnl);

      if (bet.target === 'TIE' && comPrincipal.has(bet.roundId)) continue;
      if (bet.outcome === 'WON') wins++;
      else if (bet.outcome === 'PUSH_90') pushes++;
      else losses++;
    }

    const decided = wins + losses;
    const winRate = decided > 0 ? (wins / decided) * 100 : 0;
    const netPnl = Math.round((this.balance - this.initialBalance) * 100) / 100;
    const roiPct = this.initialBalance > 0 ? (netPnl / this.initialBalance) * 100 : 0;
    const profitFactor =
      grossLoss > 0
        ? grossProfit / grossLoss
        : (grossProfit > 0 ? Infinity : 0);

    const stopLossFloor = Math.round(this.initialBalance * (1 - this.config.stopLossPct / 100) * 100) / 100;
    const takeProfitTarget = Math.round(this.initialBalance * (1 + this.config.takeProfitPct / 100) * 100) / 100;

    return {
      totalBets: this.ledger.length,
      wins,
      losses,
      pushes,
      winRate,
      netPnl,
      roiPct,
      grossProfit: Math.round(grossProfit * 100) / 100,
      grossLoss: Math.round(grossLoss * 100) / 100,
      profitFactor,
      maxDrawdownPct: this.maxDrawdownPct,
      stopLossFloor,
      takeProfitTarget
    };
  }

  public getSessionId(): string { return this.sessionId; }
  public getStatus(): SessionStatus { return this.status; }
  public getConfig(): Readonly<SessionConfig> { return this.config; }
  public getBalance(): number { return this.balance; }
  public getActiveBet(): Readonly<ActiveBet> | null { return this.activeBet; }
  public getTieCoverBet(): Readonly<ActiveBet> | null { return this.tieCoverBet; }
  public hasActiveBet(): boolean { return this.activeBet !== null || this.tieCoverBet !== null; }
  public getLedger(): readonly SettledBet[] { return this.ledger; }
  public getCooldownStats(): { consecutiveSignalLosses: number; roundsSinceLastSignalLoss: number } {
    return {
      consecutiveSignalLosses: this.consecutiveSignalLosses,
      roundsSinceLastSignalLoss: this.roundsSinceLastSignalLoss
    };
  }
  public reset(initialBalance: number): void {
    this.startNewSession({ ...this.config, initialBankroll: initialBalance });
  }
}
