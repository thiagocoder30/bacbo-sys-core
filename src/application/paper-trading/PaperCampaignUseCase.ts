import { PaperBet, BetStatus } from '../../core/entities/PaperBet';
import { WinnerState } from '../../core/entities/Round';
import { Result, success, failure } from '../utils/Result';

export class StopLossExceededError extends Error {
  constructor() {
    super(`Aposta recusada: Stop-Loss Diário atingido. Operação travada em Paper Only.`);
    this.name = 'StopLossExceededError';
  }
}

export class PaperCampaignUseCase {
  private balance: number;
  private readonly initialBalance: number;
  private readonly stopLossLimit: number;
  private activeBets: PaperBet[] = [];
  private history: PaperBet[] = [];

  constructor(initialBalance: number, stopLossPercent: number = 10) {
    this.initialBalance = initialBalance;
    this.balance = initialBalance;
    this.stopLossLimit = initialBalance * (1 - stopLossPercent / 100);
  }

  // Recebe um sinal de uma Engine e tenta registrar a aposta virtual
  public placeBet(target: WinnerState, amount: number): Result<PaperBet, Error> {
    // Validação estrita de Governança Defensiva
    if (this.balance - amount <= this.stopLossLimit) {
      return failure(new StopLossExceededError());
    }

    const betId = `bet_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const bet = PaperBet.create(betId, target, amount);
    
    this.balance -= amount; // Cativa o valor
    this.activeBets.push(bet);

    return success(bet);
  }

  // Chamado a cada nova rodada computada para reconciliar o caixa
  public reconcileRound(actualWinner: WinnerState): void {
    const pending = this.activeBets;
    this.activeBets = [];

    for (let i = 0; i < pending.length; i++) {
      const bet = pending[i];
      bet.resolve(actualWinner);

      if (bet.getStatus() === 'WON') {
        // Bac Bo paga 1:1 para Player/Banker (sem a comissão de 5% do Baccarat)
        // Empates têm pagamentos específicos que o caso de uso completo mapearia.
        const payout = bet.getTarget() === 'TIE' ? bet.getAmount() * 4 : bet.getAmount() * 2;
        this.balance += payout;
      } else if (bet.getStatus() === 'VOID') {
        // Empate devolve o capital de apostas P/B (100% no Bac Bo)
        this.balance += bet.getAmount();
      }

      this.history.push(bet);
    }
  }

  public getBalance(): number { return this.balance; }
  public getDrawdown(): number { 
    return ((this.initialBalance - this.balance) / this.initialBalance) * 100; 
  }
}
