import { Round, WinnerState } from '../../core/entities/Round';

export interface ActiveBet {
  target: WinnerState;
  amount: number;
  payoutOdds: number;
}

export class PaperCampaignUseCase {
  private balance: number;
  private activeBet: ActiveBet | null = null;

  constructor(initialBalance: number) {
    this.balance = initialBalance;
  }

  /**
   * Regra oficial Evolution Bac Bo:
   * - PLAYER: 1:1 (payoutOdds = 1.0), devolve 90% no TIE
   * - BANKER: 1:1 (payoutOdds = 1.0, sem comissão), devolve 90% no TIE
   * - TIE: 4:1 a 88:1 liquidado conforme a soma exata empatada na rodada
   */
  public placeBet(target: WinnerState, amount: number, payoutOdds?: number): boolean {
    if (amount <= 0 || amount > this.balance) return false;
    if (this.activeBet !== null) return false;

    const resolvedOdds =
      target === 'TIE'
        ? (payoutOdds ?? 4)
        : (payoutOdds ?? 1.0);

    this.balance -= amount;
    this.activeBet = { target, amount, payoutOdds: resolvedOdds };
    return true;
  }

  public reconcileRound(round: Round): void {
    if (!this.activeBet) return;
    const { target, amount, payoutOdds } = this.activeBet;
    const winner = round.getWinner();

    if (target === winner) {
      const effectiveOdds =
        winner === 'TIE'
          ? Round.getTiePayoutForSum(round.getPlayerSum().getValue())
          : payoutOdds;
      this.balance += amount * (effectiveOdds + 1);
    } else if (winner === 'TIE' && (target === 'PLAYER' || target === 'BANKER')) {
      // Devolução oficial de 90% (taxa de 10%) em Player/Banker no empate
      this.balance += amount * 0.9;
    }

    this.activeBet = null;
  }

  public getBalance(): number { return this.balance; }
  public getActiveBet(): Readonly<ActiveBet> | null { return this.activeBet; }
  public hasActiveBet(): boolean { return this.activeBet !== null; }
  public reset(initialBalance: number): void {
    this.balance = initialBalance;
    this.activeBet = null;
  }
}
