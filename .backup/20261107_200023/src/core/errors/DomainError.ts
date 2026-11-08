export abstract class DomainError extends Error {
  protected constructor(message: string) {
    super(message);
    this.name = this.constructor.name;
    // Evita vazamento de stack trace excessivo no client-side
    Error.captureStackTrace?.(this, this.constructor);
  }
}

export class InvalidDiceValueError extends DomainError {
  constructor(value: number) {
    super(`[Fail Fast] Valor do dado inválido: ${value}. Esperado inteiro entre 1 e 6.`);
  }
}

export class InvalidEntityIdError extends DomainError {
  constructor() {
    super(`[Fail Fast] O identificador da entidade não pode ser vazio.`);
  }
}
