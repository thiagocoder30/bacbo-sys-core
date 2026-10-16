<script lang="ts">
  import { RoundSum } from '../../core/value-objects/RoundSum';
  import { Round } from '../../core/entities/Round';
  import { BacBoOrchestrator } from '../../application/BacBoOrchestrator';
  import { createEventDispatcher } from 'svelte';

  export let orchestrator: BacBoOrchestrator;
  const dispatch = createEventDispatcher();

  let pSum: number | null = null;
  let bSum: number | null = null;

  const validSums = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

  function submitRound() {
    if (pSum === null || bSum === null) return;
    try {
      const playerSum = RoundSum.create(pSum);
      const bankerSum = RoundSum.create(bSum);
      const round = Round.create(`r_${Date.now()}`, playerSum, bankerSum);
      
      const analysis = orchestrator.processNewRound(round);
      
      pSum = null; bSum = null;
      dispatch('roundProcessed', { analysis });
    } catch (e) { console.error(e); }
  }
</script>

<div class="input-pad">
  <div class="score-selection">
    <div class="side player">
      <h3>PLAYER {pSum !== null ? `(${pSum})` : ''}</h3>
      <div class="grid">
        {#each validSums as val}
          <button class="num-btn {pSum === val ? 'selected-p' : ''}" on:click={() => pSum = val}>{val}</button>
        {/each}
      </div>
    </div>

    <div class="side banker">
      <h3>BANKER {bSum !== null ? `(${bSum})` : ''}</h3>
      <div class="grid">
        {#each validSums as val}
          <button class="num-btn {bSum === val ? 'selected-b' : ''}" on:click={() => bSum = val}>{val}</button>
        {/each}
      </div>
    </div>
  </div>

  <button class="submit-btn" disabled={pSum === null || bSum === null} on:click={submitRound}>
    INJETAR RODADA
  </button>
</div>

<style>
  .input-pad { background: #1e1e1e; padding: 15px; border-radius: 8px; color: white; display: flex; flex-direction: column; gap: 15px; }
  .score-selection { display: flex; gap: 15px; }
  @media (max-width: 600px) { .score-selection { flex-direction: column; } }
  .side { flex: 1; background: #2a2a2a; padding: 10px; border-radius: 6px; }
  .player h3 { color: #4fa3d1; margin: 0 0 10px 0; text-align: center; }
  .banker h3 { color: #d14f4f; margin: 0 0 10px 0; text-align: center; }
  
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
  
  .num-btn { 
    background: #333; color: white; border: none; padding: 12px 0; 
    border-radius: 4px; font-weight: bold; font-size: 16px; cursor: pointer;
  }
  .num-btn:active { opacity: 0.7; }
  .selected-p { background: #4fa3d1; color: #000; }
  .selected-b { background: #d14f4f; color: #000; }
  
  .submit-btn { padding: 15px; background: #4caf50; color: white; border: none; border-radius: 4px; font-weight: bold; font-size: 16px; cursor: pointer; }
  .submit-btn:disabled { background: #555; color: #888; }
</style>
