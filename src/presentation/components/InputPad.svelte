<script lang="ts">
  import { RoundSum } from '../../core/value-objects/RoundSum';
  import { Round } from '../../core/entities/Round';
  import { BacBoOrchestrator } from '../../application/BacBoOrchestrator';
  import { gameStore } from '../stores/gameStore';
  import { createEventDispatcher } from 'svelte';

  export let orchestrator: BacBoOrchestrator;
  const dispatch = createEventDispatcher();

  let pSum: number | null = null;
  let bSum: number | null = null;
  let lastSubmitTime = 0;
  let errorMsg: string | null = null;
  const validSums = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

  $: hasRounds = $gameStore.rounds.length > 0;

  function createRoundId(now: number): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `r_${crypto.randomUUID()}`;
    }
    return `r_${now}_${Math.random().toString(36).slice(2, 9)}`;
  }

  function submitRound() {
    if (pSum === null || bSum === null) return;
    const now = Date.now();
    if (now - lastSubmitTime < 150) return;
    lastSubmitTime = now;

    try {
      const round = Round.create(createRoundId(now), RoundSum.create(pSum), RoundSum.create(bSum), now, 'LIVE');
      const updatedRounds = gameStore.addRound(round);
      const analysis = orchestrator.analyze(updatedRounds);
      dispatch('roundProcessed', { analysis, round });
      errorMsg = null;
    } catch (e: unknown) {
      errorMsg = e instanceof Error ? e.message : 'Erro ao processar rodada.';
    } finally {
      pSum = null;
      bSum = null;
    }
  }

  function undoLastRound() {
    if (!hasRounds) return;
    const updatedRounds = gameStore.undoLastRound();
    const analysis = orchestrator.analyze(updatedRounds);
    dispatch('roundProcessed', { analysis });
  }
</script>

<div class="input-pad-enterprise">
  <div class="score-selection">
    <div class="side player-side">
      <div class="side-header">
        <h3>PLAYER</h3>
        <span class="selection-badge {pSum !== null ? 'active-p' : ''}">{pSum !== null ? pSum : '-'}</span>
      </div>
      <div class="grid">
        {#each validSums as val}<button class="num-btn {pSum === val ? 'selected-p' : ''}" on:click={() => pSum = val}>{val}</button>{/each}
      </div>
    </div>
    <div class="side banker-side">
      <div class="side-header">
        <h3>BANKER</h3>
        <span class="selection-badge {bSum !== null ? 'active-b' : ''}">{bSum !== null ? bSum : '-'}</span>
      </div>
      <div class="grid">
        {#each validSums as val}<button class="num-btn {bSum === val ? 'selected-b' : ''}" on:click={() => bSum = val}>{val}</button>{/each}
      </div>
    </div>
  </div>

  <div class="action-row">
    <button class="undo-btn" disabled={!hasRounds} on:click={undoLastRound}>↩ DESFAZER</button>
    <button class="submit-btn-enterprise" disabled={pSum === null || bSum === null} on:click={submitRound}>INJETAR DADOS</button>
  </div>

  {#if errorMsg}
    <p class="error-msg">{errorMsg}</p>
  {/if}
</div>

<style>
  .input-pad-enterprise { background: #18181b; border: 1px solid #27272a; border-radius: 10px; padding: 12px; }
  .score-selection { display: flex; flex-direction: row; gap: 10px; margin-bottom: 12px; }
  .side { flex: 1; background: #09090b; border: 1px solid #27272a; border-radius: 8px; padding: 8px; }
  .side-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; padding-bottom: 8px; border-bottom: 1px solid #27272a; }
  h3 { margin: 0; font-size: 11px; font-weight: 700; letter-spacing: 1px; }
  .player-side h3 { color: #38bdf8; } .banker-side h3 { color: #f87171; }
  .selection-badge { background: #27272a; color: #a1a1aa; padding: 2px 8px; border-radius: 12px; font-size: 12px; font-weight: bold; font-family: monospace; }
  .active-p { background: rgba(56, 189, 248, 0.2); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.5); }
  .active-b { background: rgba(248, 113, 113, 0.2); color: #f87171; border: 1px solid rgba(248, 113, 113, 0.5); }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; }
  .num-btn { background: #27272a; color: #e4e4e7; border: 1px solid transparent; padding: 10px 0; border-radius: 4px; font-weight: 600; font-size: 15px; cursor: pointer; user-select: none; touch-action: manipulation; }
  .num-btn:active { transform: scale(0.95); }
  .selected-p { background: #0284c7 !important; color: #fff; }
  .selected-b { background: #dc2626 !important; color: #fff; }
  .action-row { display: flex; gap: 8px; }
  .submit-btn-enterprise { flex: 3; padding: 12px; background: #22c55e; color: #000; border: none; border-radius: 6px; font-weight: 800; font-size: 13px; cursor: pointer; }
  .submit-btn-enterprise:disabled { background: #27272a; color: #52525b; cursor: not-allowed; }
  .undo-btn { flex: 1; background: #3f3f46; color: #fff; border: none; border-radius: 6px; font-weight: bold; font-size: 11px; cursor: pointer; }
  .undo-btn:disabled { background: #27272a; color: #52525b; cursor: not-allowed; opacity: 0.5; }
  .error-msg { color: #f87171; font-size: 11px; margin: 8px 0 0 0; text-align: center; }
</style>
