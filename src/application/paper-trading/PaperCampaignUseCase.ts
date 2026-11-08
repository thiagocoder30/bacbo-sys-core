import { WinnerState } from '../../core/entities/Round';
import { TieTier } from '../engines/LongTailTieEngine';

export interface ActiveBet {
  target: WinnerState;
  amount: number;
  payoutOdds: number;
  tier?: TieTier;
}

export class PaperCampaignUseCase {
  private balance: number;
  private activeBet: ActiveBet | null = null;

  constructor(initialBalance: number) {
    this.balance = initialBalance;
  }

  /**
   * @param payoutOdds odds do sinal que originou a aposta.
   *   PLAYER: 1.0 (1:1)
   *   BANKER: 0.95 (5% comissão)
   *   TIE: 25 (elite) ou 4 (global) — vem do LongTailTieEngine
   */
  public placeBet(target: WinnerState, amount: number, payoutOdds: number): boolean {
    if (amount <= 0 || amount > this.balance) return false;
    if (this.activeBet !== null) return false;
    this.balance -= amount;
    this.activeBet = { target, amount, payoutOdds };
    return true;
  }

  public reconcileRound(winner: WinnerState): void {
    if (!this.activeBet) return;
    const { target, amount, payoutOdds } = this.activeBet;

    if (target === winner) {
      // Retorna stake + lucro
      this.balance += amount * (payoutOdds + 1);
    } else if (winner === 'TIE' && (target === 'PLAYER' || target === 'BANKER')) {
      // Padrão Evolution Bac Bo: TIE faz push total em Player/Banker
      this.balance += amount;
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
