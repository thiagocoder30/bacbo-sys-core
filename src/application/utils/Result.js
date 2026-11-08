export class Success {
    value;
    constructor(value) {
        this.value = value;
    }
    isSuccess() { return true; }
    isFailure() { return false; }
}
export class Failure {
    error;
    constructor(error) {
        this.error = error;
    }
    isSuccess() { return false; }
    isFailure() { return true; }
}
// Funções Helpers para criar as instâncias limpas
export const success = (value) => new Success(value);
export const failure = (error) => new Failure(error);
