<script lang="ts">
  import { gameStore } from '../stores/gameStore';
  
  // Reatividade em Svelte: o '$' assina automaticamente a store
  $: rounds = $gameStore.rounds;

  function getColor(winner: string) {
    if (winner === 'PLAYER') return '#4fa3d1'; // Azul Baccarat
    if (winner === 'BANKER') return '#d14f4f'; // Vermelho Baccarat
    return '#4caf50'; // Verde Empate
  }
</script>

<div class="roadmap-container">
  <h3>Bead Plate (Últimas Rodadas)</h3>
  <div class="bead-plate">
    {#each rounds as round}
      <div 
        class="bead" 
        style="background-color: {getColor(round.getWinner())}"
        title="P:{round.getPlayerSum().getValue()} B:{round.getBankerSum().getValue()}"
      >
        <span class="score">
          {round.getWinner() === 'PLAYER' ? round.getPlayerSum().getValue() : round.getWinner() === 'BANKER' ? round.getBankerSum().getValue() : 'T'}
        </span>
      </div>
    {/each}
    
    {#if rounds.length === 0}
      <p class="empty-state">Nenhuma rodada registrada nesta sessão.</p>
    {/if}
  </div>
</div>

<style>
  .roadmap-container {
    background: #1e1e1e;
    padding: 1rem;
    border-radius: 8px;
    color: white;
  }
  
  h3 {
    margin-top: 0;
    font-size: 14px;
    color: #aaa;
    text-transform: uppercase;
  }

  .bead-plate {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    min-height: 50px;
    align-content: flex-start;
  }

  .bead {
    width: 30px;
    height: 30px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: bold;
    font-size: 14px;
    color: white;
    box-shadow: inset 0px 0px 4px rgba(0,0,0,0.5);
    cursor: default;
  }

  .empty-state {
    color: #666;
    font-style: italic;
    font-size: 14px;
  }
</style>
