import { Round } from '../../core/entities/Round';
import { RoundSum } from '../../core/value-objects/RoundSum';
import { success, failure } from '../../application/utils/Result';
export class LocalStorageRoundRepository {
    static KEY = '@BacBoCore:rounds';
    static FLUSH_DELAY_MS = 2000;
    static FLUSH_BATCH_SIZE = 10;
    pending = [];
    flushTimer = null;
    maxRounds;
    constructor(maxRounds = 1000) {
        this.maxRounds = maxRounds;
        if (typeof window !== 'undefined') {
            window.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'hidden')
                    this.flush();
            });
            window.addEventListener('beforeunload', () => this.flush());
        }
    }
    async save(round) {
        try {
            this.pending.push({
                id: round.getId(),
                pSum: round.getPlayerSum().getValue(),
                bSum: round.getBankerSum().getValue(),
                timestamp: round.getTimestamp()
            });
            this.scheduleFlush();
            return success(undefined);
        }
        catch (e) {
            return failure(e);
        }
    }
    async getLatest(limit) {
        try {
            this.flush();
            const raw = localStorage.getItem(LocalStorageRoundRepository.KEY);
            if (!raw)
                return success([]);
            const parsed = JSON.parse(raw);
            const sliced = parsed.slice(-limit);
            const rounds = sliced.map(s => Round.create(s.id, RoundSum.create(s.pSum), RoundSum.create(s.bSum), s.timestamp));
            return success(rounds);
        }
        catch (e) {
            return failure(e);
        }
    }
    async clear() {
        try {
            this.pending = [];
            if (this.flushTimer) {
                clearTimeout(this.flushTimer);
                this.flushTimer = null;
            }
            localStorage.removeItem(LocalStorageRoundRepository.KEY);
            return success(undefined);
        }
        catch (e) {
            return failure(e);
        }
    }
    scheduleFlush() {
        if (this.pending.length >= LocalStorageRoundRepository.FLUSH_BATCH_SIZE) {
            this.flush();
            return;
        }
        if (this.flushTimer)
            clearTimeout(this.flushTimer);
        this.flushTimer = setTimeout(() => this.flush(), LocalStorageRoundRepository.FLUSH_DELAY_MS);
    }
    flush() {
        if (this.flushTimer) {
            clearTimeout(this.flushTimer);
            this.flushTimer = null;
        }
        if (this.pending.length === 0)
            return;
        try {
            const raw = localStorage.getItem(LocalStorageRoundRepository.KEY);
            const existing = raw ? JSON.parse(raw) : [];
            const merged = existing.concat(this.pending);
            const capped = merged.slice(-this.maxRounds);
            localStorage.setItem(LocalStorageRoundRepository.KEY, JSON.stringify(capped));
            this.pending = [];
        }
        catch (e) {
            console.error('[LocalStorageRoundRepository] flush failed', e);
        }
    }
}
