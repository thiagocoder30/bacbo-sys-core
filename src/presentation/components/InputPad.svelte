<script lang="ts">
  import { RoundSum } from '../../core/value-objects/RoundSum';
  import { Round, type TieMultiplier, type WinnerState } from '../../core/entities/Round';
  import { gameStore } from '../stores/gameStore';
  import { createEventDispatcher } from 'svelte';

  const dispatch = createEventDispatcher<{
    roundProcessed: { round?: Round; undoneId?: string };
  }>();

  let pSum: number | null = null;
  let bSum: number | null = null;
  let showExactModal = false;
  let showTieMultBar = false;
  let lastSubmitTime = 0;
  let errorMsg: string | null = null;
  const validSums = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const tieMultipliers: TieMultiplier[] = [4, 6, 10, 25, 88];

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
    showTieMultBar = false;
    errorMsg = null;
  }

  function submitTieMultiplier(mult: TieMultiplier) {
    const now = Date.now();
    if (now - lastSubmitTime < 150) return;
    lastSubmitTime = now;

    const round = Round.createTieWithMultiplier(createRoundId(now), mult, now, 'LIVE');
    gameStore.addRound(round);
    dispatch('roundProcessed', { round });
    showTieMultBar = false;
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
      showExactModal = false;
    } catch (e: unknown) {
      errorMsg = e instanceof Error ? e.message : 'Erro ao processar rodada.';
    } finally {
      pSum = null;
      bSum = null;
    }
  }

  function undoLastRound() {
    if (!hasRounds) return;
    const undoneId = $gameStore.rounds[$gameStore.rounds.length - 1]?.getId();
    gameStore.undoLastRound();
    dispatch('roundProcessed', { undoneId });
  }
</script>

