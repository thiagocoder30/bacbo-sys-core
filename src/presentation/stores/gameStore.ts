import { writable } from 'svelte/store';
import { RingBuffer } from '../../infrastructure/memory/RingBuffer';
import { Round } from '../../core/entities/Round';
import { RoundSum } from '../../core/value-objects/RoundSum'; // Adicionado para reviver os objetos

const MAX_ROUNDS_IN_MEMORY = 200;
const STORAGE_KEY = '@BacBoCore:state';

export interface GameState {
  rounds: Round[];
  totalRoundsProcessed: number;
  isWarmedUp: boolean;
}

const buffer = new RingBuffer<Round>(MAX_ROUNDS_IN_MEMORY);

// Função auxiliar para serializar os objetos complexos para o LocalStorage
function saveStateToStorage(isWarmedUp: boolean) {
  try {
    const serialized = buffer.toArray().map(r => ({
      id: r.getId(),
      pSum: r.getPlayerSum().getValue(),
      bSum: r.getBankerSum().getValue(),
      timestamp: r.getTimestamp()
    }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ rounds: serialized, isWarmedUp }));
  } catch (e) {
    console.warn("Falha ao salvar no LocalStorage", e);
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
    
    // Tenta recuperar do LocalStorage no carregamento da página
    loadFromStorage: () => {
      try {
        const data = localStorage.getItem(STORAGE_KEY);
        if (data) {
          const parsed = JSON.parse(data);
          buffer.clear();
          for (const item of parsed.rounds) {
             // Reconstrói as instâncias de ValueObjects e Entities que o JSON perdeu
             const pSum = RoundSum.create(item.pSum);
             const bSum = RoundSum.create(item.bSum);
             const round = Round.create(item.id, pSum, bSum, item.timestamp);
             buffer.push(round);
          }
          set({ rounds: buffer.toArray(), totalRoundsProcessed: parsed.rounds.length, isWarmedUp: parsed.isWarmedUp });
          return parsed.isWarmedUp;
        }
      } catch (e) {
        console.error("Erro ao recuperar estado corrompido. Limpando.", e);
        localStorage.removeItem(STORAGE_KEY);
      }
      return false;
    }
  };
}

export const gameStore = createGameStore();
