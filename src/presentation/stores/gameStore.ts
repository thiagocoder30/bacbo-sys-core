import { writable } from 'svelte/store';
import { RingBuffer } from '../../infrastructure/memory/RingBuffer';
import { Round } from '../../core/entities/Round';
import { IRoundRepository, IConfigRepository } from '../../application/ports/IRepository';
import { IndexedDBRoundRepository } from '../../infrastructure/database/IndexedDBRoundRepository';
import { LocalStorageConfigRepository } from '../../infrastructure/database/LocalStorageConfigRepository';

const MAX_ROUNDS_IN_MEMORY = 1000;
export const MIN_SAMPLE_SIZE = 6;

export interface GameState {
  rounds: Round[];
  totalRoundsProcessed: number;
  isWarmedUp: boolean;
  lastError: string | null;
}

export interface GameStoreDeps {
  roundRepo: IRoundRepository;
  configRepo: IConfigRepository;
}

export function createGameStore(deps: GameStoreDeps) {
  const buffer = new RingBuffer<Round>(MAX_ROUNDS_IN_MEMORY);
  const { subscribe, set, update } = writable<GameState>({
    rounds: [],
    totalRoundsProcessed: 0,
    isWarmedUp: false,
    lastError: null
  });

  return {
    subscribe,

    addRound: (round: Round): Round[] => {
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

    undoLastRound: (): Round[] => {
      const removed = buffer.pop();
      if (removed) {
        void deps.roundRepo.deleteById(removed.getId()).then(r => {
          if (r.isFailure()) {
            update(s => ({ ...s, lastError: `Persistência (undo): ${r.error.message}` }));
          }
        });
      }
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
    setWarmedUp: (status: boolean): boolean => {
      const current = buffer.toArray();
      if (status && current.length < MIN_SAMPLE_SIZE) return false;
      void deps.configRepo.setWarmedUp(status);
      update(state => ({ ...state, isWarmedUp: status }));
      return true;
    },

    getRounds: (): Round[] => buffer.toArray(),

    clear: (): void => {
      buffer.clear();
      void deps.roundRepo.clear();
      void deps.configRepo.setWarmedUp(false);
      set({ rounds: [], totalRoundsProcessed: 0, isWarmedUp: false, lastError: null });
    },

    loadFromStorage: async (): Promise<boolean> => {
      const result = await deps.roundRepo.getLatest(MAX_ROUNDS_IN_MEMORY);
      if (result.isFailure()) {
        set({ rounds: [], totalRoundsProcessed: 0, isWarmedUp: false, lastError: result.error.message });
        return false;
      }
      buffer.clear();
      for (const r of result.value) buffer.push(r);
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
  roundRepo: new IndexedDBRoundRepository(MAX_ROUNDS_IN_MEMORY),
  configRepo: new LocalStorageConfigRepository()
});
