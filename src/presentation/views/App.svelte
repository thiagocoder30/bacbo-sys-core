<script lang="ts">
  import { onMount } from 'svelte';
  import {
    BacBoOrchestrator,
    type AnalysisPayload,
    type RiskProfile,
    type TieCoverMode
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
  import BackupPanel from '../components/BackupPanel.svelte';
  import ConfirmDialog from '../components/ConfirmDialog.svelte';
  import { askConfirm } from '../stores/confirmStore';
  import EntryGate from '../components/EntryGate.svelte';
  import SignalStats from '../components/SignalStats.svelte';
  import { TEST_NAMES, testSignals } from '../../application/experimental/strategies';
  import { SignalLog } from '../../application/signal-log/SignalLog';

  const PROFILE_STORAGE_KEY = '@BacBoCore:profile';
  const TIE_COVER_STORAGE_KEY = '@BacBoCore:tieCoverMode';
  const orchestrator = new BacBoOrchestrator();
  const campaign = new PaperCampaignUseCase(1000);
  const sessionRepo = new IndexedDBSessionRepository();
  const signalLog = new SignalLog(typeof localStorage !== 'undefined' ? localStorage : undefined);
  let signalStats = signalLog.getStats();

  const TEST_KEY = '@BacBoCore:testStrategy';
  const testLog = new SignalLog(typeof localStorage !== 'undefined' ? localStorage : undefined, '@BacBoCore:testLog');
  let testStats = testLog.getStats();
  let testStrategy = (typeof localStorage !== 'undefined' && localStorage.getItem(TEST_KEY)) || '';

  function chooseTest(event: Event) {
    testStrategy = (event.target as HTMLSelectElement).value;
    localStorage.setItem(TEST_KEY, testStrategy);
    runAnalysis($gameStore.rounds);
  }

  let selectedProfile: RiskProfile = 'MODERATE';
  let tieCoverMode: TieCoverMode = 'OFF';
  let lastAnalysis: AnalysisPayload | null = null;
  let sessionStatus = campaign.getStatus();
  let sessionConfig = campaign.getConfig();
  let paperBalance = campaign.getBalance();
  let sessionMetrics = campaign.getMetrics();
  let paperActiveBet = campaign.getActiveBet();
  let paperTieCoverBet = campaign.getTieCoverBet();
  let sessionLedger = campaign.getLedger();

  $: isWarmedUp = $gameStore.isWarmedUp;
  $: liveRoundsCount = $gameStore.rounds.filter(r => r.isLive()).length;
  $: warmupRoundsCount = $gameStore.rounds.length - liveRoundsCount;
  $: lastError = $gameStore.lastError;
  $: recommendedStake = computeRecommendedStake(paperBalance, sessionConfig, lastAnalysis);
  $: comboStake = computeComboStake(paperBalance, sessionConfig, lastAnalysis);

  $: if (!isWarmedUp) lastAnalysis = null;

  function computeRecommendedStake(_bal: number, _cfg: SessionConfig, analysis: AnalysisPayload | null): number {
    return campaign.calculateRecommendedStake(analysis);
  }

  function computeComboStake(
    _bal: number,
    _cfg: SessionConfig,
    analysis: AnalysisPayload | null
  ): { primary: number; tie: number; total: number } {
    return campaign.calculateComboStake(analysis);
  }

  function runAnalysis(rounds: readonly Round[]) {
    if (rounds.length === 0) {
      lastAnalysis = null;
      signalLog.setPending(null);
      testLog.setPendingMany([]);
      return;
    }
    const cd = campaign.getCooldownStats();
    lastAnalysis = orchestrator.analyze(rounds, {
      profile: selectedProfile,
      tieCoverMode,
      consecutiveSignalLosses: cd.consecutiveSignalLosses,
      roundsSinceLastSignalLoss: cd.roundsSinceLastSignalLoss
    });
    signalLog.setPending(lastAnalysis);
    const tests = testSignals(rounds);
    testLog.setPendingMany(tests.map(t => ({ ...t, profile: 'TESTE' })));
    // A estratégia escolhida assume o cartão. A pausa de disciplina continua valendo.
    if (testStrategy && lastAnalysis.verdict.status !== 'COOLDOWN') {
      const pick = tests.find(t => t.strategy === testStrategy);
      lastAnalysis = {
        ...lastAnalysis,
        strategyTag: testStrategy,
        hasTieCover: false,
        verdict: {
          status: pick ? (pick.side === 'PLAYER' ? 'ENTER_PLAYER' : 'ENTER_BANKER') : 'WAIT_NEUTRAL',
          headline: `EM TESTE: ${testStrategy}`,
          subtext: 'Estratégia experimental, sem vantagem comprovada.'
        }
      };
    }
    waiting = countWaiting(rounds);
  }

  const WAIT_LIMIT = 200;
  let waiting = 0;

  /** Quantas rodadas seguidas o perfil atual está sem padrão de entrada. */
  function countWaiting(rounds: readonly Round[]): number {
    let n = 0;
    while (n < WAIT_LIMIT && rounds.length - n >= 6) {
      const past = orchestrator.analyze(rounds.slice(0, rounds.length - n), { profile: selectedProfile });
      if (past.verdict.status.startsWith('ENTER')) break;
      n++;
    }
    return n;
  }

  function waitReason(st: string): string {
    if (st === 'COOLDOWN') return 'Pausa após duas perdas seguidas na simulação.';
    if (st === 'BLOCKED_STREAK') return 'Um lado repetiu demais: o app não sugere nada.';
    if (st === 'BLOCKED_CHOP') return 'Lados alternando: este perfil não entra.';
    if (st === 'BLOCKED_FLOW') return 'Um lado lidera, mas sem confirmação.';
    return 'Sem sequência ou alternância clara.';
  }

  function setProfile(profile: RiskProfile) {
    selectedProfile = profile;
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PROFILE_STORAGE_KEY, profile);
    }
    runAnalysis($gameStore.rounds);
  }

  function cycleTieCoverMode() {
    tieCoverMode = tieCoverMode === 'ALWAYS' ? 'OFF' : 'ALWAYS';
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(TIE_COVER_STORAGE_KEY, tieCoverMode);
    }
    runAnalysis($gameStore.rounds);
  }

  function syncSessionState(persist: boolean = true) {
    sessionStatus = campaign.getStatus();
    sessionConfig = campaign.getConfig();
    paperBalance = campaign.getBalance();
    sessionMetrics = campaign.getMetrics();
    paperActiveBet = campaign.getActiveBet();
    paperTieCoverBet = campaign.getTieCoverBet();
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
      const savedTieMode = localStorage.getItem(TIE_COVER_STORAGE_KEY);
      if (savedTieMode === 'ALWAYS' || savedTieMode === 'OFF') {
        tieCoverMode = savedTieMode;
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

  function handleRoundProcessed(event: CustomEvent<{ round?: Round; undoneId?: string }>) {
    if (event.detail.round) {
      signalLog.settle(event.detail.round);
      testLog.settle(event.detail.round);
      campaign.reconcileRound(event.detail.round);
      syncSessionState(true);
    } else {
      if (event.detail.undoneId && campaign.undoRound(event.detail.undoneId)) {
        syncSessionState(true);
      }
      signalLog.undo($gameStore.rounds[$gameStore.rounds.length - 1]);
      testLog.undo($gameStore.rounds[$gameStore.rounds.length - 1]);
    }
    signalStats = signalLog.getStats();
    testStats = testLog.getStats();
    runAnalysis($gameStore.rounds);
  }

  let tab: 'sim' | 'hits' | 'rounds' | 'data' = 'rounds';

  $: status = lastAnalysis?.verdict.status ?? 'WAIT_NEUTRAL';
  $: side = status.startsWith('ENTER_PLAYER') ? 'PLAYER'
    : status.startsWith('ENTER_BANKER') ? 'BANKER'
    : status === 'ENTER_TIE' ? 'EMPATE' : null;
  $: measured = (testStrategy ? testStats : signalStats).find(x => x.strategy === lastAnalysis?.strategyTag.replace(' + TIE', ''));

  async function clearSignalLog() {
    if (await askConfirm('Zerar acertos', 'O registro de acertos será apagado. As rodadas e a banca continuam.', 'Zerar')) {
      signalLog.clear();
      testLog.clear();
      signalStats = signalLog.getStats();
      testStats = testLog.getStats();
      runAnalysis($gameStore.rounds);
    }
  }

  function handlePlaceBet(target: WinnerState, amount: number, source: string) {
    if (campaign.placeBet(target, amount, undefined, source)) {
      syncSessionState(true);
    }
  }

  function handlePlaceComboBet(
    primaryTarget: 'PLAYER' | 'BANKER',
    primaryAmount: number,
    tieAmount: number,
    source: string
  ) {
    if (campaign.placeComboBet(primaryTarget, primaryAmount, tieAmount, source)) {
      syncSessionState(true);
    }
  }

  function handleCancelBet() {
    if (campaign.cancelActiveBet()) {
      syncSessionState(true);
    }
  }

  async function handleCloseSession() {
    if (await askConfirm('Encerrar sessão', 'A sessão simulada atual será encerrada e arquivada.', 'Encerrar')) {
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

  async function forceReset() {
    if (await askConfirm('Resetar mesa', 'As rodadas da mesa serão apagadas e a sessão simulada reiniciada.', 'Resetar')) {
      gameStore.clear();
      lastAnalysis = null;
      signalLog.setPending(null);
      testLog.setPendingMany([]);
      if (campaign.getLedger().length > 0) {
        void sessionRepo.archiveSession(campaign.toSnapshot());
      }
      campaign.startNewSession(sessionConfig);
      syncSessionState(true);
    }
  }
</script>

<EntryGate />
<ConfirmDialog />

<main class="app-container">
  <header>
    <div class="logo-area">
      <h1>BACBO<span>.SYS</span></h1>
      <span class="version-pill">SIMULAÇÃO</span>
      <span class="sample-badge">{liveRoundsCount}L/{warmupRoundsCount}W</span>
    </div>

    <div class="header-controls">
      <button
        class="tie-mode-btn {tieCoverMode === 'ALWAYS' ? 'on' : 'off'}"
        title="Cobertura Tie em sinais direcionais: ON / OFF"
        on:click={cycleTieCoverMode}
      >
        +TIE:{tieCoverMode === 'ALWAYS' ? 'ON' : tieCoverMode}
      </button>
      <div class="profile-switcher">
        <button class="prof-btn {selectedProfile === 'CONSERVATIVE' ? 'active' : ''}" on:click={() => setProfile('CONSERVATIVE')}>CONS</button>
        <button class="prof-btn {selectedProfile === 'MODERATE' ? 'active' : ''}" on:click={() => setProfile('MODERATE')}>MOD</button>
        <button class="prof-btn {selectedProfile === 'AGGRESSIVE' ? 'active' : ''}" on:click={() => setProfile('AGGRESSIVE')}>AGR</button>
      </div>
      <button class="reset-btn" title="Resetar Mesa" on:click={forceReset}>🔄</button>
    </div>
  </header>

  {#if lastError}
    <div class="error-banner">{lastError}</div>
  {/if}

  {#if !isWarmedUp}
    <WarmupPad />
    <Roadmap compact={false} />
    <BackupPanel getSession={() => campaign.toSnapshot()} />
  {:else}
    <div class="live-cockpit">
      <section class="brain-compact">
        <label class="test-select">
          Quem sugere:
          <select value={testStrategy} on:change={chooseTest}>
            <option value="">Padrões do sistema</option>
            {#each TEST_NAMES as name}
              <option value={name}>TESTE: {name}</option>
            {/each}
          </select>
        </label>
        {#if lastAnalysis}
          <div class="alert {
            lastAnalysis.verdict.status === 'ENTER_PLAYER' || lastAnalysis.verdict.status === 'ENTER_PLAYER_TIE' ? 'player-alert' :
            lastAnalysis.verdict.status === 'ENTER_BANKER' || lastAnalysis.verdict.status === 'ENTER_BANKER_TIE' ? 'banker-alert' :
            lastAnalysis.verdict.status === 'ENTER_TIE' ? 'tie-alert' :
            lastAnalysis.verdict.status === 'COOLDOWN' ? 'cooldown-alert' :
            lastAnalysis.verdict.status.startsWith('BLOCKED') ? 'risk-alert' : 'neutral-alert'
          }">
            <div class="verdict-label">{side ? 'Padrão observado' : 'Aguarde'}</div>
            <div class="verdict-side">{side ? side + (status.endsWith('_TIE') ? ' + TIE' : '') : 'SEM PADRÃO'}</div>
            {#if side}
              <div class="verdict-measured">
                {#if measured && measured.hits + measured.misses}
                  Acerto medido: {(measured.rate * 100).toFixed(0)}% em {measured.hits + measured.misses} casos
                {:else}
                  Ainda sem casos medidos
                {/if}
              </div>
            {/if}
            {#if !side && !testStrategy}
              <div class="verdict-wait">{waitReason(status)}</div>
              <div class="verdict-wait">
                <strong>{waiting}{waiting === WAIT_LIMIT ? '+' : ''} rodadas sem padrão.</strong> Esperas longas são normais.
              </div>
            {/if}
            <div class="verdict-note">Acerto passado não prevê a próxima rodada.</div>
          </div>

          <details class="tech">
            <summary>Detalhes</summary>
            <div class="verdict-headline">{lastAnalysis.verdict.headline.replace(/ \(força \d+\)/, '')}</div>
            <div class="verdict-subtext">{lastAnalysis.verdict.subtext}</div>
        <div class="telemetry-ticker">
          <span>
            {#if lastAnalysis?.momentum && lastAnalysis.momentum.dominant !== 'NEUTRAL'}
              <strong>{lastAnalysis.momentum.dominant[0]}</strong> EWMA {lastAnalysis.momentum.ewmaDelta.toFixed(2)} ({lastAnalysis.momentum.zScore.toFixed(2)}σ)
            {:else}
              EWMA Neutro
            {/if}
          </span>
          <span class="sep">•</span>
          <span>
            {#if lastAnalysis?.streak && lastAnalysis.streak.dominant !== 'NONE'}
              {lastAnalysis.streak.consecutiveCount}x{lastAnalysis.streak.dominant[0]} • Chop {(lastAnalysis.streak.chopRate * 100).toFixed(0)}%
            {:else}
              0x • Chop 0%
            {/if}
          </span>
          <span class="sep">•</span>
          <span>
            Sem empate há {lastAnalysis?.tie?.globalTieDelay ?? 0}r
          </span>
        </div>

          </details>
        {/if}
      </section>

      <nav class="tabs">
        <button class:active={tab === 'sim'} on:click={() => (tab = 'sim')}>Banca</button>
        <button class:active={tab === 'hits'} on:click={() => (tab = 'hits')}>Acertos</button>
        <button class:active={tab === 'rounds'} on:click={() => (tab = 'rounds')}>Rodadas</button>
        <button class:active={tab === 'data'} on:click={() => (tab = 'data')}>Dados</button>
      </nav>

      <div class:hidden={tab !== 'sim'}>
      <PaperTrading
        status={sessionStatus}
        config={sessionConfig}
        balance={paperBalance}
        metrics={sessionMetrics}
        activeBet={paperActiveBet}
        tieCoverBet={paperTieCoverBet}
        ledger={sessionLedger}
        {recommendedStake}
        {comboStake}
        signalStatus={lastAnalysis?.verdict.status ?? 'WAIT_NEUTRAL'}
        onPlaceBet={handlePlaceBet}
        onPlaceComboBet={handlePlaceComboBet}
        onCancelBet={handleCancelBet}
        onCloseSession={handleCloseSession}
        onStartNewSession={handleStartNewSession}
      />

      </div>

      <div class:hidden={tab !== 'hits'}>
        <SignalStats stats={signalStats} onClear={clearSignalLog} />
        <SignalStats stats={testStats} onClear={clearSignalLog} title="Estratégias em teste" />
      </div>

      <div class:hidden={tab !== 'rounds'}>
        <Roadmap compact={true} />
      </div>

      <div class:hidden={tab !== 'data'}>
        <BackupPanel getSession={() => campaign.toSnapshot()} />
      </div>
    </div>

    <div class="input-dock">
      <div class="input-dock-inner">
        <InputPad on:roundProcessed={handleRoundProcessed} />
      </div>
    </div>
  {/if}
</main>

<style>
  :global(body) {
    margin: 0;
    padding: 0;
    font-family: -apple-system, BlinkMacSystemFont, sans-serif;
    background-color: #09090b;
    color: #e4e4e7;
    touch-action: manipulation;
  }
  .app-container {
    max-width: 540px;
    margin: 0 auto;
    padding: 6px 8px;
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-bottom: 6px;
    margin-bottom: 6px;
    border-bottom: 1px solid #27272a;
  }
  .logo-area { display: flex; align-items: center; gap: 4px; }
  .logo-area h1 { margin: 0; font-size: 14px; font-weight: 800; color: #fff; }
  .logo-area h1 span { color: #22c55e; }
  .version-pill {
    background: rgba(34, 197, 94, 0.15);
    color: #22c55e;
    border: 1px solid rgba(34, 197, 94, 0.4);
    font-size: 12px;
    font-weight: 800;
    padding: 1px 4px;
    border-radius: 4px;
  }
  .sample-badge {
    font-size: 12px;
    font-family: monospace;
    color: #a1a1aa;
    background: #18181b;
    border: 1px solid #27272a;
    padding: 2px 4px;
    border-radius: 4px;
  }

  .header-controls { display: flex; align-items: center; gap: 4px; }
  .tie-mode-btn {
    border-radius: 5px;
    padding: 3px 5px;
    font-size: 12px;
    font-weight: 800;
    font-family: monospace;
    cursor: pointer;
    border: 1px solid #3f3f46;
  }
  .tie-mode-btn.on { background: rgba(34, 197, 94, 0.2); color: #22c55e; border-color: rgba(34, 197, 94, 0.5); }
  .tie-mode-btn.off { background: #18181b; color: #71717a; }

  .profile-switcher {
    display: flex;
    gap: 2px;
    background: #18181b;
    padding: 2px;
    border-radius: 5px;
    border: 1px solid #27272a;
  }
  .prof-btn {
    background: transparent;
    color: #71717a;
    border: none;
    border-radius: 3px;
    padding: 3px 5px;
    font-size: 12px;
    font-weight: 800;
    cursor: pointer;
    font-family: monospace;
  }
  .prof-btn.active { background: #22c55e; color: #000; }
  .reset-btn {
    background: #18181b;
    color: #a1a1aa;
    border: 1px solid #3f3f46;
    padding: 3px 6px;
    border-radius: 5px;
    font-size: 12px;
    cursor: pointer;
  }

  .error-banner {
    background: rgba(239, 68, 68, 0.15);
    color: #f87171;
    border: 1px solid rgba(239, 68, 68, 0.4);
    padding: 5px 8px;
    border-radius: 5px;
    font-size: 12px;
    margin-bottom: 6px;
    text-align: center;
    font-family: monospace;
  }

  .live-cockpit { display: flex; flex-direction: column; gap: 6px; }
  .brain-compact {
    background: #18181b;
    border: 1px solid #27272a;
    border-radius: 8px;
    padding: 6px 8px;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .telemetry-ticker {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 12px;
    font-family: monospace;
    color: #a1a1aa;
    background: #09090b;
    border: 1px solid #27272a;
    border-radius: 4px;
    padding: 3px 6px;
    flex-wrap: wrap;
  }
  .telemetry-ticker strong { color: #f59e0b; }
  .sep { color: #3f3f46; }


  .alert {
    padding: 6px 8px;
    border-radius: 5px;
    text-align: center;
    display: flex;
    flex-direction: column;
    gap: 1px;
  }
  .verdict-headline { font-size: 12px; font-weight: 800; letter-spacing: 0.3px; }
  .verdict-subtext { font-size: 12px; opacity: 0.85; font-family: monospace; }
  .player-alert { background: rgba(56, 189, 248, 0.15); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.45); }
  .banker-alert { background: rgba(248, 113, 113, 0.15); color: #f87171; border: 1px solid rgba(248, 113, 113, 0.45); }
  .tie-alert { background: rgba(34, 197, 94, 0.15); color: #22c55e; border: 1px solid rgba(34, 197, 94, 0.45); }
  .cooldown-alert { background: rgba(245, 158, 11, 0.15); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.45); }
  .risk-alert { background: rgba(239, 68, 68, 0.15); color: #ef4444; border: 1px solid rgba(239, 68, 68, 0.45); }
  .neutral-alert { color: #a1a1aa; border: 1px dashed #3f3f46; }
  .hidden { display: none; }
  .live-cockpit { padding-bottom: 130px; }
  .input-dock {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 40;
    background: #09090b;
    border-top: 1px solid #27272a;
    padding: 6px 8px calc(6px + env(safe-area-inset-bottom, 0px));
  }
  .input-dock-inner { max-width: 540px; margin: 0 auto; }
  .alert { text-align: center; }
  .test-select { display: flex; align-items: center; gap: 8px; font-size: 13px; }
  .test-select select { flex: 1; padding: 8px; background: #09090b; color: #e4e4e7; border: 1px solid #3f3f46; border-radius: 6px; font-size: 13px; }
  .verdict-wait { font-size: 13px; margin: 4px 0; }
  .verdict-label, .verdict-note { font-size: 12px; opacity: 0.75; }
  .verdict-side { font-size: 28px; font-weight: 800; }
  .verdict-measured { font-size: 14px; font-weight: 700; }
  .tech summary { font-size: 12px; color: #a1a1aa; cursor: pointer; padding: 6px 0; }
  .tabs { display: flex; gap: 4px; }
  .tabs button { flex: 1; padding: 10px; background: #18181b; color: #a1a1aa; border: 1px solid #27272a; border-radius: 6px; font-size: 13px; font-weight: 700; }
  .tabs button.active { background: #27272a; color: #fff; border-color: #22c55e; }
  header { flex-wrap: wrap; gap: 6px; }
</style>
