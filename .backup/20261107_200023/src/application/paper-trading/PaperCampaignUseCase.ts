import { WinnerState } from '../../core/entities/Round';

export class PaperCampaignUseCase {
  private balance: number;
  private activeBet: { target: WinnerState; amount: number } | null = null;

  constructor(initialBalance: number) {
    this.balance = initialBalance;
  }

  public placeBet(target: WinnerState, amount: number): void {
    if (amount <= 0 || amount > this.balance) return;
    this.balance -= amount;
    this.activeBet = { target, amount };
  }

  public reconcileRound(winner: WinnerState): void {
    if (!this.activeBet) return;
    const { target, amount } = this.activeBet;

    if (target === winner) {
      this.balance += target === 'TIE' ? amount * 26 : amount * 2;
    } else if (winner === 'TIE' && (target === 'PLAYER' || target === 'BANKER')) {
      // Regra oficial Bac Bo: Devolução de 90% (Push com retenção de 10%)
      this.balance += amount * 0.9;
    }
    this.activeBet = null;
  }

  public getBalance(): number { return this.balance; }
}
