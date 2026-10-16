import { RoundSum } from '../value-objects/RoundSum';

export type WinnerState = 'PLAYER' | 'BANKER' | 'TIE';

export class Round {
  private readonly id: string;
  private readonly playerSum: RoundSum;
  private readonly bankerSum: RoundSum;
  private readonly winner: WinnerState;
  private readonly timestamp: number;

  private constructor(id: string, playerSum: RoundSum, bankerSum: RoundSum, timestamp?: number) {
    if (!id || id.trim() === '') throw new Error("ID da rodada não pode ser vazio.");
    this.id = id;
    this.playerSum = playerSum;
    this.bankerSum = bankerSum;
    this.timestamp = timestamp || Date.now();

    const pVal = playerSum.getValue();
    const bVal = bankerSum.getValue();
    
    // Auto-resovle o vencedor baseado puramente na soma ágil (2 a 12)
    if (pVal > bVal) this.winner = 'PLAYER';
    else if (bVal > pVal) this.winner = 'BANKER';
    else this.winner = 'TIE';
  }

  public static create(id: string, playerSum: RoundSum, bankerSum: RoundSum, timestamp?: number): Round {
    return new Round(id, playerSum, bankerSum, timestamp);
  }

  public getId(): string { return this.id; }
  public getPlayerSum(): RoundSum { return this.playerSum; }
  public getBankerSum(): RoundSum { return this.bankerSum; }
  public getWinner(): WinnerState { return this.winner; }
  public getTimestamp(): number { return this.timestamp; }
}
