export abstract class DomainError extends Error {
  protected constructor(message: string) {
    super(message);
    this.name = this.constructor.name;

    // captureStackTrace é V8-only (Node/Chrome). Em engines que não
    // expõem a API, o bloco é no-op. O cast isola a checagem de tipo
    // do lib DOM/ESNext do projeto.
    const ErrorCtor = Error as unknown as {
      captureStackTrace?: (target: object, ctor?: Function) => void;
    };
    ErrorCtor.captureStackTrace?.(this, this.constructor);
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
