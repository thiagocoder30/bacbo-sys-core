import { WinnerState } from './Round';

export type StakeMode = 'FIXED_PCT' | 'FRACTIONAL_KELLY' | 'FIXED_AMOUNT';
export type TableVariant = 'BACBO_LIVE' | 'BACBO_ORIGINAL' | 'CUSTOM';
export type SessionStatus = 'ACTIVE' | 'STOP_LOSS_HIT' | 'TAKE_PROFIT_HIT' | 'CLOSED';
export type BetOutcome = 'WON' | 'LOST' | 'PUSH_90';

export interface SessionConfig {
  initialBankroll: number;
  tableVariant: TableVariant;
  minStake: number;
  stakeMode: StakeMode;
  baseStakePct: number;
  fixedAmount: number;
  kellyFraction: number;
  stopLossPct: number;
  takeProfitPct: number;
}

export interface ActiveBet {
  target: WinnerState;
  amount: number;
  payoutOdds: number;
  signalSource: string;
}

export interface SettledBet {
  id: string;
  roundId: string;
  target: WinnerState;
  outcome: BetOutcome;
  stake: number;
  payoutOdds: number;
  pnl: number;
  balanceAfter: number;
  signalSource: string;
  timestamp: number;
}

/** Estado anterior a uma rodada, usado pelo ↩. */
export interface UndoPoint {
  roundId: string;
  status: SessionStatus;
  closedAt: number | null;
  balance: number;
  peakBalance: number;
  maxDrawdownAbs: number;
  maxDrawdownPct: number;
  consecutiveSignalLosses: number;
  roundsSinceLastSignalLoss: number;
  activeBet: ActiveBet | null;
  tieCoverBet: ActiveBet | null;
  ledgerLength: number;
}

export interface SessionSnapshot {
  undoPoints?: UndoPoint[];
  sessionId: string;
  status: SessionStatus;
  startedAt: number;
  closedAt: number | null;
  config: SessionConfig;
  initialBalance: number;
  balance: number;
  peakBalance: number;
  maxDrawdownAbs: number;
  maxDrawdownPct: number;
  consecutiveSignalLosses: number;
  roundsSinceLastSignalLoss: number;
  activeBet: ActiveBet | null;
  tieCoverBet?: ActiveBet | null;
  ledger: SettledBet[];
}

export interface SessionMetrics {
  totalBets: number;
  wins: number;
  losses: number;
  pushes: number;
  winRate: number;
  netPnl: number;
  roiPct: number;
  grossProfit: number;
  grossLoss: number;
  profitFactor: number;
  maxDrawdownPct: number;
  stopLossFloor: number;
  takeProfitTarget: number;
}

export const DEFAULT_SESSION_CONFIG: SessionConfig = {
  initialBankroll: 1000,
  tableVariant: 'BACBO_LIVE',
  minStake: 2.5,
  stakeMode: 'FIXED_PCT',
  baseStakePct: 2,
  fixedAmount: 20,
  kellyFraction: 0.25,
  stopLossPct: 15,
  takeProfitPct: 25
};
