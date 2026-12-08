<script lang="ts">
  import { gameStore } from '../stores/gameStore';
  import type { Round } from '../../core/entities/Round';

  $: rounds = $gameStore.rounds;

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

<div class="roadmap-container">
  <div class="roadmap-header">
    <h3>Bead Plate (Últimas Rodadas)</h3>
    <span class="legend">P/B/T = 1-Toque • Número = Soma Exata</span>
  </div>
  <div class="bead-plate">
    {#each rounds as round}
      <div
        class="bead {round.getOrigin() === 'WARMUP' ? 'warmup-bead' : ''}"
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

<style>
  .roadmap-container { background: #18181b; border: 1px solid #27272a; padding: 12px; border-radius: 10px; color: white; }
  .roadmap-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
  h3 { margin: 0; font-size: 11px; color: #a1a1aa; text-transform: uppercase; letter-spacing: 0.5px; }
  .legend { font-size: 9px; color: #71717a; font-family: monospace; }
  .bead-plate { display: flex; flex-wrap: wrap; gap: 5px; min-height: 44px; align-content: flex-start; }
  .bead { width: 30px; height: 30px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 13px; color: white; box-shadow: inset 0px 0px 4px rgba(0,0,0,0.5); cursor: default; }
  .warmup-bead { opacity: 0.65; border: 1px dashed rgba(255, 255, 255, 0.7); }
  .empty-state { color: #71717a; font-style: italic; font-size: 12px; margin: 4px 0; }
</style>
