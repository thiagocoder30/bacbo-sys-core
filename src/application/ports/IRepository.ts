import { Round } from '../../core/entities/Round';
import { Result } from '../utils/Result';

export interface IRoundRepository {
  /**
   * Salva a rodada no repositório de longa duração (Ex: IndexedDB).
   * Não deve bloquear a Main Thread.
   */
  save(round: Round): Promise<Result<void, Error>>;
  
  /**
   * Recupera o último lote de rodadas para hidratar o RingBuffer no startup.
   */
  getLatest(limit: number): Promise<Result<Round[], Error>>;
}

export interface IConfigRepository {
  getStopLoss(): Promise<number>;
  setStopLoss(value: number): Promise<void>;
}
