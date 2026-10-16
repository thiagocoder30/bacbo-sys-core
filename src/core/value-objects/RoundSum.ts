import { DomainError } from '../errors/DomainError';

export class InvalidSumValueError extends DomainError {
  constructor(value: number) {
    super(`[Fail Fast] Soma inválida: ${value}. O Bac Bo só permite valores de 2 a 12.`);
  }
}

export type ValidSumValue = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export class RoundSum {
  private readonly value: ValidSumValue;

  private constructor(value: number) {
    if (!Number.isInteger(value) || value < 2 || value > 12) {
      throw new InvalidSumValueError(value);
    }
    this.value = value as ValidSumValue;
  }

  public static create(value: number): RoundSum {
    return new RoundSum(value);
  }

  public getValue(): ValidSumValue {
    return this.value;
  }

  public getDifference(other: RoundSum): number {
    return Math.abs(this.value - other.getValue());
  }
}
