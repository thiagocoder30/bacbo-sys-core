<script lang="ts">
  import { onMount } from 'svelte';
  import {
    BacBoOrchestrator,
    type AnalysisPayload,
    type RiskProfile
  } from '../../application/BacBoOrchestrator';
  import { PaperCampaignUseCase } from '../../application/paper-trading/PaperCampaignUseCase';
  import { IndexedDBSessionRepository } from '../../infrastructure/database/IndexedDBSessionRepository';
  import { gameStore } from '../stores/gameStore';
  import type { Round, WinnerState } from '../../core/entities/Round';
  import type { SessionConfig } from '../../core/entities/Session';
  import InputPad from '../components/InputPad.svelte';
  import Roadmap from '../components/Roadmap.svelte';
  import WarmupPad from '../components/WarmupPad.svelte';
  import PaperTrading from '../components/PaperTrading.svelte';

  const PROFILE_STORAGE_KEY = '@BacBoCore:profile';
  const orchestrator = new BacBoOrchestrator();
  const campaign = new PaperCampaignUseCase(1000);
  const sessionRepo = new IndexedDBSessionRepository();

  let selectedProfile: RiskProfile = 'MODERATE';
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
  $: recommendedStake = computeRecommendedStake(paperBalance, sessionConfig, lastAnalysis);

  $: if (!isWarmedUp) lastAnalysis = null;

  function computeRecommendedStake(_bal: number, _cfg: SessionConfig, analysis: AnalysisPayload | null): number {
    return campaign.calculateRecommendedStake(analysis);
  }

  function runAnalysis(rounds: readonly Round[]) {
    if (rounds.length === 0) {
      lastAnalysis = null;
      return;
    }
    const cd = campaign.getCooldownStats();
    lastAnalysis = orchestrator.analyze(rounds, {
      profile: selectedProfile,
      consecutiveSignalLosses: cd.consecutiveSignalLosses,
      roundsSinceLastSignalLoss: cd.roundsSinceLastSignalLoss
    });
  }

  function setProfile(profile: RiskProfile) {
    selectedProfile = profile;
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PROFILE_STORAGE_KEY, profile);
    }
    runAnalysis($gameStore.rounds);
  }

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
    if (typeof localStorage !== 'undefined') {
      const savedProfile = localStorage.getItem(PROFILE_STORAGE_KEY);
      if (savedProfile === 'CONSERVATIVE' || savedProfile === 'MODERATE' || savedProfile === 'AGGRESSIVE') {
        selectedProfile = savedProfile;
      }
    }

    const [wasWarmedUp, savedSessionRes] = await Promise.all([
      gameStore.loadFromStorage(),
      sessionRepo.loadActiveSession()
    ]);

    if (savedSessionRes.isSuccess() && savedSessionRes.value) {
      campaign.restoreFromSnapshot(savedSessionRes.value);
      syncSessionState(false);
    }

    if (wasWarmedUp && gameStore.getRounds().length > 0) {
      runAnalysis(gameStore.getRounds());
    }
  });

  $: if (isWarmedUp && $gameStore.rounds.length > 0 && !lastAnalysis) {
    runAnalysis($gameStore.rounds);
  }

  function handleRoundProcessed(event: CustomEvent<{ round?: Round }>) {
    if (event.detail.round) {
      campaign.reconcileRound(event.detail.round);
      syncSessionState(true);
    }
    runAnalysis($gameStore.rounds);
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
    runAnalysis($gameStore.rounds);
  }

  function forceReset() {
    if (confirm('Deseja zerar o histórico da mesa e reiniciar a sessão?')) {
      gameStore.clear();
      lastAnalysis = null;
      campaign.startNewSession(sessionConfig);
      syncSessionState(true);
    }
  }

  function formatRegimeLabel(regime?: string): string {
    if (regime === 'CHOP') return 'PING-PONG';
    if (regime === 'DOUBLE_BLOCK') return 'BLOCO 2x2';
    if (regime === 'TREND') return 'TENDÊNCIA';
    return 'EQUILÍBRIO';
  }
</script>

