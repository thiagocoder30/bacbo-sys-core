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
    timestamp?: number
  ) {
    if (!id || id.trim() === '') throw new InvalidEntityIdError();
    this.id = id;
    this.playerSum = playerSum;
    this.bankerSum = bankerSum;
    // nullish coalescing: 0 é timestamp válido (epoch)
    this.timestamp = timestamp ?? Date.now();

    const pVal = playerSum.getValue();
    const bVal = bankerSum.getValue();

    if (pVal > bVal) this.winner = 'PLAYER';
    else if (bVal > pVal) this.winner = 'BANKER';
    else this.winner = 'TIE';
  }

  public static create(
    id: string,
    playerSum: RoundSum,
    bankerSum: RoundSum,
    timestamp?: number
  ): Round {
    return new Round(id, playerSum, bankerSum, timestamp);
  }

  public getId(): string { return this.id; }
  public getPlayerSum(): RoundSum { return this.playerSum; }
  public getBankerSum(): RoundSum { return this.bankerSum; }
  public getWinner(): WinnerState { return this.winner; }
  public getTimestamp(): number { return this.timestamp; }
}
