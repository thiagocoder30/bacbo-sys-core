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

function saveStateToStorage(isWarmedUp: boolean) {
  try {
    const serialized = buffer.toArray().map(r => ({
      id: r.getId(),
      pSum: r.getPlayerSum().getValue(),
      bSum: r.getBankerSum().getValue(),
      timestamp: r.getTimestamp()
    }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ rounds: serialized, isWarmedUp }));
  } catch (e: any) {
    // Agora o sistema não morre em silêncio. Se a persistência quebrar, ele te avisa na tela.
    console.error("CRASH NA PERSISTÊNCIA:", e);
    alert(`[FALHA DE MEMÓRIA] O sistema não conseguiu salvar o estado: ${e.message}`);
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
    addRound: (round: Round, isWarmedUp: boolean = true) => {
      buffer.push(round);
      update(state => {
        saveStateToStorage(isWarmedUp);
        return { rounds: buffer.toArray(), totalRoundsProcessed: state.totalRoundsProcessed + 1, isWarmedUp };
      });
    },
    hydrate: (initialRounds: Round[], isWarmedUp: boolean = true) => {
      buffer.clear();
      for (const r of initialRounds) buffer.push(r);
      set({ rounds: buffer.toArray(), totalRoundsProcessed: initialRounds.length, isWarmedUp });
      saveStateToStorage(isWarmedUp);
    },
    clear: () => {
      buffer.clear();
      localStorage.removeItem(STORAGE_KEY);
      set({ rounds: [], totalRoundsProcessed: 0, isWarmedUp: false });
    },
    getSnapshotSize: () => buffer.getSize(),
    
    loadFromStorage: () => {
      try {
        const data = localStorage.getItem(STORAGE_KEY);
        if (data) {
          const parsed = JSON.parse(data);
          buffer.clear();
          for (const item of parsed.rounds) {
             const pSum = RoundSum.create(item.pSum);
             const bSum = RoundSum.create(item.bSum);
             const round = Round.create(item.id, pSum, bSum, item.timestamp);
             buffer.push(round);
          }
          set({ rounds: buffer.toArray(), totalRoundsProcessed: parsed.rounds.length, isWarmedUp: parsed.isWarmedUp });
          return parsed.isWarmedUp;
        }
      } catch (e) {
        console.error("Memória corrompida, limpando...", e);
        localStorage.removeItem(STORAGE_KEY);
      }
      return false;
    }
  };
}

export const gameStore = createGameStore();
