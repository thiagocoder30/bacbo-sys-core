<script lang="ts">
  import type { WinnerState } from '../../core/entities/Round';
  import type {
    ActiveBet,
    SessionConfig,
    SessionMetrics,
    SessionStatus,
    SettledBet,
    StakeMode
  } from '../../core/entities/Session';
  import type { TacticalStatus } from '../../application/BacBoOrchestrator';

  export let status: SessionStatus;
  export let config: SessionConfig;
  export let balance: number;
  export let metrics: SessionMetrics;
  export let activeBet: ActiveBet | null;
  export let ledger: readonly SettledBet[];
  export let recommendedStake: number;
  export let signalStatus: TacticalStatus;

  export let onPlaceBet: (target: WinnerState, amount: number, source: string) => void;
  export let onCancelBet: () => void;
  export let onCloseSession: () => void;
  export let onStartNewSession: (newConfig: SessionConfig) => void;

  let showConfig = false;
  let draftBankroll = config.initialBankroll;
  let draftMode: StakeMode = config.stakeMode;
  let draftBasePct = config.baseStakePct;
  let draftFixedAmount = config.fixedAmount;
  let draftKellyFraction = config.kellyFraction;
  let draftStopLoss = config.stopLossPct;
  let draftTakeProfit = config.takeProfitPct;

  let signalTarget: WinnerState | null = null;
  $: signalTarget =
    signalStatus === 'ENTER_PLAYER' ? 'PLAYER' :
    signalStatus === 'ENTER_BANKER' ? 'BANKER' :
    signalStatus === 'ENTER_TIE' ? 'TIE' : null;

  $: rangeSpan = Math.max(1, metrics.takeProfitTarget - metrics.stopLossFloor);
  $: goalProgressPct = Math.min(100, Math.max(0, ((balance - metrics.stopLossFloor) / rangeSpan) * 100));
  $: recentBets = [...ledger].reverse().slice(0, 8);

  function openConfigDrawer() {
    draftBankroll = config.initialBankroll;
    draftMode = config.stakeMode;
    draftBasePct = config.baseStakePct;
    draftFixedAmount = config.fixedAmount;
    draftKellyFraction = config.kellyFraction;
    draftStopLoss = config.stopLossPct;
    draftTakeProfit = config.takeProfitPct;
    showConfig = !showConfig;
  }

  function submitNewSession() {
    onStartNewSession({
      initialBankroll: Number(draftBankroll),
      stakeMode: draftMode,
      baseStakePct: Number(draftBasePct),
      fixedAmount: Number(draftFixedAmount),
      kellyFraction: Number(draftKellyFraction),
      stopLossPct: Number(draftStopLoss),
      takeProfitPct: Number(draftTakeProfit)
    });
    showConfig = false;
  }

  function formatMoney(val: number): string {
    return `R$ ${val.toFixed(2)}`;
  }

  function formatStatusLabel(s: SessionStatus): string {
    if (s === 'ACTIVE') return 'ATIVA';
    if (s === 'STOP_LOSS_HIT') return 'STOP LOSS';
    if (s === 'TAKE_PROFIT_HIT') return 'TAKE PROFIT';
    return 'ENCERRADA';
  }
</script>

