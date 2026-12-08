<script lang="ts">
  import { onMount } from 'svelte';
  import { BacBoOrchestrator, type AnalysisPayload } from '../../application/BacBoOrchestrator';
  import { PaperCampaignUseCase } from '../../application/paper-trading/PaperCampaignUseCase';
  import { IndexedDBSessionRepository } from '../../infrastructure/database/IndexedDBSessionRepository';
  import { gameStore } from '../stores/gameStore';
  import type { Round, WinnerState } from '../../core/entities/Round';
  import type { SessionConfig } from '../../core/entities/Session';
  import InputPad from '../components/InputPad.svelte';
  import Roadmap from '../components/Roadmap.svelte';
  import WarmupPad from '../components/WarmupPad.svelte';
  import PaperTrading from '../components/PaperTrading.svelte';

  const orchestrator = new BacBoOrchestrator();
  const campaign = new PaperCampaignUseCase(1000);
  const sessionRepo = new IndexedDBSessionRepository();

  let lastAnalysis: AnalysisPayload | null = null;
  let sessionStatus = campaign.getStatus();
  let sessionConfig = campaign.getConfig();
  let paperBalance = campaign.getBalance();
  let sessionMetrics = campaign.getMetrics();
  let paperActiveBet = campaign.getActiveBet();
  let sessionLedger = campaign.getLedger();

  $: isWarmedUp = $gameStore.isWarmedUp;
  $: liveRoundsCount = $gameStore.rounds.filter(r => r.isLive()).length;
  $: warmupRoundsCount = $gameStore.rounds.length - liveRoundsCount;
  $: lastError = $gameStore.lastError;
  function computeRecommendedStake(_bal: number, _cfg: SessionConfig, analysis: AnalysisPayload | null): number {
    return campaign.calculateRecommendedStake(analysis);
  }
  $: recommendedStake = computeRecommendedStake(paperBalance, sessionConfig, lastAnalysis);

  $: if (!isWarmedUp) lastAnalysis = null;

  function syncSessionState(persist: boolean = true) {
    sessionStatus = campaign.getStatus();
    sessionConfig = campaign.getConfig();
    paperBalance = campaign.getBalance();
    sessionMetrics = campaign.getMetrics();
    paperActiveBet = campaign.getActiveBet();
    sessionLedger = campaign.getLedger();
    if (persist) {
      void sessionRepo.saveActiveSession(campaign.toSnapshot());
    }
  }

  onMount(async () => {
    const [wasWarmedUp, savedSessionRes] = await Promise.all([
      gameStore.loadFromStorage(),
      sessionRepo.loadActiveSession()
    ]);

    if (savedSessionRes.isSuccess() && savedSessionRes.value) {
      campaign.restoreFromSnapshot(savedSessionRes.value);
      syncSessionState(false);
    }

    if (wasWarmedUp && gameStore.getRounds().length > 0) {
      lastAnalysis = orchestrator.analyze(gameStore.getRounds());
    }
  });

  $: if (isWarmedUp && $gameStore.rounds.length > 0 && !lastAnalysis) {
    lastAnalysis = orchestrator.analyze($gameStore.rounds);
  }

  function handleRoundProcessed(event: CustomEvent<{ analysis: AnalysisPayload; round?: Round }>) {
    lastAnalysis = event.detail.analysis;
    if (event.detail.round) {
      campaign.reconcileRound(event.detail.round);
      syncSessionState(true);
    }
  }

  function handlePlaceBet(target: WinnerState, amount: number, source: string) {
    if (campaign.placeBet(target, amount, undefined, source)) {
      syncSessionState(true);
    }
  }

  function handleCancelBet() {
    if (campaign.cancelActiveBet()) {
      syncSessionState(true);
    }
  }

  function handleCloseSession() {
    if (confirm('Encerrar e arquivar a sessão atual?')) {
      campaign.closeSession();
      void sessionRepo.archiveSession(campaign.toSnapshot());
      syncSessionState(true);
    }
  }

  function handleStartNewSession(newConfig: SessionConfig) {
    if (campaign.getLedger().length > 0) {
      void sessionRepo.archiveSession(campaign.toSnapshot());
    }
    campaign.startNewSession(newConfig);
    syncSessionState(true);
  }

  function forceReset() {
    if (confirm('Deseja zerar o histórico da mesa e reiniciar a sessão?')) {
      gameStore.clear();
      lastAnalysis = null;
      campaign.startNewSession(sessionConfig);
      syncSessionState(true);
    }
  }
