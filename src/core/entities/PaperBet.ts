import { WinnerState } from './Round';
import { InvalidEntityIdError, DomainError } from '../errors/DomainError';

export class InvalidBetAmountError extends DomainError {
  constructor(amount: number) {
    super(`[Fail Fast] Valor de aposta inválido: ${amount}. Deve ser maior que zero.`);
  }
}

export type BetStatus = 'PENDING' | 'WON' | 'LOST' | 'VOID';

export class PaperBet {
  private readonly id: string;
  private readonly target: WinnerState;
  private readonly amount: number;
  private status: BetStatus;
  private readonly timestamp: number;

  private constructor(id: string, target: WinnerState, amount: number) {
    if (!id || id.trim() === '') throw new InvalidEntityIdError();
    if (amount <= 0 || !Number.isFinite(amount)) throw new InvalidBetAmountError(amount);

    this.id = id;
    this.target = target;
    this.amount = amount;
    this.status = 'PENDING';
    this.timestamp = Date.now();
  }

  public static create(id: string, target: WinnerState, amount: number): PaperBet {
    return new PaperBet(id, target, amount);
  }

  // Apenas a classe da Campanha pode resolver a aposta
  public resolve(actualWinner: WinnerState): void {
    if (this.status !== 'PENDING') return;

    if (actualWinner === this.target) {
      this.status = 'WON';
    } else if (actualWinner === 'TIE' && this.target !== 'TIE') {
      // Regra de Casino: Apostas em Player/Banker devolvem o dinheiro no empate no Bac Bo
      this.status = 'VOID';
    } else {
      this.status = 'LOST';
    }
  }

  public getId(): string { return this.id; }
  public getAmount(): number { return this.amount; }
  public getStatus(): BetStatus { return this.status; }
  public getTarget(): WinnerState { return this.target; }
}
