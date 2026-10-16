<script lang="ts">
  import { onMount } from 'svelte';
  import { BacBoOrchestrator, type AnalysisPayload } from '../../application/BacBoOrchestrator';
  import { gameStore } from '../stores/gameStore';
  import InputPad from '../components/InputPad.svelte';
  import Roadmap from '../components/Roadmap.svelte';
  import WarmupPad from '../components/WarmupPad.svelte';
  
  const orchestrator = new BacBoOrchestrator(1000);
  let lastAnalysis: AnalysisPayload | null = null;
  let isWarmedUp = false;
  $: paperBalance = orchestrator.getPaperBalance();

  onMount(() => {
    // Ao iniciar o app, tenta recuperar o estado salvo no LocalStorage
    isWarmedUp = gameStore.loadFromStorage();
  });

  function handleRoundProcessed(event: CustomEvent<{ analysis: AnalysisPayload }>) {
    // Se a análise retornar nula para tudo, significa que o Orquestrador forçou um reset (Giro Máximo)
    if (event.detail.analysis.momentum === null && event.detail.analysis.streak === null && event.detail.analysis.tie === null) {
      isWarmedUp = false;
      lastAnalysis = null;
      alert("Janela máxima de rodadas atingida. A mesa precisa ser recalibrada para evitar distorção térmica.");
    } else {
      lastAnalysis = event.detail.analysis;
      paperBalance = orchestrator.getPaperBalance();
    }
  }

  function handleWarmupComplete() { isWarmedUp = true; }
  
  function forceReset() {
    if(confirm("Deseja realmente encerrar a sessão e limpar os dados da mesa?")) {
      gameStore.clear();
      isWarmedUp = false;
      lastAnalysis = null;
    }
  }
</script>

<main class="app-container">
  <header>
    <div class="logo-area">
      <h1>BACBO.SYS <span>CORE</span></h1>
      <button class="reset-btn" on:click={forceReset}>🔄 ENCERRAR</button>
    </div>
    <div class="status-bar">
      <span class="mode-badge">PAPER ONLY</span>
      <span class="balance">Caixa Virtual: U$ {paperBalance.toFixed(2)}</span>
    </div>
  </header>

  {#if !isWarmedUp}
    <WarmupPad {orchestrator} on:warmupComplete={handleWarmupComplete} />
  {:else}
    <div class="grid-layout">
      <section class="input-section">
        <InputPad {orchestrator} on:roundProcessed={handleRoundProcessed} />
        <div class="signals-panel">
          <h3>Radar Estocástico</h3>
          {#if !lastAnalysis}
            <p class="waiting">Aguardando dados da mesa...</p>
          {:else}
            <div class="signal-box">
              {#if lastAnalysis.tie && lastAnalysis.tie.urgency >= 1.5}
                <div class="alert tie-alert">🔥 CAUDA LONGA (Empate 88:1) <br><small>Atraso de {lastAnalysis.tie.roundsSinceLast} rodadas.</small></div>
              {/if}
              {#if lastAnalysis.momentum && lastAnalysis.momentum.delta > 2.0}
                <div class="alert momentum-alert">⚡ MOMENTUM: {lastAnalysis.momentum.dominant} <br><small>Vantagem: {lastAnalysis.momentum.delta.toFixed(2)} pontos</small></div>
              {/if}
              {#if lastAnalysis.streak && lastAnalysis.streak.exhaustionRisk > 0.8}
                <div class="alert risk-alert">⚠️ RISCO DE QUEBRA: {lastAnalysis.streak.dominant} <br><small>Sequência esticada ({lastAnalysis.streak.consecutiveCount}x).</small></div>
              {/if}
              {#if !lastAnalysis.tie && !lastAnalysis.momentum && (!lastAnalysis.streak || lastAnalysis.streak.exhaustionRisk <= 0.8)}
                <p class="neutral">Mesa estável. Sem padrões acionáveis.</p>
              {/if}
            </div>
          {/if}
        </div>
      </section>
      <section class="roadmap-section">
        <Roadmap />
      </section>
    </div>
  {/if}
</main>

<style>
  :global(body) { margin: 0; padding: 0; font-family: 'Courier New', monospace; background-color: #121212; color: #e0e0e0; }
  .app-container { max-width: 1200px; margin: 0 auto; padding: 20px; }
  header { display: flex; flex-direction: column; gap: 10px; border-bottom: 2px solid #333; padding-bottom: 10px; margin-bottom: 20px; }
  .logo-area { display: flex; justify-content: space-between; align-items: center; }
  h1 { margin: 0; font-size: 24px; color: #fff; } h1 span { color: #4caf50; }
  .reset-btn { background: #333; color: white; border: 1px solid #555; padding: 5px 10px; border-radius: 4px; cursor: pointer; font-family: monospace;}
  .status-bar { display: flex; gap: 15px; align-items: center; justify-content: flex-end;}
  .mode-badge { background: #d32f2f; color: white; padding: 4px 8px; border-radius: 4px; font-size: 12px; font-weight: bold; }
  .balance { font-size: 18px; font-weight: bold; color: #4caf50; }
  .grid-layout { display: grid; grid-template-columns: 350px 1fr; gap: 20px; }
  @media (max-width: 768px) { .grid-layout { grid-template-columns: 1fr; } }
  .signals-panel { margin-top: 20px; background: #1e1e1e; padding: 15px; border-radius: 8px; }
  .signals-panel h3 { margin-top: 0; font-size: 14px; color: #aaa; text-transform: uppercase; }
  .alert { padding: 10px; margin-bottom: 10px; border-radius: 4px; font-weight: bold; font-size: 14px; }
  .tie-alert { background: #4caf50; color: #000; } .momentum-alert { background: #ff9800; color: #000; } .risk-alert { background: #f44336; color: #fff; }
  .waiting, .neutral { color: #666; font-style: italic; font-size: 14px; }
</style>
