import { writable } from 'svelte/store';
import { RingBuffer } from '../../infrastructure/memory/RingBuffer';
import { LocalStorageRoundRepository } from '../../infrastructure/database/LocalStorageRoundRepository';
import { LocalStorageConfigRepository } from '../../infrastructure/database/LocalStorageConfigRepository';
const MAX_ROUNDS_IN_MEMORY = 1000;
export const MIN_SAMPLE_SIZE = 6;
export function createGameStore(deps) {
    const buffer = new RingBuffer(MAX_ROUNDS_IN_MEMORY);
    const { subscribe, set, update } = writable({
        rounds: [],
        totalRoundsProcessed: 0,
        isWarmedUp: false,
        lastError: null
    });
    return {
        subscribe,
        addRound: (round) => {
            buffer.push(round);
            const current = buffer.toArray();
            void deps.roundRepo.save(round).then(r => {
                if (r.isFailure()) {
                    update(s => ({ ...s, lastError: `Persistência: ${r.error.message}` }));
                }
            });
            update(state => ({
                rounds: current,
                totalRoundsProcessed: state.totalRoundsProcessed + 1,
                isWarmedUp: state.isWarmedUp,
                lastError: null
            }));
            return current;
        },
        undoLastRound: () => {
            buffer.pop();
            const current = buffer.toArray();
            update(state => {
                const stillWarmed = state.isWarmedUp && current.length >= MIN_SAMPLE_SIZE;
                if (state.isWarmedUp && !stillWarmed) {
                    void deps.configRepo.setWarmedUp(false);
                }
                return {
                    rounds: current,
                    totalRoundsProcessed: Math.max(0, state.totalRoundsProcessed - 1),
                    isWarmedUp: stillWarmed,
                    lastError: null
                };
            });
            return current;
        },
        /**
         * Tenta ativar o radar. Retorna false se gate não for satisfeito.
         */
        setWarmedUp: (status) => {
            const current = buffer.toArray();
            if (status && current.length < MIN_SAMPLE_SIZE)
                return false;
            void deps.configRepo.setWarmedUp(status);
            update(state => ({ ...state, isWarmedUp: status }));
            return true;
        },
        getRounds: () => buffer.toArray(),
        clear: () => {
            buffer.clear();
            void deps.roundRepo.clear();
            void deps.configRepo.setWarmedUp(false);
            set({ rounds: [], totalRoundsProcessed: 0, isWarmedUp: false, lastError: null });
        },
        loadFromStorage: async () => {
            const result = await deps.roundRepo.getLatest(MAX_ROUNDS_IN_MEMORY);
            if (result.isFailure()) {
                set({ rounds: [], totalRoundsProcessed: 0, isWarmedUp: false, lastError: result.error.message });
                return false;
            }
            buffer.clear();
            for (const r of result.value)
                buffer.push(r);
            const current = buffer.toArray();
            const persistedWarmed = await deps.configRepo.getWarmedUp();
            const isWarmedUp = persistedWarmed && current.length >= MIN_SAMPLE_SIZE;
            set({
                rounds: current,
                totalRoundsProcessed: current.length,
                isWarmedUp,
                lastError: null
            });
            return isWarmedUp;
        }
    };
}
/** Singleton para todos os componentes importarem. */
export const gameStore = createGameStore({
    roundRepo: new LocalStorageRoundRepository(MAX_ROUNDS_IN_MEMORY),
    configRepo: new LocalStorageConfigRepository()
});