<main class="app-container">
  <header>
    <div class="logo-area">
      <h1>BACBO<span>.SYS</span></h1>
      <span class="version-pill">v2.3</span>
    </div>
    <div class="status-bar">
      <div class="telemetry-pill">
        <span class="pill-label">AMOSTRA</span>
        <span class="pill-value">{liveRoundsCount}L / {warmupRoundsCount}W</span>
      </div>
      <div class="telemetry-pill">
        <span class="pill-label">REGIME</span>
        <span class="pill-value {lastAnalysis?.streak?.regime === 'CHOP' ? 'warn' : 'ok'}">
          {formatRegimeLabel(lastAnalysis?.streak?.regime)}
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
        <InputPad on:roundProcessed={handleRoundProcessed} />

        <div class="signals-panel-enterprise">
          <div class="panel-header">
            <h3>CÉREBRO MULTI-REGIME</h3>
            <div class="profile-switcher">
              <button
                class="prof-btn {selectedProfile === 'CONSERVATIVE' ? 'active' : ''}"
                on:click={() => setProfile('CONSERVATIVE')}
              >CONS</button>
              <button
                class="prof-btn {selectedProfile === 'MODERATE' ? 'active' : ''}"
                on:click={() => setProfile('MODERATE')}
              >MOD</button>
              <button
                class="prof-btn {selectedProfile === 'AGGRESSIVE' ? 'active' : ''}"
                on:click={() => setProfile('AGGRESSIVE')}
              >AGR</button>
            </div>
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
              <span class="t-label">Markov & Padrão Estrutural</span>
              {#if lastAnalysis?.streak && lastAnalysis.streak.dominant !== 'NONE'}
                <strong class="t-value {lastAnalysis.streak.isExhausted || lastAnalysis.streak.isChoppy || lastAnalysis.streak.isDoubleBlock ? 'highlight-momentum' : 'muted'}">
                  {lastAnalysis.streak.consecutiveCount}x {lastAnalysis.streak.dominant} • {formatRegimeLabel(lastAnalysis.streak.regime)}
                </strong>
                <small class="t-sub">Repetição: {(lastAnalysis.streak.repeatRate * 100).toFixed(0)}% | Chop: {(lastAnalysis.streak.chopRate * 100).toFixed(0)}%</small>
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
              <div class="confluence-strip">
                <span class="tag-pill">{lastAnalysis.strategyTag}</span>
                <div class="conf-bar-wrap">
                  <div class="conf-bar">
                    <div class="conf-fill" style="width: {lastAnalysis.confluenceScore}%"></div>
                  </div>
                  <span class="conf-num">{lastAnalysis.confluenceScore}/100</span>
                </div>
              </div>

              <div class="alert {
                lastAnalysis.verdict.status === 'ENTER_PLAYER' ? 'player-alert' :
                lastAnalysis.verdict.status === 'ENTER_BANKER' ? 'banker-alert' :
                lastAnalysis.verdict.status === 'ENTER_TIE' ? 'tie-alert' :
                lastAnalysis.verdict.status === 'COOLDOWN' ? 'cooldown-alert' :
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

  .profile-switcher { display: flex; gap: 4px; background: #09090b; padding: 3px; border-radius: 6px; border: 1px solid #27272a; }
  .prof-btn { background: transparent; color: #71717a; border: none; border-radius: 4px; padding: 3px 7px; font-size: 9px; font-weight: 800; cursor: pointer; font-family: monospace; }
  .prof-btn.active { background: #22c55e; color: #000; }

  .telemetry-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 10px; }
  .full-width { grid-column: 1 / -1; }
  .telemetry-card { background: #09090b; border: 1px solid #27272a; border-radius: 6px; padding: 8px; display: flex; flex-direction: column; gap: 3px; }
  .t-label { font-size: 9px; color: #71717a; text-transform: uppercase; font-weight: 700; }
  .t-value { font-size: 11px; font-family: monospace; }
  .t-sub { font-size: 9px; color: #71717a; font-family: monospace; }
  .muted { color: #a1a1aa; } .highlight-momentum { color: #f59e0b; } .highlight-tie { color: #22c55e; }
  .tie-dual-row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 2px; }
  .tie-col { display: flex; flex-direction: column; gap: 3px; }
  .tie-mini-label { font-size: 9px; color: #71717a; }
  .tie-progress { display: flex; align-items: center; gap: 6px; }
  .progress-bar { flex: 1; height: 4px; background: #27272a; border-radius: 2px; overflow: hidden; }
  .progress-fill { height: 100%; background: #22c55e; transition: width 0.3s; }

  .signal-decision { border-top: 1px solid #27272a; padding-top: 10px; }
  .confluence-strip { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 8px; }
  .tag-pill { background: #27272a; color: #e4e4e7; font-size: 9px; font-weight: 800; padding: 3px 7px; border-radius: 4px; font-family: monospace; white-space: nowrap; }
  .conf-bar-wrap { flex: 1; display: flex; align-items: center; gap: 6px; }
  .conf-bar { flex: 1; height: 5px; background: #27272a; border-radius: 3px; overflow: hidden; }
  .conf-fill { height: 100%; background: linear-gradient(90deg, #f59e0b, #22c55e); transition: width 0.25s; }
  .conf-num { font-size: 10px; font-family: monospace; font-weight: 800; color: #e4e4e7; }

  .alert { padding: 10px; border-radius: 6px; text-align: center; display: flex; flex-direction: column; gap: 3px; }
  .verdict-headline { font-size: 12px; font-weight: 800; letter-spacing: 0.5px; }
  .verdict-subtext { font-size: 10px; opacity: 0.85; font-family: monospace; }
  .tie-advisory-note { margin-top: 4px; padding-top: 4px; border-top: 1px dashed rgba(255, 255, 255, 0.15); font-size: 9px; color: #86efac; font-family: monospace; }
  .player-alert { background: rgba(56, 189, 248, 0.15); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.4); }
  .banker-alert { background: rgba(248, 113, 113, 0.15); color: #f87171; border: 1px solid rgba(248, 113, 113, 0.4); }
  .tie-alert { background: rgba(34, 197, 94, 0.15); color: #22c55e; border: 1px solid rgba(34, 197, 94, 0.4); }
  .cooldown-alert { background: rgba(245, 158, 11, 0.15); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.4); }
  .risk-alert { background: rgba(239, 68, 68, 0.15); color: #ef4444; border: 1px solid rgba(239, 68, 68, 0.4); }
  .neutral-alert { color: #a1a1aa; border: 1px dashed #3f3f46; }
</style>