<div class="paper-panel">
  <div class="paper-header">
    <div class="header-left">
      <h3>GESTOR DE SESSÃO</h3>
      <span class="status-badge {status.toLowerCase()}">{formatStatusLabel(status)}</span>
    </div>
    <div class="header-actions">
      <button class="hdr-btn" on:click={openConfigDrawer}>⚙️ CONFIG</button>
      {#if status === 'ACTIVE'}
        <button class="hdr-btn close-btn" on:click={onCloseSession}>🏁 ENCERRAR</button>
      {/if}
    </div>
  </div>

  {#if showConfig}
    <div class="config-drawer">
      <div class="cfg-title">PARÂMETROS DA NOVA SESSÃO</div>
      <div class="cfg-grid">
        <label class="cfg-field">
          <span>Banca Inicial (R$)</span>
          <input type="number" min="10" step="10" bind:value={draftBankroll} />
        </label>
        <label class="cfg-field">
          <span>Gestão de Stake</span>
          <select bind:value={draftMode}>
            <option value="FIXED_PCT">% Fixa da Banca</option>
            <option value="FRACTIONAL_KELLY">Kelly Fracionário</option>
            <option value="FIXED_AMOUNT">Valor Fixo (R$)</option>
          </select>
        </label>

        {#if draftMode === 'FIXED_PCT'}
          <label class="cfg-field">
            <span>Stake (% Banca)</span>
            <input type="number" min="0.5" max="25" step="0.5" bind:value={draftBasePct} />
          </label>
        {:else if draftMode === 'FRACTIONAL_KELLY'}
          <label class="cfg-field">
            <span>Fração Kelly (0.1–1.0)</span>
            <input type="number" min="0.1" max="1" step="0.05" bind:value={draftKellyFraction} />
          </label>
        {:else}
          <label class="cfg-field">
            <span>Stake Fixa (R$)</span>
            <input type="number" min="1" step="1" bind:value={draftFixedAmount} />
          </label>
        {/if}

        <label class="cfg-field">
          <span>Stop Loss (%)</span>
          <input type="number" min="1" max="100" step="1" bind:value={draftStopLoss} />
        </label>
        <label class="cfg-field">
          <span>Take Profit (%)</span>
          <input type="number" min="1" max="500" step="1" bind:value={draftTakeProfit} />
        </label>
      </div>
      <button class="start-session-btn" on:click={submitNewSession}>🔄 INICIAR NOVA SESSÃO</button>
    </div>
  {/if}

  <!-- BANCA & METAS -->
  <div class="bankroll-box">
    <div class="bankroll-top">
      <div>
        <span class="pb-label">SALDO DA SESSÃO</span>
        <div class="pb-value">{formatMoney(balance)}</div>
      </div>
      <div class="pnl-block">
        <span class="pb-label">RESULTADO LÍQUIDO</span>
        <div class="pnl-value {metrics.netPnl >= 0 ? 'pos' : 'neg'}">
          {metrics.netPnl >= 0 ? '+' : ''}{formatMoney(metrics.netPnl)} ({metrics.roiPct >= 0 ? '+' : ''}{metrics.roiPct.toFixed(1)}%)
        </div>
      </div>
    </div>

    <div class="goal-bar-wrap">
      <div class="goal-labels">
        <span class="sl-txt">SL: {formatMoney(metrics.stopLossFloor)} (-{config.stopLossPct}%)</span>
        <span class="tp-txt">TP: {formatMoney(metrics.takeProfitTarget)} (+{config.takeProfitPct}%)</span>
      </div>
      <div class="goal-bar">
        <div class="goal-fill {metrics.netPnl < 0 ? 'warn' : ''}" style="width: {goalProgressPct}%"></div>
      </div>
    </div>
  </div>

  <!-- KPI STRIP -->
  <div class="kpi-grid">
    <div class="kpi-card">
      <span class="kpi-lbl">WIN RATE</span>
      <strong class="kpi-val">{metrics.winRate.toFixed(0)}%</strong>
      <small class="kpi-sub">{metrics.wins}W / {metrics.losses}L / {metrics.pushes}P</small>
    </div>
    <div class="kpi-card">
      <span class="kpi-lbl">PROFIT FACTOR</span>
      <strong class="kpi-val">{Number.isFinite(metrics.profitFactor) ? metrics.profitFactor.toFixed(2) : '∞'}</strong>
      <small class="kpi-sub">{metrics.totalBets} entradas</small>
    </div>
    <div class="kpi-card">
      <span class="kpi-lbl">MAX DRAWDOWN</span>
      <strong class="kpi-val {metrics.maxDrawdownPct >= config.stopLossPct * 0.75 ? 'neg' : ''}">-{metrics.maxDrawdownPct.toFixed(1)}%</strong>
      <small class="kpi-sub">pico → vale</small>
    </div>
    <div class="kpi-card">
      <span class="kpi-lbl">STAKE SUGERIDA</span>
      <strong class="kpi-val accent">{formatMoney(recommendedStake)}</strong>
      <small class="kpi-sub">{config.stakeMode === 'FRACTIONAL_KELLY' ? `Kelly ${config.kellyFraction}x` : (config.stakeMode === 'FIXED_PCT' ? `${config.baseStakePct}% banca` : 'Fixa')}</small>
    </div>
  </div>

  <!-- CIRCUIT BREAKER OU CONTROLES DE APOSTA -->
  {#if status !== 'ACTIVE'}
    <div class="breaker-banner {status.toLowerCase()}">
      <div class="breaker-title">
        {#if status === 'STOP_LOSS_HIT'}
          🛑 STOP LOSS ATINGIDO — ENTRADAS BLOQUEADAS
        {:else if status === 'TAKE_PROFIT_HIT'}
          🏆 TAKE PROFIT ATINGIDO — LUCRO TRAVADO
        {:else}
          🔒 SESSÃO ENCERRADA E ARQUIVADA
        {/if}
      </div>
      <p class="breaker-sub">Preserve a disciplina. Configure ou inicie uma nova sessão para voltar a operar.</p>
      <button class="start-session-btn" on:click={openConfigDrawer}>ABRIR NOVA SESSÃO</button>
    </div>
  {:else if activeBet}
    <div class="paper-active">
      <div class="pa-info">
        <span class="pa-tag {activeBet.target.toLowerCase()}">{activeBet.target}</span>
        <span class="pa-amount">{formatMoney(activeBet.amount)}</span>
        <span class="pa-odds">@ {activeBet.target === 'TIE' ? '4:1–88:1' : '1:1'}</span>
      </div>
      <button class="cancel-bet-btn" on:click={onCancelBet}>✕ CANCELAR</button>
    </div>
    <p class="paper-hint">Aguardando próxima rodada para liquidar (Push Tie = 90% em P/B)…</p>
  {:else}
    {#if signalTarget}
      <button
        class="sniper-bet-btn {signalTarget.toLowerCase()}"
        disabled={recommendedStake <= 0 || balance < 1}
        on:click={() => signalTarget && onPlaceBet(signalTarget, recommendedStake, signalStatus)}
      >
        ⚡ SEGUIR SINAL: {signalTarget} ({formatMoney(recommendedStake)})
      </button>
    {/if}

    <div class="paper-actions">
      <button
        class="bet-btn player"
        disabled={recommendedStake <= 0 || balance < 1}
        on:click={() => onPlaceBet('PLAYER', recommendedStake, 'MANUAL')}
      >
        PLAYER <small>1:1 • {formatMoney(recommendedStake)}</small>
      </button>
      <button
        class="bet-btn banker"
        disabled={recommendedStake <= 0 || balance < 1}
        on:click={() => onPlaceBet('BANKER', recommendedStake, 'MANUAL')}
      >
        BANKER <small>1:1 • {formatMoney(recommendedStake)}</small>
      </button>
      <button
        class="bet-btn tie"
        disabled={recommendedStake <= 0 || balance < 1}
        on:click={() => onPlaceBet('TIE', recommendedStake, 'MANUAL')}
      >
        TIE <small>4:1–88:1 • {formatMoney(recommendedStake)}</small>
      </button>
    </div>
  {/if}

  <!-- LEDGER DA SESSÃO -->
  {#if recentBets.length > 0}
    <div class="ledger-box">
      <div class="ledger-title">HISTÓRICO DA SESSÃO (ÚLTIMAS {recentBets.length})</div>
      <div class="ledger-list">
        {#each recentBets as bet, idx}
          <div class="ledger-row">
            <span class="lr-idx">#{ledger.length - idx}</span>
            <span class="pa-tag {bet.target.toLowerCase()}">{bet.target}</span>
            <span class="lr-outcome {bet.outcome.toLowerCase()}">
              {bet.outcome === 'WON' ? `WIN ${bet.payoutOdds}:1` : (bet.outcome === 'PUSH_90' ? 'PUSH 90%' : 'LOSS')}
            </span>
            <span class="lr-pnl {bet.pnl >= 0 ? 'pos' : 'neg'}">
              {bet.pnl >= 0 ? '+' : ''}{formatMoney(bet.pnl)}
            </span>
          </div>
        {/each}
      </div>
    </div>
  {/if}
</div>

<style>
  .paper-panel { background: #18181b; border: 1px solid #27272a; border-radius: 10px; padding: 12px; margin-top: 12px; }
  .paper-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; padding-bottom: 8px; border-bottom: 1px solid #27272a; }
  .header-left { display: flex; align-items: center; gap: 6px; }
  .paper-header h3 { margin: 0; font-size: 10px; font-weight: 800; color: #a1a1aa; letter-spacing: 0.5px; }
  .status-badge { font-size: 9px; font-weight: 800; padding: 2px 6px; border-radius: 4px; font-family: monospace; }
  .status-badge.active { background: rgba(34, 197, 94, 0.15); color: #22c55e; border: 1px solid rgba(34, 197, 94, 0.4); }
  .status-badge.stop_loss_hit { background: rgba(239, 68, 68, 0.15); color: #ef4444; border: 1px solid rgba(239, 68, 68, 0.4); }
  .status-badge.take_profit_hit { background: rgba(245, 158, 11, 0.15); color: #f59e0b; border: 1px solid rgba(245, 158, 11, 0.4); }
  .status-badge.closed { background: #27272a; color: #a1a1aa; border: 1px solid #3f3f46; }
  .header-actions { display: flex; gap: 6px; }
  .hdr-btn { background: #27272a; color: #e4e4e7; border: 1px solid #3f3f46; padding: 4px 8px; border-radius: 4px; font-size: 10px; cursor: pointer; font-weight: 700; }
  .close-btn { color: #fca5a5; border-color: rgba(239, 68, 68, 0.4); }

  .config-drawer { background: #09090b; border: 1px solid #3f3f46; border-radius: 8px; padding: 10px; margin-bottom: 10px; }
  .cfg-title { font-size: 10px; font-weight: 800; color: #22c55e; margin-bottom: 8px; letter-spacing: 0.5px; }
  .cfg-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 10px; }
  .cfg-field { display: flex; flex-direction: column; gap: 3px; font-size: 10px; color: #a1a1aa; }
  .cfg-field input, .cfg-field select { background: #18181b; color: #fff; border: 1px solid #3f3f46; border-radius: 4px; padding: 6px; font-size: 12px; font-family: monospace; }
  .start-session-btn { width: 100%; background: #22c55e; color: #000; border: none; border-radius: 6px; padding: 10px; font-weight: 800; font-size: 11px; cursor: pointer; }

  .bankroll-box { background: #09090b; border: 1px solid #27272a; padding: 10px; border-radius: 8px; margin-bottom: 8px; }
  .bankroll-top { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 8px; }
  .pnl-block { text-align: right; }
  .pb-label { font-size: 8px; color: #71717a; text-transform: uppercase; font-weight: 700; display: block; }
  .pb-value { font-size: 17px; font-weight: 800; color: #fff; font-family: monospace; }
  .pnl-value { font-size: 12px; font-weight: 800; font-family: monospace; }
  .pos { color: #22c55e; } .neg { color: #ef4444; } .accent { color: #38bdf8; }

  .goal-bar-wrap { display: flex; flex-direction: column; gap: 4px; }
  .goal-labels { display: flex; justify-content: space-between; font-size: 9px; font-family: monospace; }
  .sl-txt { color: #f87171; } .tp-txt { color: #4ade80; }
  .goal-bar { height: 5px; background: #27272a; border-radius: 3px; overflow: hidden; }
  .goal-fill { height: 100%; background: #22c55e; transition: width 0.3s; }
  .goal-fill.warn { background: #f59e0b; }

  .kpi-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; margin-bottom: 10px; }
  .kpi-card { background: #09090b; border: 1px solid #27272a; border-radius: 6px; padding: 7px 8px; display: flex; flex-direction: column; gap: 2px; }
  .kpi-lbl { font-size: 8px; color: #71717a; font-weight: 700; }
  .kpi-val { font-size: 12px; font-family: monospace; color: #e4e4e7; }
  .kpi-sub { font-size: 9px; color: #71717a; font-family: monospace; }

  .breaker-banner { padding: 10px; border-radius: 6px; text-align: center; border: 1px solid #3f3f46; background: #09090b; }
  .breaker-banner.stop_loss_hit { border-color: rgba(239, 68, 68, 0.5); background: rgba(239, 68, 68, 0.08); }
  .breaker-banner.take_profit_hit { border-color: rgba(34, 197, 94, 0.5); background: rgba(34, 197, 94, 0.08); }
  .breaker-title { font-size: 11px; font-weight: 800; color: #fff; margin-bottom: 4px; }
  .breaker-sub { font-size: 10px; color: #a1a1aa; margin: 0 0 8px 0; }

  .sniper-bet-btn { width: 100%; padding: 11px; border-radius: 6px; font-weight: 800; font-size: 12px; cursor: pointer; margin-bottom: 8px; border: 1px solid transparent; }
  .sniper-bet-btn.player { background: #0284c7; color: #fff; }
  .sniper-bet-btn.banker { background: #dc2626; color: #fff; }
  .sniper-bet-btn.tie { background: #16a34a; color: #fff; }

  .paper-actions { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .bet-btn { padding: 9px 4px; border: 1px solid transparent; border-radius: 6px; font-weight: 700; font-size: 11px; cursor: pointer; display: flex; flex-direction: column; gap: 2px; align-items: center; }
  .bet-btn small { font-size: 9px; opacity: 0.85; font-weight: 600; font-family: monospace; }
  .bet-btn:disabled { opacity: 0.4; cursor: not-allowed; }
  .bet-btn.player { background: rgba(56, 189, 248, 0.15); color: #38bdf8; border-color: rgba(56, 189, 248, 0.4); }
  .bet-btn.banker { background: rgba(248, 113, 113, 0.15); color: #f87171; border-color: rgba(248, 113, 113, 0.4); }
  .bet-btn.tie { background: rgba(34, 197, 94, 0.15); color: #22c55e; border-color: rgba(34, 197, 94, 0.4); }

  .paper-active { display: flex; justify-content: space-between; align-items: center; background: #09090b; border: 1px solid #3f3f46; padding: 8px 10px; border-radius: 6px; margin-bottom: 4px; }
  .pa-info { display: flex; align-items: center; gap: 8px; }
  .pa-tag { font-size: 9px; font-weight: 800; padding: 2px 6px; border-radius: 4px; }
  .pa-tag.player { background: rgba(56, 189, 248, 0.2); color: #38bdf8; }
  .pa-tag.banker { background: rgba(248, 113, 113, 0.2); color: #f87171; }
  .pa-tag.tie { background: rgba(34, 197, 94, 0.2); color: #22c55e; }
  .pa-amount { font-family: monospace; font-weight: 700; color: #e4e4e7; font-size: 12px; }
  .pa-odds { font-family: monospace; color: #71717a; font-size: 10px; }
  .cancel-bet-btn { background: #3f3f46; color: #fca5a5; border: none; border-radius: 4px; padding: 4px 8px; font-size: 10px; font-weight: 700; cursor: pointer; }
  .paper-hint { margin: 6px 0 0; font-size: 9px; color: #71717a; text-align: center; }

  .ledger-box { margin-top: 10px; padding-top: 8px; border-top: 1px solid #27272a; }
  .ledger-title { font-size: 9px; font-weight: 800; color: #71717a; margin-bottom: 6px; letter-spacing: 0.5px; }
  .ledger-list { display: flex; flex-direction: column; gap: 4px; }
  .ledger-row { display: flex; align-items: center; justify-content: space-between; background: #09090b; padding: 5px 8px; border-radius: 4px; font-size: 10px; font-family: monospace; }
  .lr-idx { color: #71717a; width: 26px; }
  .lr-outcome { color: #a1a1aa; flex: 1; text-align: center; }
  .lr-outcome.won { color: #4ade80; }
  .lr-outcome.push_90 { color: #f59e0b; }
  .lr-pnl { font-weight: 700; min-width: 78px; text-align: right; }
</style>
