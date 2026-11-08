import { DomainError } from '../errors/DomainError';
export class InvalidSumValueError extends DomainError {
    constructor(value) {
        super(`[Fail Fast] Soma inválida: ${value}. O Bac Bo só permite valores de 2 a 12.`);
    }
}
export class RoundSum {
    value;
    constructor(value) {
        if (!Number.isInteger(value) || value < 2 || value > 12) {
            throw new InvalidSumValueError(value);
        }
        this.value = value;
    }
    static create(value) {
        return new RoundSum(value);
    }
    getValue() {
        return this.value;
    }
    getDifference(other) {
        return Math.abs(this.value - other.getValue());
    }
}
