import { writable } from 'svelte/store';
import { RingBuffer } from '../../infrastructure/memory/RingBuffer';
import { Round } from '../../core/entities/Round';

const MAX_ROUNDS_IN_MEMORY = 200;

export interface GameState {
  rounds: Round[];
  totalRoundsProcessed: number;
}

const buffer = new RingBuffer<Round>(MAX_ROUNDS_IN_MEMORY);

function createGameStore() {
  const { subscribe, set, update } = writable<GameState>({
    rounds: [],
    totalRoundsProcessed: 0
  });

  return {
    subscribe,
    addRound: (round: Round) => {
      buffer.push(round);
      update(state => ({
        rounds: buffer.toArray(),
        totalRoundsProcessed: state.totalRoundsProcessed + 1
      }));
    },
    hydrate: (initialRounds: Round[]) => {
      buffer.clear();
      for (const r of initialRounds) buffer.push(r);
      set({ rounds: buffer.toArray(), totalRoundsProcessed: initialRounds.length });
    },
    clear: () => {
      buffer.clear();
      set({ rounds: [], totalRoundsProcessed: 0 });
    },
    getSnapshotSize: () => buffer.getSize()
  };
}

export const gameStore = createGameStore();
