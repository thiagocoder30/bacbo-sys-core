<script lang="ts">
  import { RoundSum } from '../../core/value-objects/RoundSum';
  import { Round } from '../../core/entities/Round';
  import { gameStore, MIN_SAMPLE_SIZE } from '../stores/gameStore';

  let pSum: number | null = null;
  let bSum: number | null = null;
  let errorMsg: string | null = null;
  const validSums = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

  $: warmupRounds = $gameStore.rounds;

  function createWarmupId(now: number): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `w_${crypto.randomUUID()}`;
    }
    return `w_${now}_${Math.random().toString(36).slice(2, 9)}`;
  }

  function addWarmupRound() {
    if (pSum === null || bSum === null) return;
    try {
      const now = Date.now();
      gameStore.addRound(
        Round.create(createWarmupId(now), RoundSum.create(pSum), RoundSum.create(bSum), now, 'WARMUP')
      );
      errorMsg = null;
    } catch (e: unknown) {
      errorMsg = e instanceof Error ? e.message : 'Erro ao inserir rodada.';
    } finally {
      pSum = null;
      bSum = null;
    }
  }

  function undoLastWarmup() {
    if (warmupRounds.length > 0) gameStore.undoLastRound();
  }

  function finishWarmup() {
    const ok = gameStore.setWarmedUp(true);
    if (!ok) {
      errorMsg = `Calibração requer mínimo ${MIN_SAMPLE_SIZE} rodadas (atual: ${warmupRounds.length}).`;
    }
  }
</script>

<div class="input-pad-enterprise warmup-container">
  <div class="warmup-header">
    <h2>CALIBRAÇÃO DE MESA (WARMUP)</h2>
    <span class="warmup-badge {warmupRounds.length >= MIN_SAMPLE_SIZE ? 'ready' : 'pending'}">
      {warmupRounds.length}/{MIN_SAMPLE_SIZE}+ RDS
    </span>
  </div>

  <div class="score-selection">
    <div class="side player-side">
      <div class="side-header"><h3>PLAYER</h3><span class="selection-badge {pSum !== null ? 'active-p' : ''}">{pSum !== null ? pSum : '-'}</span></div>
      <div class="grid">{#each validSums as val}<button class="num-btn {pSum === val ? 'selected-p' : ''}" on:click={() => pSum = val}>{val}</button>{/each}</div>
    </div>
    <div class="side banker-side">
      <div class="side-header"><h3>BANKER</h3><span class="selection-badge {bSum !== null ? 'active-b' : ''}">{bSum !== null ? bSum : '-'}</span></div>
      <div class="grid">{#each validSums as val}<button class="num-btn {bSum === val ? 'selected-b' : ''}" on:click={() => bSum = val}>{val}</button>{/each}</div>
    </div>
  </div>

  <div class="action-row">
    <button class="undo-btn" disabled={warmupRounds.length === 0} on:click={undoLastWarmup}>↩</button>
    <button class="submit-btn-enterprise add-btn" disabled={pSum === null || bSum === null} on:click={addWarmupRound}>+ INSERIR NO BUFFER</button>
  </div>
  <button
    class="submit-btn-enterprise start-btn"
    disabled={warmupRounds.length < MIN_SAMPLE_SIZE}
    on:click={finishWarmup}
  >ATIVAR RADAR</button>

  {#if errorMsg}
    <p class="error-msg">{errorMsg}</p>
  {/if}
</div>

<style>
  .input-pad-enterprise { background: #18181b; border: 1px solid #27272a; border-radius: 10px; padding: 12px; margin-bottom: 15px; }
  .warmup-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; padding-bottom: 10px; border-bottom: 1px dashed #3f3f46; }
  .warmup-header h2 { margin: 0; font-size: 12px; color: #e4e4e7; letter-spacing: 0.5px; }
  .warmup-badge { padding: 4px 8px; border-radius: 12px; font-size: 11px; font-weight: bold; }
  .pending { background: rgba(245, 158, 11, 0.2); color: #f59e0b; border: 1px solid rgba(245, 158, 11, 0.5); }
  .ready { background: rgba(34, 197, 94, 0.2); color: #22c55e; border: 1px solid rgba(34, 197, 94, 0.5); }
  .score-selection { display: flex; flex-direction: row; gap: 10px; margin-bottom: 12px; }
  .side { flex: 1; background: #09090b; border: 1px solid #27272a; border-radius: 8px; padding: 8px; }
  .side-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; padding-bottom: 8px; border-bottom: 1px solid #27272a; }
  h3 { margin: 0; font-size: 11px; font-weight: 700; }
  .player-side h3 { color: #38bdf8; } .banker-side h3 { color: #f87171; }
  .selection-badge { background: #27272a; color: #a1a1aa; padding: 2px 8px; border-radius: 12px; font-size: 12px; font-weight: bold; font-family: monospace; }
  .active-p { background: rgba(56, 189, 248, 0.2); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.5); }
  .active-b { background: rgba(248, 113, 113, 0.2); color: #f87171; border: 1px solid rgba(248, 113, 113, 0.5); }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; }
  .num-btn { background: #27272a; color: #e4e4e7; border: 1px solid transparent; padding: 10px 0; border-radius: 4px; font-weight: 600; font-size: 15px; cursor: pointer; user-select: none; }
  .selected-p { background: #0284c7 !important; color: #fff; }
  .selected-b { background: #dc2626 !important; color: #fff; }
  .action-row { display: flex; gap: 8px; margin-bottom: 8px; }
  .submit-btn-enterprise { padding: 12px; border: none; border-radius: 6px; font-weight: 800; font-size: 13px; cursor: pointer; }
  .add-btn { flex: 3; background: #3f3f46; color: #fff; }
  .add-btn:disabled { background: #27272a; color: #52525b; }
  .undo-btn { flex: 1; background: #7f1d1d; color: #fca5a5; border: none; border-radius: 6px; font-weight: bold; cursor: pointer; }
  .undo-btn:disabled { background: #27272a; color: #52525b; opacity: 0.5; }
  .start-btn { width: 100%; background: #22c55e; color: #000; }
  .start-btn:disabled { background: #27272a; color: #52525b; cursor: not-allowed; }
  .error-msg { color: #f87171; font-size: 11px; margin: 8px 0 0 0; text-align: center; }
</style>