</script>

<main class="app-container">
  <header>
    <div class="logo-area">
      <h1>BACBO<span>.SYS</span></h1>
      <span class="version-pill">v2.2</span>
    </div>
    <div class="status-bar">
      <div class="telemetry-pill">
        <span class="pill-label">AMOSTRA</span>
        <span class="pill-value">{liveRoundsCount}L / {warmupRoundsCount}W</span>
      </div>
      <div class="telemetry-pill">
        <span class="pill-label">REGIME</span>
        <span class="pill-value {lastAnalysis?.streak?.isChoppy ? 'warn' : 'ok'}">
          {lastAnalysis?.streak?.regime === 'CHOP' ? 'PING-PONG' : (lastAnalysis?.streak?.regime === 'TREND' ? 'TENDÊNCIA' : 'EQUILÍBRIO')}
        </span>
      </div>
      <button class="reset-btn" on:click={forceReset}>🔄 RESET</button>
    </div>
  </header>

  {#if lastError}
    <div class="error-banner">{lastError}</div>
  {/if}

  {#if !isWarmedUp}
    <WarmupPad />
    <Roadmap />
  {:else}
    <div class="grid-layout">
      <section class="input-section">
        <InputPad {orchestrator} on:roundProcessed={handleRoundProcessed} />

        <div class="signals-panel-enterprise">
          <div class="panel-header">
            <h3>CÉREBROS MATEMÁTICOS (TELEMETRIA)</h3>
            <div class="pulse-indicator {lastAnalysis ? 'active' : ''}"></div>
          </div>

          <div class="telemetry-grid">
            <div class="telemetry-card">
              <span class="t-label">Momentum (EWMA / Z-Score)</span>
              {#if lastAnalysis?.momentum && lastAnalysis.momentum.dominant !== 'NEUTRAL'}
                <strong class="t-value {lastAnalysis.momentum.isActionable ? 'highlight-momentum' : 'muted'}">
                  {lastAnalysis.momentum.dominant} (EWMA {lastAnalysis.momentum.ewmaDelta.toFixed(2)} | {lastAnalysis.momentum.zScore.toFixed(2)}σ)
                </strong>
                <small class="t-sub">Fluxo: {lastAnalysis.momentum.flowConfirmed ? 'Confirmado ✓' : 'Contrário ✗'}</small>
              {:else}
                <span class="t-value muted">Neutro (0.00)</span>
                <small class="t-sub">Equilíbrio térmico</small>
              {/if}
            </div>

            <div class="telemetry-card">
              <span class="t-label">Exaustão & Entropia</span>
              {#if lastAnalysis?.streak && lastAnalysis.streak.dominant !== 'NONE'}
                <strong class="t-value {lastAnalysis.streak.isExhausted || lastAnalysis.streak.isChoppy ? 'highlight-risk' : 'muted'}">
                  {lastAnalysis.streak.consecutiveCount}x {lastAnalysis.streak.dominant} {lastAnalysis.streak.isExhausted ? '(EXAUSTÃO)' : ''}
                </strong>
                <small class="t-sub">Alternância (Chop): {(lastAnalysis.streak.chopRate * 100).toFixed(0)}%</small>
              {:else}
                <span class="t-value muted">0x</span>
                <small class="t-sub">Sem repetições</small>
              {/if}
            </div>

            <div class="telemetry-card full-width">
              <span class="t-label">Pressão de Empate (Distribuição de Poisson)</span>
              {#if lastAnalysis?.tie}
                <div class="tie-dual-row">
                  <div class="tie-col">
                    <span class="tie-mini-label">Seca Global (Alvo: 9 rds)</span>
                    <div class="tie-progress">
                      <div class="progress-bar"><div class="progress-fill" style="width: {Math.min(lastAnalysis.tie.globalPoissonConfidence * 100, 100)}%"></div></div>
                      <strong class="t-value {lastAnalysis.tie.globalTieDelay >= 18 ? 'highlight-tie' : 'muted'}">
                        {lastAnalysis.tie.globalTieDelay}r ({(lastAnalysis.tie.globalPoissonConfidence * 100).toFixed(0)}%)
                      </strong>
                    </div>
                  </div>
                  <div class="tie-col">
                    <span class="tie-mini-label">Elite 25:1/88:1 (Alvo: 130 rds)</span>
                    <div class="tie-progress">
                      <div class="progress-bar"><div class="progress-fill" style="width: {Math.min(lastAnalysis.tie.poissonConfidence * 100, 100)}%"></div></div>
                      <strong class="t-value {lastAnalysis.tie.urgency >= 1.35 ? 'highlight-tie' : 'muted'}">
                        {lastAnalysis.tie.roundsSinceLast}r ({(lastAnalysis.tie.poissonConfidence * 100).toFixed(0)}%)
                      </strong>
                    </div>
                  </div>
                </div>
              {:else}
                <span class="t-value muted">Calculando distribuição...</span>
              {/if}
            </div>
          </div>

          <div class="signal-decision">
            {#if lastAnalysis}
              <div class="alert {
                lastAnalysis.verdict.status === 'ENTER_PLAYER' ? 'player-alert' :
                lastAnalysis.verdict.status === 'ENTER_BANKER' ? 'banker-alert' :
                lastAnalysis.verdict.status === 'ENTER_TIE' ? 'tie-alert' :
                lastAnalysis.verdict.status.startsWith('BLOCKED') ? 'risk-alert' : 'neutral-alert'
              }">
                <div class="verdict-headline">{lastAnalysis.verdict.headline}</div>
                <div class="verdict-subtext">{lastAnalysis.verdict.subtext}</div>
                {#if lastAnalysis.tieAdvisory && lastAnalysis.verdict.status !== 'ENTER_TIE'}
                  <div class="tie-advisory-note">ℹ️ {lastAnalysis.tieAdvisory}</div>
                {/if}
              </div>
            {:else}
              <div class="alert neutral-alert">Aguardando calibração...</div>
            {/if}
          </div>
        </div>

        <PaperTrading
          status={sessionStatus}
          config={sessionConfig}
          balance={paperBalance}
          metrics={sessionMetrics}
          activeBet={paperActiveBet}
          ledger={sessionLedger}
          {recommendedStake}
          signalStatus={lastAnalysis?.verdict.status ?? 'WAIT_NEUTRAL'}
          onPlaceBet={handlePlaceBet}
          onCancelBet={handleCancelBet}
          onCloseSession={handleCloseSession}
          onStartNewSession={handleStartNewSession}
        />
      </section>
      <section class="roadmap-section"><Roadmap /></section>
    </div>
  {/if}
</main>

<style>
  :global(body) { margin: 0; padding: 0; font-family: -apple-system, sans-serif; background-color: #09090b; color: #e4e4e7; touch-action: manipulation; }
  .app-container { max-width: 1200px; margin: 0 auto; padding: 10px; }
  header { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #27272a; padding-bottom: 10px; margin-bottom: 12px; }
  .logo-area { display: flex; align-items: center; gap: 8px; }
  .logo-area h1 { margin: 0; font-size: 19px; font-weight: 800; color: #fff; }
  .logo-area h1 span { color: #22c55e; }
  .version-pill { background: rgba(34, 197, 94, 0.15); color: #22c55e; border: 1px solid rgba(34, 197, 94, 0.4); font-size: 9px; font-weight: 800; padding: 2px 6px; border-radius: 4px; }
  .status-bar { display: flex; gap: 6px; align-items: center; }
  .telemetry-pill { display: flex; flex-direction: column; align-items: flex-end; background: #18181b; padding: 4px 8px; border-radius: 6px; border: 1px solid #27272a; }
  .pill-label { font-size: 8px; color: #71717a; font-weight: 700; }
  .pill-value { font-size: 11px; font-weight: 800; color: #e4e4e7; font-family: monospace; }
  .pill-value.warn { color: #f59e0b; } .pill-value.ok { color: #22c55e; }
  .reset-btn { background: #18181b; color: #a1a1aa; border: 1px solid #3f3f46; padding: 8px 10px; border-radius: 6px; font-size: 11px; font-weight: bold; cursor: pointer; }
  .error-banner { background: rgba(239, 68, 68, 0.15); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.4); padding: 8px 10px; border-radius: 6px; font-size: 11px; margin-bottom: 12px; text-align: center; font-family: monospace; }
  .grid-layout { display: flex; flex-direction: column; gap: 12px; }
  .signals-panel-enterprise { background: #18181b; border: 1px solid #27272a; border-radius: 10px; padding: 12px; margin-top: 12px; }
  .panel-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
  .panel-header h3 { margin: 0; font-size: 10px; font-weight: 800; color: #a1a1aa; letter-spacing: 0.5px; }
  .pulse-indicator { width: 8px; height: 8px; border-radius: 50%; background: #3f3f46; }
  .pulse-indicator.active { background: #22c55e; box-shadow: 0 0 8px #22c55e; }
  .telemetry-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 10px; }
  .full-width { grid-column: 1 / -1; }
  .telemetry-card { background: #09090b; border: 1px solid #27272a; border-radius: 6px; padding: 8px; display: flex; flex-direction: column; gap: 3px; }
  .t-label { font-size: 9px; color: #71717a; text-transform: uppercase; font-weight: 700; }
  .t-value { font-size: 12px; font-family: monospace; }
  .t-sub { font-size: 10px; color: #71717a; font-family: monospace; }
  .muted { color: #a1a1aa; } .highlight-momentum { color: #f59e0b; } .highlight-risk { color: #ef4444; } .highlight-tie { color: #22c55e; }
  .tie-dual-row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 2px; }
  .tie-col { display: flex; flex-direction: column; gap: 3px; }
  .tie-mini-label { font-size: 9px; color: #71717a; }
  .tie-progress { display: flex; align-items: center; gap: 6px; }
  .progress-bar { flex: 1; height: 4px; background: #27272a; border-radius: 2px; overflow: hidden; }
  .progress-fill { height: 100%; background: #22c55e; transition: width 0.3s; }
  .signal-decision { border-top: 1px solid #27272a; padding-top: 10px; }
  .alert { padding: 10px; border-radius: 6px; text-align: center; display: flex; flex-direction: column; gap: 3px; }
  .verdict-headline { font-size: 12px; font-weight: 800; letter-spacing: 0.5px; }
  .verdict-subtext { font-size: 10px; opacity: 0.85; font-family: monospace; }
  .tie-advisory-note { margin-top: 4px; padding-top: 4px; border-top: 1px dashed rgba(255, 255, 255, 0.15); font-size: 9px; color: #86efac; font-family: monospace; }
  .player-alert { background: rgba(56, 189, 248, 0.15); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.4); }
  .banker-alert { background: rgba(248, 113, 113, 0.15); color: #f87171; border: 1px solid rgba(248, 113, 113, 0.4); }
  .tie-alert { background: rgba(34, 197, 94, 0.15); color: #22c55e; border: 1px solid rgba(34, 197, 94, 0.4); }
  .risk-alert { background: rgba(239, 68, 68, 0.15); color: #ef4444; border: 1px solid rgba(239, 68, 68, 0.4); }
  .neutral-alert { color: #a1a1aa; border: 1px dashed #3f3f46; }
</style>
