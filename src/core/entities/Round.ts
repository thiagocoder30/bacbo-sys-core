import { RoundSum, ValidSumValue } from '../value-objects/RoundSum';
import { InvalidEntityIdError } from '../errors/DomainError';

export type WinnerState = 'PLAYER' | 'BANKER' | 'TIE';
export type RoundOrigin = 'WARMUP' | 'LIVE';
export type RoundInputMode = 'EXACT' | 'QUICK';
export type TieMultiplier = 4 | 6 | 10 | 25 | 88;

export class Round {
  /** Expectativa condicional exata E[P - B | PLAYER] = 1778 / 575 no espaço 2d6 vs 2d6. */
  public static readonly QUICK_CONDITIONAL_DIFF = 1778 / 575;
  /** Variância teórica exata da diferença em modo EXACTO: Var(2d6 - 2d6) = 35/3. */
  public static readonly EXACT_DIFF_VARIANCE = 35 / 3;
  /** Variância teórica exata da diferença em modo 1-TOQUE: (1778^2) / (575 * 648). */
  public static readonly QUICK_DIFF_VARIANCE = (1778 * 1778) / (575 * 648);

  private readonly id: string;
  private readonly playerSum: RoundSum;
  private readonly bankerSum: RoundSum;
  private readonly winner: WinnerState;
  private readonly timestamp: number;
  private readonly origin: RoundOrigin;
  private readonly inputMode: RoundInputMode;

  private constructor(
    id: string,
    playerSum: RoundSum,
    bankerSum: RoundSum,
    timestamp?: number,
    origin: RoundOrigin = 'LIVE',
    inputMode: RoundInputMode = 'EXACT'
  ) {
    if (!id || id.trim() === '') throw new InvalidEntityIdError();
    this.id = id;
    this.playerSum = playerSum;
    this.bankerSum = bankerSum;
    this.timestamp = timestamp ?? Date.now();
    this.origin = origin;
    this.inputMode = inputMode;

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
    return new Round(id, playerSum, bankerSum, timestamp, origin, 'EXACT');
  }

  /** Cria rodada rápida (1-Toque P/B/T) preservando invariantes e expectativa matemática. */
  public static createQuick(
    id: string,
    winner: WinnerState,
    timestamp?: number,
    origin: RoundOrigin = 'LIVE'
  ): Round {
    if (winner === 'PLAYER') {
      return new Round(id, RoundSum.create(8), RoundSum.create(5), timestamp, origin, 'QUICK');
    }
    if (winner === 'BANKER') {
      return new Round(id, RoundSum.create(5), RoundSum.create(8), timestamp, origin, 'QUICK');
    }
    return new Round(id, RoundSum.create(7), RoundSum.create(7), timestamp, origin, 'QUICK');
  }

  /** Cria rodada de empate com multiplicador oficial exato (4x, 6x, 10x, 25x ou 88x). */
  public static createTieWithMultiplier(
    id: string,
    multiplier: TieMultiplier,
    timestamp?: number,
    origin: RoundOrigin = 'LIVE'
  ): Round {
    const canonicalSum: ValidSumValue =
      multiplier === 88 ? 2 :
      multiplier === 25 ? 3 :
      multiplier === 10 ? 4 :
      multiplier === 6 ? 5 : 7;
    return new Round(
      id,
      RoundSum.create(canonicalSum),
      RoundSum.create(canonicalSum),
      timestamp,
      origin,
      'EXACT'
    );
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
  public getInputMode(): RoundInputMode { return this.inputMode; }
  public isLive(): boolean { return this.origin === 'LIVE'; }
  public isQuick(): boolean { return this.inputMode === 'QUICK'; }

  /** Diferença efetiva (P - B) calibrada para o modo de entrada da rodada. */
  public getEffectiveDiff(): number {
    if (this.inputMode === 'EXACT') {
      return this.playerSum.getValue() - this.bankerSum.getValue();
    }
    if (this.winner === 'PLAYER') return Round.QUICK_CONDITIONAL_DIFF;
    if (this.winner === 'BANKER') return -Round.QUICK_CONDITIONAL_DIFF;
    return 0;
  }

  /** Variância teórica da diferença neste giro (para erro padrão exato da EWMA). */
  public getDiffVariance(): number {
    return this.inputMode === 'EXACT'
      ? Round.EXACT_DIFF_VARIANCE
      : Round.QUICK_DIFF_VARIANCE;
  }
}
