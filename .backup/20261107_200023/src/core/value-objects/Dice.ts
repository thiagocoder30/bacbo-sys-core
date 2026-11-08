import { InvalidDiceValueError } from '../errors/DomainError';

export type DiceValue = 1 | 2 | 3 | 4 | 5 | 6;

export class Dice {
  private readonly value: DiceValue;

  private constructor(value: number) {
    if (!Number.isInteger(value) || value < 1 || value > 6) {
      throw new InvalidDiceValueError(value);
    }
    this.value = value as DiceValue;
  }

  public static create(value: number): Dice {
    return new Dice(value);
  }

  public getValue(): DiceValue {
    return this.value;
  }
}
