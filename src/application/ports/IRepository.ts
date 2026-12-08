import { Round } from '../../core/entities/Round';
import { Result } from '../utils/Result';

export interface IRoundRepository {
  /** Persiste uma rodada. Implementações podem debounce/batch. */
  save(round: Round): Promise<Result<void, Error>>;
  /** Remove uma rodada específica pelo ID (fila pendente e storage). */
  deleteById(id: string): Promise<Result<void, Error>>;
  /** Carrega as N rodadas mais recentes no boot. */
  getLatest(limit: number): Promise<Result<Round[], Error>>;
  /** Remove todas as rodadas persistidas. */
  clear(): Promise<Result<void, Error>>;
}

export interface IConfigRepository {
  getWarmedUp(): Promise<boolean>;
  setWarmedUp(value: boolean): Promise<Result<void, Error>>;
}
