<script lang="ts">
  import { Dice } from '../../core/value-objects/Dice';
  import { RoundSum } from '../../core/value-objects/RoundSum';
  import { Round } from '../../core/entities/Round';
  import { BacBoOrchestrator } from '../../application/BacBoOrchestrator';
  import { createEventDispatcher } from 'svelte';

  export let orchestrator: BacBoOrchestrator;
  const dispatch = createEventDispatcher();

  let p1: number | null = null; let p2: number | null = null;
  let b1: number | null = null; let b2: number | null = null;
  let warmupRounds: Round[] = [];

  function addWarmupRound() {
    if (p1 === null || p2 === null || b1 === null || b2 === null) return;
    try {
      const pSum = RoundSum.create(Dice.create(p1), Dice.create(p2));
      const bSum = RoundSum.create(Dice.create(b1), Dice.create(b2));
      warmupRounds = [...warmupRounds, Round.create(`w_${Date.now()}`, pSum, bSum)];
      p1 = null; p2 = null; b1 = null; b2 = null;
    } catch (e) { console.error("Erro no Warmup:", e); }
  }

  function finishWarmup() {
    if (warmupRounds.length > 0) orchestrator.syncHistory(warmupRounds);
    dispatch('warmupComplete');
  }
</script>

<div class="warmup-container">
  <h2>Sincronização da Mesa</h2>
  <p>Insira os últimos resultados visíveis para hidratar os motores sem afetar o saldo virtual.</p>
  
  <div class="warmup-status">Rodadas em Buffer: <strong>{warmupRounds.length}</strong></div>

  <div class="input-pad">
    <div class="side player">
      <h3>Player</h3>
      <select bind:value={p1}><option value={null}>D1</option>{#each [1,2,3,4,5,6] as v}<option value={v}>{v}</option>{/each}</select>
      <select bind:value={p2}><option value={null}>D2</option>{#each [1,2,3,4,5,6] as v}<option value={v}>{v}</option>{/each}</select>
    </div>
    <div class="side banker">
      <h3>Banker</h3>
      <select bind:value={b1}><option value={null}>D1</option>{#each [1,2,3,4,5,6] as v}<option value={v}>{v}</option>{/each}</select>
      <select bind:value={b2}><option value={null}>D2</option>{#each [1,2,3,4,5,6] as v}<option value={v}>{v}</option>{/each}</select>
    </div>
  </div>

  <div class="actions">
    <button class="add-btn" disabled={p1 === null || p2 === null || b1 === null || b2 === null} on:click={addWarmupRound}>+ ADD</button>
    <button class="finish-btn" on:click={finishWarmup}>INICIAR RADAR ({warmupRounds.length} rds)</button>
  </div>
</div>

<style>
  .warmup-container { background: #1e1e1e; padding: 20px; border-radius: 8px; color: white; border: 2px dashed #4fa3d1; }
  h2 { margin-top: 0; color: #4fa3d1; } p { color: #aaa; font-size: 14px; }
  .warmup-status { background: #333; padding: 10px; border-radius: 4px; margin-bottom: 20px; text-align: center; }
  .input-pad { display: flex; flex-direction: column; gap: 1rem; background: #2a2a2a; padding: 15px; border-radius: 8px; margin-bottom: 20px; }
  .side { display: flex; justify-content: space-between; align-items: center; }
  .player h3 { color: #4fa3d1; margin: 0; } .banker h3 { color: #d14f4f; margin: 0; }
  select { padding: 10px; background: #444; color: white; border: 1px solid #666; border-radius: 4px; font-size: 16px; margin-left: 5px; }
  .actions { display: flex; flex-direction: column; gap: 10px; }
  button { padding: 15px; border: none; border-radius: 4px; font-weight: bold; font-size: 14px; cursor: pointer; }
  .add-btn { background: #555; color: white; } .add-btn:disabled { opacity: 0.5; cursor: not-allowed; }
  .finish-btn { background: #4caf50; color: white; }
</style>
