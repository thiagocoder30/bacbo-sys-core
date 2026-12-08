<script lang="ts">
  import { RoundSum } from '../../core/value-objects/RoundSum';
  import { Round, type WinnerState } from '../../core/entities/Round';
  import { gameStore } from '../stores/gameStore';
  import { createEventDispatcher } from 'svelte';

  const dispatch = createEventDispatcher<{
    roundProcessed: { round?: Round };
  }>();

  let pSum: number | null = null;
  let bSum: number | null = null;
  let showExactGrid = false;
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

  function submitQuick(winner: WinnerState) {
    const now = Date.now();
    if (now - lastSubmitTime < 150) return;
    lastSubmitTime = now;

    const round = Round.createQuick(createRoundId(now), winner, now, 'LIVE');
    gameStore.addRound(round);
    dispatch('roundProcessed', { round });
    errorMsg = null;
  }

  function submitRound() {
    if (pSum === null || bSum === null) return;
    const now = Date.now();
    if (now - lastSubmitTime < 150) return;
    lastSubmitTime = now;

    try {
      const round = Round.create(createRoundId(now), RoundSum.create(pSum), RoundSum.create(bSum), now, 'LIVE');
      gameStore.addRound(round);
      dispatch('roundProcessed', { round });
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
    gameStore.undoLastRound();
    dispatch('roundProcessed', {});
  }
</script>

<div class="input-pad-enterprise">
  <div class="quick-header">
    <span>ENTRADA RÁPIDA (1-TOQUE)</span>
    <button class="undo-mini-btn" disabled={!hasRounds} on:click={undoLastRound}>↩ DESFAZER</button>
  </div>

  <div class="quick-strip">
    <button class="quick-btn player" on:click={() => submitQuick('PLAYER')}>
      PLAYER
      <small>1-Toque</small>
    </button>
    <button class="quick-btn tie" on:click={() => submitQuick('TIE')}>
      TIE
      <small>4:1+</small>
    </button>
    <button class="quick-btn banker" on:click={() => submitQuick('BANKER')}>
      BANKER
      <small>1-Toque</small>
    </button>
  </div>

  <button class="toggle-exact-btn" on:click={() => showExactGrid = !showExactGrid}>
    {showExactGrid ? '▲ Ocultar Placar Exato (2–12)' : '🔢 Placar Exato 2–12 (Opcional / Tie 6:1–88:1)'}
  </button>

  {#if showExactGrid}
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

    <button class="submit-btn-enterprise" disabled={pSum === null || bSum === null} on:click={submitRound}>
      INJETAR PLACAR EXATO
    </button>
  {/if}

  {#if errorMsg}
    <p class="error-msg">{errorMsg}</p>
  {/if}
</div>

<style>
  .input-pad-enterprise { background: #18181b; border: 1px solid #27272a; border-radius: 10px; padding: 12px; }
  .quick-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
  .quick-header span { font-size: 10px; font-weight: 800; color: #a1a1aa; letter-spacing: 0.5px; }
  .undo-mini-btn { background: #27272a; color: #e4e4e7; border: 1px solid #3f3f46; border-radius: 4px; padding: 4px 8px; font-size: 10px; font-weight: 700; cursor: pointer; }
  .undo-mini-btn:disabled { opacity: 0.4; cursor: not-allowed; }

  .quick-strip { display: grid; grid-template-columns: 1fr 0.72fr 1fr; gap: 8px; margin-bottom: 8px; }
  .quick-btn { padding: 14px 6px; border-radius: 8px; font-weight: 800; font-size: 14px; cursor: pointer; border: 1px solid transparent; display: flex; flex-direction: column; align-items: center; gap: 2px; touch-action: manipulation; }
  .quick-btn small { font-size: 9px; font-weight: 600; opacity: 0.75; font-family: monospace; }
  .quick-btn:active { transform: scale(0.97); }
  .quick-btn.player { background: rgba(56, 189, 248, 0.18); color: #38bdf8; border-color: rgba(56, 189, 248, 0.5); }
  .quick-btn.tie { background: rgba(34, 197, 94, 0.18); color: #22c55e; border-color: rgba(34, 197, 94, 0.5); }
  .quick-btn.banker { background: rgba(248, 113, 113, 0.18); color: #f87171; border-color: rgba(248, 113, 113, 0.5); }

  .toggle-exact-btn { width: 100%; background: transparent; color: #a1a1aa; border: 1px dashed #3f3f46; border-radius: 6px; padding: 6px; font-size: 10px; font-weight: 700; cursor: pointer; }

  .score-selection { display: flex; flex-direction: row; gap: 10px; margin-top: 10px; margin-bottom: 10px; }
  .side { flex: 1; background: #09090b; border: 1px solid #27272a; border-radius: 8px; padding: 8px; }
  .side-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; padding-bottom: 6px; border-bottom: 1px solid #27272a; }
  h3 { margin: 0; font-size: 11px; font-weight: 700; letter-spacing: 1px; }
  .player-side h3 { color: #38bdf8; } .banker-side h3 { color: #f87171; }
  .selection-badge { background: #27272a; color: #a1a1aa; padding: 2px 8px; border-radius: 12px; font-size: 12px; font-weight: bold; font-family: monospace; }
  .active-p { background: rgba(56, 189, 248, 0.2); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.5); }
  .active-b { background: rgba(248, 113, 113, 0.2); color: #f87171; border: 1px solid rgba(248, 113, 113, 0.5); }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; }
  .num-btn { background: #27272a; color: #e4e4e7; border: 1px solid transparent; padding: 9px 0; border-radius: 4px; font-weight: 600; font-size: 14px; cursor: pointer; user-select: none; touch-action: manipulation; }
  .num-btn:active { transform: scale(0.95); }
  .selected-p { background: #0284c7 !important; color: #fff; }
  .selected-b { background: #dc2626 !important; color: #fff; }
  .submit-btn-enterprise { width: 100%; padding: 11px; background: #22c55e; color: #000; border: none; border-radius: 6px; font-weight: 800; font-size: 12px; cursor: pointer; }
  .submit-btn-enterprise:disabled { background: #27272a; color: #52525b; cursor: not-allowed; }
  .error-msg { color: #f87171; font-size: 11px; margin: 8px 0 0 0; text-align: center; }
</style>
