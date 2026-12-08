import { IRoundRepository } from '../../application/ports/IRepository';
import { Round, RoundInputMode, RoundOrigin, WinnerState } from '../../core/entities/Round';
import { RoundSum } from '../../core/value-objects/RoundSum';
import { Result, success, failure } from '../../application/utils/Result';

interface SerializedRound {
  id: string;
  pSum: number;
  bSum: number;
  timestamp: number;
  origin?: RoundOrigin;
  inputMode?: RoundInputMode;
  winner?: WinnerState;
}

export class LocalStorageRoundRepository implements IRoundRepository {
  private static readonly KEY = '@BacBoCore:rounds';
  private static readonly FLUSH_DELAY_MS = 2000;
  private static readonly FLUSH_BATCH_SIZE = 10;

  private pending: SerializedRound[] = [];
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly maxRounds: number;

  constructor(maxRounds: number = 1000) {
    this.maxRounds = maxRounds;
    if (typeof window !== 'undefined') {
      window.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') this.flush();
      });
      window.addEventListener('beforeunload', () => this.flush());
    }
  }

  async save(round: Round): Promise<Result<void, Error>> {
    try {
      this.pending.push({
        id: round.getId(),
        pSum: round.getPlayerSum().getValue(),
        bSum: round.getBankerSum().getValue(),
        timestamp: round.getTimestamp(),
        origin: round.getOrigin(),
        inputMode: round.getInputMode(),
        winner: round.getWinner()
      });
      this.scheduleFlush();
      return success(undefined);
    } catch (e) {
      return failure(e as Error);
    }
  }

  async deleteById(id: string): Promise<Result<void, Error>> {
    try {
      this.pending = this.pending.filter(item => item.id !== id);
      const raw = localStorage.getItem(LocalStorageRoundRepository.KEY);
      if (raw) {
        const existing = JSON.parse(raw) as SerializedRound[];
        const filtered = existing.filter(item => item.id !== id);
        localStorage.setItem(LocalStorageRoundRepository.KEY, JSON.stringify(filtered));
      }
      return success(undefined);
    } catch (e) {
      return failure(e as Error);
    }
  }

  async getLatest(limit: number): Promise<Result<Round[], Error>> {
    try {
      this.flush();
      const raw = localStorage.getItem(LocalStorageRoundRepository.KEY);
      if (!raw) return success([]);
      const parsed = JSON.parse(raw) as SerializedRound[];
      const sliced = parsed.slice(-limit);
      const rounds = sliced.map(s => {
        if (s.inputMode === 'QUICK') {
          const inferredWinner = s.winner ?? (s.pSum > s.bSum ? 'PLAYER' : (s.bSum > s.pSum ? 'BANKER' : 'TIE'));
          return Round.createQuick(s.id, inferredWinner, s.timestamp, s.origin ?? 'LIVE');
        }
        return Round.create(
          s.id,
          RoundSum.create(s.pSum),
          RoundSum.create(s.bSum),
          s.timestamp,
          s.origin ?? 'LIVE'
        );
      });
      return success(rounds);
    } catch (e) {
      return failure(e as Error);
    }
  }

  async clear(): Promise<Result<void, Error>> {
    try {
      this.pending = [];
      if (this.flushTimer) { clearTimeout(this.flushTimer); this.flushTimer = null; }
      localStorage.removeItem(LocalStorageRoundRepository.KEY);
      return success(undefined);
    } catch (e) {
      return failure(e as Error);
    }
  }

  private scheduleFlush(): void {
    if (this.pending.length >= LocalStorageRoundRepository.FLUSH_BATCH_SIZE) {
      this.flush();
      return;
    }
    if (this.flushTimer) clearTimeout(this.flushTimer);
    this.flushTimer = setTimeout(() => this.flush(), LocalStorageRoundRepository.FLUSH_DELAY_MS);
  }

  private flush(): void {
    if (this.flushTimer) { clearTimeout(this.flushTimer); this.flushTimer = null; }
    if (this.pending.length === 0) return;
    try {
      const raw = localStorage.getItem(LocalStorageRoundRepository.KEY);
      const existing = raw ? (JSON.parse(raw) as SerializedRound[]) : [];
      const merged = existing.concat(this.pending);
      const capped = merged.slice(-this.maxRounds);
      localStorage.setItem(LocalStorageRoundRepository.KEY, JSON.stringify(capped));
      this.pending = [];
    } catch (e) {
      console.error('[LocalStorageRoundRepository] flush failed', e);
    }
  }
}
