<script lang="ts">
  import { RoundSum } from '../../core/value-objects/RoundSum';
  import { Round } from '../../core/entities/Round';
  import { BacBoOrchestrator } from '../../application/BacBoOrchestrator';
  import { createEventDispatcher } from 'svelte';

  export let orchestrator: BacBoOrchestrator;
  const dispatch = createEventDispatcher();

  let pSum: number | null = null;
  let bSum: number | null = null;
  let warmupRounds: Round[] = [];

  const validSums = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

  function addWarmupRound() {
    if (pSum === null || bSum === null) return;
    try {
      const round = Round.create(`w_${Date.now()}`, RoundSum.create(pSum), RoundSum.create(bSum));
      warmupRounds = [...warmupRounds, round];
      pSum = null; bSum = null;
    } catch (e) { console.error(e); }
  }

  function finishWarmup() {
    if (warmupRounds.length > 0) orchestrator.syncHistory(warmupRounds);
    dispatch('warmupComplete');
  }
</script>

<div class="warmup-container">
  <h2>Warmup Ao Vivo (Alvo: 10 a 15 rodadas)</h2>
  <div class="warmup-status">Rodadas Inseridas: <strong style="color: {warmupRounds.length >= 10 ? '#4caf50' : '#ff9800'}">{warmupRounds.length}</strong></div>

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

  <div class="actions">
    <button class="add-btn" disabled={pSum === null || bSum === null} on:click={addWarmupRound}>+ ADICIONAR AO BUFFER</button>
    <button class="finish-btn" on:click={finishWarmup}>INICIAR RADAR</button>
  </div>
</div>

<style>
  .warmup-container { background: #1e1e1e; padding: 15px; border-radius: 8px; color: white; border: 2px dashed #4fa3d1; margin-bottom: 20px;}
  h2 { margin-top: 0; color: #4fa3d1; font-size: 18px; text-align: center;}
  .warmup-status { background: #333; padding: 10px; border-radius: 4px; margin-bottom: 15px; text-align: center; font-size: 16px; }
  .score-selection { display: flex; gap: 15px; margin-bottom: 15px; }
  @media (max-width: 600px) { .score-selection { flex-direction: column; } }
  .side { flex: 1; background: #2a2a2a; padding: 10px; border-radius: 6px; }
  .player h3 { color: #4fa3d1; margin: 0 0 10px 0; text-align: center; font-size: 14px;}
  .banker h3 { color: #d14f4f; margin: 0 0 10px 0; text-align: center; font-size: 14px;}
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
  .num-btn { background: #444; color: white; border: none; padding: 12px 0; border-radius: 4px; font-weight: bold; font-size: 16px; cursor: pointer; }
  .selected-p { background: #4fa3d1; color: #000; } .selected-b { background: #d14f4f; color: #000; }
  .actions { display: flex; flex-direction: column; gap: 10px; }
  button { padding: 15px; border: none; border-radius: 4px; font-weight: bold; font-size: 14px; cursor: pointer; }
  .add-btn { background: #555; color: white; } .add-btn:disabled { opacity: 0.5; }
  .finish-btn { background: #4caf50; color: white; }
</style>
