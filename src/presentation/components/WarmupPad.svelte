<script lang="ts">
  import { RoundSum } from '../../core/value-objects/RoundSum';
  import { Round, type WinnerState } from '../../core/entities/Round';
  import { gameStore, MIN_SAMPLE_SIZE } from '../stores/gameStore';

  let pSum: number | null = null;
  let bSum: number | null = null;
  let showExactGrid = false;
  let sequenceInput = '';
  let errorMsg: string | null = null;
  const validSums = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

  $: warmupRounds = $gameStore.rounds;

  function createWarmupId(now: number, idx: number = 0): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `w_${crypto.randomUUID()}`;
    }
    return `w_${now}_${idx}_${Math.random().toString(36).slice(2, 9)}`;
  }

  function addQuickWarmup(winner: WinnerState) {
    const now = Date.now();
    gameStore.addRound(Round.createQuick(createWarmupId(now), winner, now, 'WARMUP'));
    errorMsg = null;
  }

  function importSequence() {
    const tokens = sequenceInput
      .toUpperCase()
      .replace(/[^PBT]/g, '')
      .split('');

    if (tokens.length === 0) {
      errorMsg = 'Digite ou cole letras P, B ou T (ex.: P B P P B B T).';
      return;
    }

    const baseNow = Date.now();
    tokens.forEach((tok, idx) => {
      const winner: WinnerState = tok === 'P' ? 'PLAYER' : (tok === 'B' ? 'BANKER' : 'TIE');
      gameStore.addRound(Round.createQuick(createWarmupId(baseNow, idx), winner, baseNow + idx, 'WARMUP'));
    });

    sequenceInput = '';
    errorMsg = null;
  }

  function addExactWarmupRound() {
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
    <h2>CALIBRAÇÃO RÁPIDA DA MESA</h2>
    <span class="warmup-badge {warmupRounds.length >= MIN_SAMPLE_SIZE ? 'ready' : 'pending'}">
      {warmupRounds.length}/{MIN_SAMPLE_SIZE}+ RDS
    </span>
  </div>

  <!-- 1-TOQUE RÁPIDO -->
  <div class="quick-strip">
    <button class="quick-btn player" on:click={() => addQuickWarmup('PLAYER')}>+ PLAYER</button>
    <button class="quick-btn tie" on:click={() => addQuickWarmup('TIE')}>+ TIE</button>
    <button class="quick-btn banker" on:click={() => addQuickWarmup('BANKER')}>+ BANKER</button>
  </div>

  <!-- IMPORTADOR DE PLACAR EM LOTE -->
  <div class="batch-row">
    <input
      type="text"
      bind:value={sequenceInput}
      placeholder="Colar histórico (ex: P B P P B B T P)..."
      on:keydown={(e) => e.key === 'Enter' && importSequence()}
    />
    <button class="import-btn" on:click={importSequence}>IMPORTAR</button>
  </div>

  <p style="font-size: 13px; color: #a1a1aa; margin: 6px 0;">
    Do placar do cassino, leia cada coluna de cima para baixo, da esquerda para a direita. A rodada mais antiga vem primeiro.
  </p>

  <button class="toggle-exact-btn" on:click={() => showExactGrid = !showExactGrid}>
    {showExactGrid ? '▲ Ocultar Somas Exatas (2–12)' : '🔢 Inserir Somas Exatas (Opcional)'}
  </button>

  {#if showExactGrid}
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
    <button class="submit-btn-enterprise add-exact-btn" disabled={pSum === null || bSum === null} on:click={addExactWarmupRound}>+ INSERIR SOMA EXATA</button>
  {/if}

  <div class="action-row">
    <button class="undo-btn" disabled={warmupRounds.length === 0} on:click={undoLastWarmup}>↩ DESFAZER</button>
    <button
      class="submit-btn-enterprise start-btn"
      disabled={warmupRounds.length < MIN_SAMPLE_SIZE}
      on:click={finishWarmup}
    >ATIVAR RADAR ({warmupRounds.length})</button>
  </div>

  {#if errorMsg}
    <p class="error-msg">{errorMsg}</p>
  {/if}
</div>

<style>
  .input-pad-enterprise { background: #18181b; border: 1px solid #27272a; border-radius: 10px; padding: 12px; margin-bottom: 12px; }
  .warmup-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; padding-bottom: 8px; border-bottom: 1px dashed #3f3f46; }
  .warmup-header h2 { margin: 0; font-size: 12px; color: #e4e4e7; letter-spacing: 0.5px; }
  .warmup-badge { padding: 4px 8px; border-radius: 12px; font-size: 12px; font-weight: bold; }
  .pending { background: rgba(245, 158, 11, 0.2); color: #f59e0b; border: 1px solid rgba(245, 158, 11, 0.5); }
  .ready { background: rgba(34, 197, 94, 0.2); color: #22c55e; border: 1px solid rgba(34, 197, 94, 0.5); }

  .quick-strip { display: grid; grid-template-columns: 1fr 0.75fr 1fr; gap: 8px; margin-bottom: 10px; }
  .quick-btn { padding: 14px 6px; border-radius: 8px; font-weight: 800; font-size: 13px; cursor: pointer; border: 1px solid transparent; touch-action: manipulation; }
  .quick-btn:active { transform: scale(0.97); }
  .quick-btn.player { background: rgba(56, 189, 248, 0.18); color: #38bdf8; border-color: rgba(56, 189, 248, 0.5); }
  .quick-btn.tie { background: rgba(34, 197, 94, 0.18); color: #22c55e; border-color: rgba(34, 197, 94, 0.5); }
  .quick-btn.banker { background: rgba(248, 113, 113, 0.18); color: #f87171; border-color: rgba(248, 113, 113, 0.5); }

  .batch-row { display: flex; gap: 6px; margin-bottom: 8px; }
  .batch-row input { flex: 1; background: #09090b; color: #fff; border: 1px solid #3f3f46; border-radius: 6px; padding: 8px 10px; font-size: 12px; font-family: monospace; }
  .import-btn { background: #27272a; color: #e4e4e7; border: 1px solid #3f3f46; border-radius: 6px; padding: 0 12px; font-weight: 800; font-size: 12px; cursor: pointer; }

  .toggle-exact-btn { width: 100%; background: transparent; color: #a1a1aa; border: 1px dashed #3f3f46; border-radius: 6px; padding: 6px; font-size: 12px; font-weight: 700; cursor: pointer; margin-bottom: 10px; }

  .score-selection { display: flex; flex-direction: row; gap: 10px; margin-bottom: 8px; }
  .side { flex: 1; background: #09090b; border: 1px solid #27272a; border-radius: 8px; padding: 8px; }
  .side-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; padding-bottom: 6px; border-bottom: 1px solid #27272a; }
  h3 { margin: 0; font-size: 12px; font-weight: 700; }
  .player-side h3 { color: #38bdf8; } .banker-side h3 { color: #f87171; }
  .selection-badge { background: #27272a; color: #a1a1aa; padding: 2px 8px; border-radius: 12px; font-size: 12px; font-weight: bold; font-family: monospace; }
  .active-p { background: rgba(56, 189, 248, 0.2); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.5); }
  .active-b { background: rgba(248, 113, 113, 0.2); color: #f87171; border: 1px solid rgba(248, 113, 113, 0.5); }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; }
  .num-btn { background: #27272a; color: #e4e4e7; border: 1px solid transparent; padding: 9px 0; border-radius: 4px; font-weight: 600; font-size: 14px; cursor: pointer; user-select: none; }
  .selected-p { background: #0284c7 !important; color: #fff; }
  .selected-b { background: #dc2626 !important; color: #fff; }

  .action-row { display: flex; gap: 8px; }
  .submit-btn-enterprise { padding: 12px; border: none; border-radius: 6px; font-weight: 800; font-size: 12px; cursor: pointer; }
  .add-exact-btn { width: 100%; background: #3f3f46; color: #fff; margin-bottom: 8px; }
  .add-exact-btn:disabled { background: #27272a; color: #52525b; }
  .undo-btn { flex: 1; background: #3f3f46; color: #e4e4e7; border: none; border-radius: 6px; font-weight: bold; font-size: 12px; cursor: pointer; }
  .undo-btn:disabled { background: #27272a; color: #52525b; opacity: 0.5; }
  .start-btn { flex: 2; background: #22c55e; color: #000; }
  .start-btn:disabled { background: #27272a; color: #52525b; cursor: not-allowed; }
  .error-msg { color: #f87171; font-size: 12px; margin: 8px 0 0 0; text-align: center; }
</style>
