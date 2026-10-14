import { Dice } from './Dice';

export type ValidSumValue = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export class RoundSum {
  private readonly value: ValidSumValue;
  private readonly dice1: Dice;
  private readonly dice2: Dice;

  private constructor(dice1: Dice, dice2: Dice) {
    this.dice1 = dice1;
    this.dice2 = dice2;
    this.value = (dice1.getValue() + dice2.getValue()) as ValidSumValue;
  }

  public static create(dice1: Dice, dice2: Dice): RoundSum {
    return new RoundSum(dice1, dice2);
  }

  public getValue(): ValidSumValue {
    return this.value;
  }

  public getDifference(other: RoundSum): number {
    return Math.abs(this.value - other.getValue());
  }
}
