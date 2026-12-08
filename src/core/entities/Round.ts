import { RoundSum, ValidSumValue } from '../value-objects/RoundSum';
import { InvalidEntityIdError } from '../errors/DomainError';

export type WinnerState = 'PLAYER' | 'BANKER' | 'TIE';
export type RoundOrigin = 'WARMUP' | 'LIVE';

export class Round {
  private readonly id: string;
  private readonly playerSum: RoundSum;
  private readonly bankerSum: RoundSum;
  private readonly winner: WinnerState;
  private readonly timestamp: number;
  private readonly origin: RoundOrigin;

  private constructor(
    id: string,
    playerSum: RoundSum,
    bankerSum: RoundSum,
    timestamp?: number,
    origin: RoundOrigin = 'LIVE'
  ) {
    if (!id || id.trim() === '') throw new InvalidEntityIdError();
    this.id = id;
    this.playerSum = playerSum;
    this.bankerSum = bankerSum;
    this.timestamp = timestamp ?? Date.now();
    this.origin = origin;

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
    timestamp?: number,
    origin: RoundOrigin = 'LIVE'
  ): Round {
    return new Round(id, playerSum, bankerSum, timestamp, origin);
  }

  /** Tabela oficial Evolution Bac Bo para apostas em TIE conforme a soma empatada. */
  public static getTiePayoutForSum(sum: ValidSumValue): number {
    if (sum === 2 || sum === 12) return 88;
    if (sum === 3 || sum === 11) return 25;
    if (sum === 4 || sum === 10) return 10;
    if (sum === 5 || sum === 9) return 6;
    return 4; // 6, 7 ou 8
  }

  public getId(): string { return this.id; }
  public getPlayerSum(): RoundSum { return this.playerSum; }
  public getBankerSum(): RoundSum { return this.bankerSum; }
  public getWinner(): WinnerState { return this.winner; }
  public getTimestamp(): number { return this.timestamp; }
  public getOrigin(): RoundOrigin { return this.origin; }
  public isLive(): boolean { return this.origin === 'LIVE'; }
}
