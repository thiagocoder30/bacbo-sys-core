import { writable } from 'svelte/store';
import { RingBuffer } from '../../infrastructure/memory/RingBuffer';
import { Round } from '../../core/entities/Round';

// Limite fixo de rodadas mantidas em RAM (garante baixo footprint)
const MAX_ROUNDS_IN_MEMORY = 200;

// O estado que a UI realmente enxerga
export interface GameState {
  rounds: Round[]; // Array plano extraído do RingBuffer para renderização
  totalRoundsProcessed: number;
}

// Instância singleton do buffer matemático (Não-reativo, focado em alta performance)
const buffer = new RingBuffer<Round>(MAX_ROUNDS_IN_MEMORY);

// A Store Svelte (Reativa)
function createGameStore() {
  const { subscribe, set, update } = writable<GameState>({
    rounds: [],
    totalRoundsProcessed: 0
  });

  return {
    subscribe,
    
    // Método de injeção O(1)
    addRound: (round: Round) => {
      // 1. Processamento O(1) puro no domínio
      buffer.push(round);
      
      // 2. Extração para a UI (O(n) limitado pela const MAX_ROUNDS_IN_MEMORY)
      update(state => ({
        rounds: buffer.toArray(),
        totalRoundsProcessed: state.totalRoundsProcessed + 1
      }));
      
      // Aqui, futuramente, dispararemos um evento interno para que 
      // o Orchestrator chame as Engines de Momentum e Streaks.
    },

    // Hidratação a partir de um repositório (ex: IndexedDB no startup)
    hydrate: (initialRounds: Round[]) => {
      buffer.clear();
      for (const r of initialRounds) {
        buffer.push(r);
      }
      set({
        rounds: buffer.toArray(),
        totalRoundsProcessed: initialRounds.length
      });
    },

    clear: () => {
      buffer.clear();
      set({ rounds: [], totalRoundsProcessed: 0 });
    }
  };
}

export const gameStore = createGameStore();
