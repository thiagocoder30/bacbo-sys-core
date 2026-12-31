<script lang="ts">
  import { gameStore } from '../stores/gameStore';
  import type { Round } from '../../core/entities/Round';

  export let compact: boolean = false;
  let showAllModal = false;

  $: rounds = $gameStore.rounds;
  // Modo compacto: igual ao placar do cassino (6 linhas, coluna a coluna, 12 colunas).
  $: visibleRounds = compact ? rounds.slice(Math.max(0, Math.ceil(rounds.length / 6) - 12) * 6) : rounds;

  function getColor(winner: string) {
    if (winner === 'PLAYER') return '#4fa3d1';
    if (winner === 'BANKER') return '#d14f4f';
    return '#4caf50';
  }

  function formatBeadLabel(round: Round): string {
    if (round.isQuick()) {
      return round.getWinner() === 'PLAYER' ? 'P' : (round.getWinner() === 'BANKER' ? 'B' : 'T');
    }
    return String(round.getWinner() === 'BANKER' ? round.getBankerSum().getValue() : round.getPlayerSum().getValue());
  }

  function formatBeadTitle(round: Round): string {
    if (round.isQuick()) {
      return `[${round.getOrigin()} | 1-Toque] ${round.getWinner()}`;
    }
    return `[${round.getOrigin()} | Exato] P:${round.getPlayerSum().getValue()} B:${round.getBankerSum().getValue()}`;
  }
</script>

<div class="roadmap-container {compact ? 'compact-mode' : ''}">
  <div class="roadmap-header">
    <h3>{compact ? `ÚLTIMAS ${visibleRounds.length} DE ${rounds.length} RODADAS` : 'Bead Plate (Últimas Rodadas)'}</h3>
    {#if compact && rounds.length > visibleRounds.length}
      <button class="expand-btn" on:click={() => showAllModal = true}>VER TODAS ({rounds.length})</button>
    {:else}
      <span class="legend">P/B/T = 1-Toque • Nº = Soma</span>
    {/if}
  </div>

  <div class="bead-plate {compact ? 'compact-grid' : ''}">
    {#each visibleRounds as round}
      <div
        class="bead {compact ? 'small-bead' : ''} {round.getOrigin() === 'WARMUP' ? 'warmup-bead' : ''}"
        style="background-color: {getColor(round.getWinner())}"
        title={formatBeadTitle(round)}
      >
        <span class="score">{formatBeadLabel(round)}</span>
      </div>
    {/each}

    {#if rounds.length === 0}
      <p class="empty-state">Nenhuma rodada registrada nesta sessão.</p>
    {/if}
  </div>
</div>

{#if showAllModal}
  <!-- svelte-ignore a11y-click-events-have-key-events -->
  <!-- svelte-ignore a11y-no-static-element-interactions -->
  <div class="modal-backdrop" on:click|self={() => showAllModal = false}>
    <div class="modal-card">
      <div class="modal-header">
        <h3>HISTÓRICO COMPLETO ({rounds.length} RODADAS)</h3>
        <button class="close-btn" on:click={() => showAllModal = false}>✕</button>
      </div>
      <div class="bead-plate full-scroll">
        {#each rounds as round}
          <div
            class="bead {round.getOrigin() === 'WARMUP' ? 'warmup-bead' : ''}"
            style="background-color: {getColor(round.getWinner())}"
            title={formatBeadTitle(round)}
          >
            <span class="score">{formatBeadLabel(round)}</span>
          </div>
        {/each}
      </div>
    </div>
  </div>
{/if}

<style>
  .roadmap-container { background: #18181b; border: 1px solid #27272a; padding: 10px; border-radius: 8px; color: white; }
  .roadmap-container.compact-mode { padding: 6px 8px; }
  .roadmap-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
  h3 { margin: 0; font-size: 12px; color: #a1a1aa; text-transform: uppercase; letter-spacing: 0.4px; }
  .legend { font-size: 12px; color: #71717a; font-family: monospace; }
  .expand-btn { background: #27272a; color: #e4e4e7; border: 1px solid #3f3f46; border-radius: 4px; padding: 2px 7px; font-size: 12px; font-weight: 800; cursor: pointer; }

  .bead-plate { display: flex; flex-wrap: wrap; gap: 5px; min-height: 36px; align-content: flex-start; }
  .bead-plate.compact-grid { display: grid; grid-template-columns: repeat(9, 1fr); gap: 4px; min-height: 24px; }
  .bead { width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 12px; color: white; box-shadow: inset 0px 0px 4px rgba(0,0,0,0.5); }
  .bead.small-bead { width: 24px; height: 24px; font-size: 12px; margin: 0 auto; }
  .warmup-bead { opacity: 0.68; border: 1px dashed rgba(255, 255, 255, 0.7); }
  .empty-state { color: #71717a; font-style: italic; font-size: 12px; margin: 2px 0; grid-column: 1 / -1; }

  .modal-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.8); display: flex; align-items: center; justify-content: center; padding: 12px; z-index: 50; }
  .modal-card { width: 100%; max-width: 460px; max-height: 82vh; overflow-y: auto; background: #18181b; border: 1px solid #3f3f46; border-radius: 10px; padding: 12px; }
  .modal-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
  .modal-header h3 { font-size: 12px; color: #e4e4e7; }
  .close-btn { background: #27272a; color: #a1a1aa; border: none; border-radius: 4px; padding: 4px 8px; cursor: pointer; font-weight: bold; }
  .full-scroll { max-height: 65vh; overflow-y: auto; }
  .bead-plate.compact-grid {
    display: grid;
    grid-template-rows: repeat(6, 24px);
    grid-template-columns: none;
    grid-auto-flow: column;
    grid-auto-columns: 24px;
    gap: 3px;
    justify-content: center;
    max-height: none;
    overflow: hidden;
  }
  .compact-grid .bead.small-bead { width: 24px; height: 24px; margin: 0; }
</style>
