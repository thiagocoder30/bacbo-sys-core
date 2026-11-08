import { writable } from 'svelte/store';
import { RingBuffer } from '../../infrastructure/memory/RingBuffer';
import { Round } from '../../core/entities/Round';
import { RoundSum } from '../../core/value-objects/RoundSum';

const MAX_ROUNDS_IN_MEMORY = 1000;
const STORAGE_KEY = '@BacBoCore:state';

export interface GameState {
  rounds: Round[];
  totalRoundsProcessed: number;
  isWarmedUp: boolean;
}

const buffer = new RingBuffer<Round>(MAX_ROUNDS_IN_MEMORY);

function saveStateToStorage(isWarmedUp: boolean): void {
  try {
    const serialized = buffer.toArray().map(r => ({
      id: r.getId(),
      pSum: r.getPlayerSum().getValue(),
      bSum: r.getBankerSum().getValue(),
      timestamp: r.getTimestamp()
    }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ rounds: serialized, isWarmedUp }));
  } catch (e: unknown) {
    console.error("Erro na persistência:", e);
  }
}

function createGameStore() {
  const { subscribe, set, update } = writable<GameState>({
    rounds: [],
    totalRoundsProcessed: 0,
    isWarmedUp: false
  });

  return {
    subscribe,
    addRound: (round: Round, isWarmedUp: boolean = true): Round[] => {
      buffer.push(round);
      const current = buffer.toArray();
      update(state => {
        saveStateToStorage(isWarmedUp);
        return { rounds: current, totalRoundsProcessed: state.totalRoundsProcessed + 1, isWarmedUp };
      });
      return current;
    },
    undoLastRound: (): Round[] => {
      buffer.pop(); // O(1) nativo
      const current = buffer.toArray();
      update(state => {
        saveStateToStorage(state.isWarmedUp);
        return {
          rounds: current,
          totalRoundsProcessed: Math.max(0, state.totalRoundsProcessed - 1),
          isWarmedUp: state.isWarmedUp
        };
      });
      return current;
    },
    setWarmedUp: (status: boolean): void => {
      update(state => {
        saveStateToStorage(status);
        return { ...state, isWarmedUp: status };
      });
    },
    getRounds: (): Round[] => buffer.toArray(),
    clear: (): void => {
      buffer.clear();
      localStorage.removeItem(STORAGE_KEY);
      set({ rounds: [], totalRoundsProcessed: 0, isWarmedUp: false });
    },
    loadFromStorage: (): boolean => {
      try {
        const data = localStorage.getItem(STORAGE_KEY);
        if (data) {
          const parsed = JSON.parse(data);
          buffer.clear();
          for (const item of parsed.rounds) {
            buffer.push(Round.create(item.id, RoundSum.create(item.pSum), RoundSum.create(item.bSum), item.timestamp));
          }
          set({ rounds: buffer.toArray(), totalRoundsProcessed: parsed.rounds.length, isWarmedUp: Boolean(parsed.isWarmedUp) });
          return Boolean(parsed.isWarmedUp);
        }
      } catch (e: unknown) {
        localStorage.removeItem(STORAGE_KEY);
      }
      return false;
    }
  };
}

export const gameStore = createGameStore();
