<script lang="ts">
  import { BacBoOrchestrator, AnalysisPayload } from '../../application/BacBoOrchestrator';
  import InputPad from '../components/InputPad.svelte';
  import Roadmap from '../components/Roadmap.svelte';
  
  // Inicializa o Orquestrador com banca virtual de 1000 unidades
  const orchestrator = new BacBoOrchestrator(1000);
  
  // Estado local para exibir o último alerta das Engines
  let lastAnalysis: AnalysisPayload | null = null;
  
  // Puxa o saldo virtual do orquestrador
  $: paperBalance = orchestrator.getPaperBalance();

  function handleRoundProcessed(event: CustomEvent<{ analysis: AnalysisPayload }>) {
    lastAnalysis = event.detail.analysis;
    // Força re-renderização do saldo virtual
    paperBalance = orchestrator.getPaperBalance();
  }
</script>

<main class="app-container">
  <header>
    <h1>BACBO.SYS <span>CORE</span></h1>
    <div class="status-bar">
      <span class="mode-badge">PAPER ONLY</span>
      <span class="balance">Caixa Virtual: U$ {paperBalance.toFixed(2)}</span>
    </div>
  </header>

  <div class="grid-layout">
    <!-- Esquerda/Cima: Inserção de Dados -->
    <section class="input-section">
      <InputPad {orchestrator} on:roundProcessed={handleRoundProcessed} />
      
      <!-- Painel de Sinais das Engines -->
      <div class="signals-panel">
        <h3>Radar Estocástico</h3>
        
        {#if !lastAnalysis}
          <p class="waiting">Aguardando dados da mesa...</p>
        {:else}
          <div class="signal-box">
            {#if lastAnalysis.tie && lastAnalysis.tie.urgency >= 1.0}
              <div class="alert tie-alert">
                🔥 ALERTA DE CAUDA LONGA (Empate {lastAnalysis.tie.payoutOdds}:1)
                <br><small>Atraso de {lastAnalysis.tie.roundsSinceLast} rodadas. Maduro para entrada.</small>
              </div>
            {/if}

            {#if lastAnalysis.momentum && lastAnalysis.momentum.delta > 2.0}
              <div class="alert momentum-alert">
                ⚡ MOMENTUM: {lastAnalysis.momentum.dominant}
                <br><small>Vantagem de Força: {lastAnalysis.momentum.delta.toFixed(2)} pontos</small>
              </div>
            {/if}
            
            {#if lastAnalysis.streak && lastAnalysis.streak.exhaustionRisk > 0.8}
              <div class="alert risk-alert">
                ⚠️ RISCO DE QUEBRA: {lastAnalysis.streak.dominant}
                <br><small>Sequência esticada ({lastAnalysis.streak.consecutiveCount}x). Risco: {(lastAnalysis.streak.exhaustionRisk * 100).toFixed(0)}%</small>
              </div>
            {/if}

            {#if !lastAnalysis.tie && !lastAnalysis.momentum && !lastAnalysis.streak}
              <p class="neutral">Mesa estável. Sem padrões acionáveis.</p>
            {/if}
          </div>
        {/if}
      </div>
    </section>

    <!-- Direita/Baixo: Gráficos e Histórico -->
    <section class="roadmap-section">
      <Roadmap />
    </section>
  </div>
</main>

<style>
  :global(body) {
    margin: 0;
    padding: 0;
    font-family: 'Courier New', Courier, monospace;
    background-color: #121212;
    color: #e0e0e0;
  }

  .app-container {
    max-width: 1200px;
    margin: 0 auto;
    padding: 20px;
  }

  header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 2px solid #333;
    padding-bottom: 10px;
    margin-bottom: 20px;
  }

  h1 {
    margin: 0;
    font-size: 24px;
    color: #fff;
  }

  h1 span {
    color: #4caf50;
  }

  .status-bar {
    display: flex;
    gap: 15px;
    align-items: center;
  }

  .mode-badge {
    background: #d32f2f;
    color: white;
    padding: 4px 8px;
    border-radius: 4px;
    font-size: 12px;
    font-weight: bold;
    letter-spacing: 1px;
  }

  .balance {
    font-size: 18px;
    font-weight: bold;
    color: #4caf50;
  }

  .grid-layout {
    display: grid;
    grid-template-columns: 350px 1fr;
    gap: 20px;
  }

  @media (max-width: 768px) {
    .grid-layout {
      grid-template-columns: 1fr;
    }
  }

  .signals-panel {
    margin-top: 20px;
    background: #1e1e1e;
    padding: 15px;
    border-radius: 8px;
  }

  .signals-panel h3 {
    margin-top: 0;
    font-size: 14px;
    color: #aaa;
    text-transform: uppercase;
  }

  .alert {
    padding: 10px;
    margin-bottom: 10px;
    border-radius: 4px;
    font-weight: bold;
    font-size: 14px;
  }

  .tie-alert { background: #4caf50; color: #000; }
  .momentum-alert { background: #ff9800; color: #000; }
  .risk-alert { background: #f44336; color: #fff; }
  
  .waiting, .neutral {
    color: #666;
    font-style: italic;
    font-size: 14px;
  }
</style>
