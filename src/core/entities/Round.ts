import { RoundSum } from '../value-objects/RoundSum';
import { InvalidEntityIdError } from '../errors/DomainError';

export type WinnerState = 'PLAYER' | 'BANKER' | 'TIE';

export class Round {
  private readonly id: string;
  private readonly playerSum: RoundSum;
  private readonly bankerSum: RoundSum;
  private readonly winner: WinnerState;
  private readonly timestamp: number;

  private constructor(
    id: string, 
    playerSum: RoundSum, 
    bankerSum: RoundSum, 
    timestamp: number
  ) {
    if (!id || id.trim() === '') {
      throw new InvalidEntityIdError();
    }

    this.id = id;
    this.playerSum = playerSum;
    this.bankerSum = bankerSum;
    this.timestamp = timestamp;
    this.winner = this.calculateWinner();
  }

  public static create(
    id: string, 
    playerSum: RoundSum, 
    bankerSum: RoundSum, 
    timestamp: number = Date.now()
  ): Round {
    return new Round(id, playerSum, bankerSum, timestamp);
  }

  private calculateWinner(): WinnerState {
    const pVal = this.playerSum.getValue();
    const bVal = this.bankerSum.getValue();
    
    if (pVal > bVal) return 'PLAYER';
    if (bVal > pVal) return 'BANKER';
    return 'TIE';
  }

  public getId(): string { return this.id; }
  public getWinner(): WinnerState { return this.winner; }
  public getPlayerSum(): RoundSum { return this.playerSum; }
  public getBankerSum(): RoundSum { return this.bankerSum; }
  public getTimestamp(): number { return this.timestamp; }

  // Retorna a diferença de pontos para a engine de Momentum
  public getForceMargin(): number {
    return this.playerSum.getDifference(this.bankerSum);
  }
}