{#if showTieMultBar}
  <div class="tie-mult-bar">
    <span class="tm-label">TIE:</span>
    {#each tieMultipliers as mult}
      <button class="tm-btn {mult >= 10 ? 'high' : ''}" on:click={() => submitTieMultiplier(mult)}>
        {mult}x
      </button>
    {/each}
    <button class="tm-close" on:click={() => showTieMultBar = false}>✕</button>
  </div>
{:else}
  <div class="cockpit-input-bar">
    <button class="q-btn player" on:click={() => submitQuick('PLAYER')}>
      <span class="q-main">+ PLAYER</span>
      <span class="q-sub">1-Toque</span>
    </button>

    <button class="q-btn tie" on:click={() => showTieMultBar = true}>
      <span class="q-main">+ TIE</span>
      <span class="q-sub">4x–88x</span>
    </button>

    <button class="q-btn banker" on:click={() => submitQuick('BANKER')}>
      <span class="q-main">+ BANKER</span>
      <span class="q-sub">1-Toque</span>
    </button>

    <div class="q-tools">
      <button class="tool-btn" title="Desfazer última rodada" disabled={!hasRounds} on:click={undoLastRound}>↩</button>
      <button class="tool-btn" title="Placar Exato 2–12" on:click={() => showExactModal = true}>🔢</button>
    </div>
  </div>
{/if}

{#if errorMsg}
  <p class="error-msg">{errorMsg}</p>
{/if}

{#if showExactModal}
  <!-- svelte-ignore a11y-click-events-have-key-events -->
  <!-- svelte-ignore a11y-no-static-element-interactions -->
  <div class="modal-backdrop" on:click|self={() => showExactModal = false}>
    <div class="modal-card">
      <div class="modal-header">
        <h3>PLACAR EXATO (2–12)</h3>
        <button class="close-btn" on:click={() => showExactModal = false}>✕</button>
      </div>

      <div class="score-selection">
        <div class="side player-side">
          <div class="side-header">
            <h4>PLAYER</h4>
            <span class="selection-badge {pSum !== null ? 'active-p' : ''}">{pSum !== null ? pSum : '-'}</span>
          </div>
          <div class="grid">
            {#each validSums as val}
              <button class="num-btn {pSum === val ? 'selected-p' : ''}" on:click={() => pSum = val}>{val}</button>
            {/each}
          </div>
        </div>

        <div class="side banker-side">
          <div class="side-header">
            <h4>BANKER</h4>
            <span class="selection-badge {bSum !== null ? 'active-b' : ''}">{bSum !== null ? bSum : '-'}</span>
          </div>
          <div class="grid">
            {#each validSums as val}
              <button class="num-btn {bSum === val ? 'selected-b' : ''}" on:click={() => bSum = val}>{val}</button>
            {/each}
          </div>
        </div>
      </div>

      <button class="submit-exact-btn" disabled={pSum === null || bSum === null} on:click={submitRound}>
        INJETAR PLACAR EXATO
      </button>
    </div>
  </div>
{/if}

<style>
  .cockpit-input-bar {
    display: grid;
    grid-template-columns: 1fr 0.72fr 1fr 48px;
    gap: 6px;
    background: #18181b;
    border: 1px solid #27272a;
    border-radius: 8px;
    padding: 6px;
  }
  .q-btn {
    padding: 14px 4px;
    border-radius: 6px;
    font-weight: 800;
    cursor: pointer;
    border: 1px solid transparent;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1px;
    touch-action: manipulation;
  }
  .q-btn:active { transform: scale(0.97); }
  .q-main { font-size: 13px; letter-spacing: 0.3px; }
  .q-sub { font-size: 12px; font-weight: 600; opacity: 0.75; font-family: monospace; }
  .q-btn.player { background: rgba(56, 189, 248, 0.18); color: #38bdf8; border-color: rgba(56, 189, 248, 0.5); }
  .q-btn.tie { background: rgba(34, 197, 94, 0.18); color: #22c55e; border-color: rgba(34, 197, 94, 0.5); }
  .q-btn.banker { background: rgba(248, 113, 113, 0.18); color: #f87171; border-color: rgba(248, 113, 113, 0.5); }

  .tie-mult-bar {
    display: grid;
    grid-template-columns: auto repeat(5, 1fr) 34px;
    align-items: center;
    gap: 5px;
    background: #18181b;
    border: 1px solid rgba(34, 197, 94, 0.5);
    border-radius: 8px;
    padding: 6px;
    min-height: 44px;
  }
  .tm-label { font-size: 12px; font-weight: 800; color: #22c55e; font-family: monospace; padding-left: 2px; }
  .tm-btn {
    height: 38px;
    background: rgba(34, 197, 94, 0.18);
    color: #22c55e;
    border: 1px solid rgba(34, 197, 94, 0.45);
    border-radius: 6px;
    font-weight: 800;
    font-size: 12px;
    font-family: monospace;
    cursor: pointer;
  }
  .tm-btn.high {
    background: rgba(245, 158, 11, 0.2);
    color: #fbbf24;
    border-color: rgba(245, 158, 11, 0.5);
  }
  .tm-close {
    height: 38px;
    background: #27272a;
    color: #a1a1aa;
    border: none;
    border-radius: 6px;
    font-weight: bold;
    cursor: pointer;
  }

  .q-tools { display: flex; flex-direction: column; gap: 12px; border-left: 1px solid #3f3f46; padding-left: 6px; }
  .tool-btn {
    flex: 1;
    background: #27272a;
    color: #e4e4e7;
    border: 1px solid #3f3f46;
    border-radius: 5px;
    font-size: 12px;
    font-weight: 800;
    cursor: pointer;
    padding: 0;
    touch-action: manipulation;
  }
  .tool-btn:disabled { opacity: 0.35; cursor: not-allowed; }
  .error-msg { color: #f87171; font-size: 12px; margin: 2px 0 0 0; text-align: center; }

  .modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.78);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 12px;
    z-index: 50;
  }
  .modal-card {
    width: 100%;
    max-width: 440px;
    background: #18181b;
    border: 1px solid #3f3f46;
    border-radius: 10px;
    padding: 12px;
  }
  .modal-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 10px;
  }
  .modal-header h3 { margin: 0; font-size: 12px; color: #e4e4e7; letter-spacing: 0.5px; }
  .close-btn { background: #27272a; color: #a1a1aa; border: none; border-radius: 4px; padding: 4px 8px; cursor: pointer; font-weight: bold; }

  .score-selection { display: flex; gap: 8px; margin-bottom: 10px; }
  .side { flex: 1; background: #09090b; border: 1px solid #27272a; border-radius: 8px; padding: 8px; }
  .side-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; padding-bottom: 4px; border-bottom: 1px solid #27272a; }
  h4 { margin: 0; font-size: 12px; font-weight: 700; }
  .player-side h4 { color: #38bdf8; } .banker-side h4 { color: #f87171; }
  .selection-badge { background: #27272a; color: #a1a1aa; padding: 1px 7px; border-radius: 10px; font-size: 12px; font-weight: bold; font-family: monospace; }
  .active-p { background: rgba(56, 189, 248, 0.2); color: #38bdf8; }
  .active-b { background: rgba(248, 113, 113, 0.2); color: #f87171; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; }
  .num-btn { background: #27272a; color: #e4e4e7; border: none; padding: 8px 0; border-radius: 4px; font-weight: 600; font-size: 13px; cursor: pointer; }
  .selected-p { background: #0284c7 !important; color: #fff; }
  .selected-b { background: #dc2626 !important; color: #fff; }
  .submit-exact-btn { width: 100%; padding: 10px; background: #22c55e; color: #000; border: none; border-radius: 6px; font-weight: 800; font-size: 12px; cursor: pointer; }
  .submit-exact-btn:disabled { background: #27272a; color: #52525b; cursor: not-allowed; }
</style>
