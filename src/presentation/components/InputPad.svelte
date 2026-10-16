<script lang="ts">
  import { Dice } from '../../core/value-objects/Dice';
  import { RoundSum } from '../../core/value-objects/RoundSum';
  import { Round } from '../../core/entities/Round';
  import { BacBoOrchestrator } from '../../application/BacBoOrchestrator';
  import { createEventDispatcher } from 'svelte';

  const dispatch = createEventDispatcher();
  
  export let orchestrator: BacBoOrchestrator;

  let p1: number | null = null;
  let p2: number | null = null;
  let b1: number | null = null;
  let b2: number | null = null;

  function submitRound() {
    if (p1 === null || p2 === null || b1 === null || b2 === null) return;

    try {
      const playerDice1 = Dice.create(p1);
      const playerDice2 = Dice.create(p2);
      const bankerDice1 = Dice.create(b1);
      const bankerDice2 = Dice.create(b2);

      const pSum = RoundSum.create(playerDice1, playerDice2);
      const bSum = RoundSum.create(bankerDice1, bankerDice2);

      const round = Round.create(`r_${Date.now()}`, pSum, bSum);
      
      const analysis = orchestrator.processNewRound(round);
      
      p1 = null; p2 = null; b1 = null; b2 = null;

      dispatch('roundProcessed', { analysis });

    } catch (e) {
      console.error("Erro de Domínio ao criar rodada:", e);
    }
  }
</script>

<div class="input-pad">
  <div class="side player">
    <h3>Player</h3>
    <div class="dice-inputs">
      <select bind:value={p1}>
        <option value={null}>D1</option>
        {#each [1,2,3,4,5,6] as v} <option value={v}>{v}</option> {/each}
      </select>
      <select bind:value={p2}>
        <option value={null}>D2</option>
        {#each [1,2,3,4,5,6] as v} <option value={v}>{v}</option> {/each}
      </select>
    </div>
  </div>

  <div class="side banker">
    <h3>Banker</h3>
    <div class="dice-inputs">
      <select bind:value={b1}>
        <option value={null}>D1</option>
        {#each [1,2,3,4,5,6] as v} <option value={v}>{v}</option> {/each}
      </select>
      <select bind:value={b2}>
        <option value={null}>D2</option>
        {#each [1,2,3,4,5,6] as v} <option value={v}>{v}</option> {/each}
      </select>
    </div>
  </div>

  <button 
    class="submit-btn" 
    disabled={p1 === null || p2 === null || b1 === null || b2 === null}
    on:click={submitRound}
  >
    REGISTRAR RODADA
  </button>
</div>

<style>
  .input-pad {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    padding: 1rem;
    background: #1e1e1e;
    border-radius: 8px;
    color: white;
  }
  .side {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .player h3 { color: #4fa3d1; margin: 0; }
  .banker h3 { color: #d14f4f; margin: 0; }
  
  .dice-inputs select {
    padding: 10px;
    background: #333;
    color: white;
    border: 1px solid #555;
    border-radius: 4px;
    font-size: 16px;
    margin-left: 5px;
  }
  
  .submit-btn {
    padding: 15px;
    background: #4caf50;
    color: white;
    border: none;
    border-radius: 4px;
    font-weight: bold;
    font-size: 16px;
    margin-top: 10px;
  }
  .submit-btn:disabled {
    background: #555;
    color: #888;
  }
</style>
