<script lang="ts">
  import type { TacticalStatus } from '../../application/BacBoOrchestrator';
  import type { WinnerState } from '../../core/entities/Round';
  import type {
    ActiveBet,
    SessionConfig,
    SessionMetrics,
    SessionStatus,
    SettledBet,
    StakeMode
  } from '../../core/entities/Session';

  export let status: SessionStatus;
  export let config: SessionConfig;
  export let balance: number;
  export let metrics: SessionMetrics;
  export let activeBet: Readonly<ActiveBet> | null;
  export let ledger: readonly SettledBet[];
  export let recommendedStake: number;
  export let signalStatus: TacticalStatus;
  export let onPlaceBet: (target: WinnerState, amount: number, source: string) => void;
  export let onCancelBet: () => void;
  export let onCloseSession: () => void;
  export let onStartNewSession: (newConfig: SessionConfig) => void;

  let showModal = false;
  let customStake: number | null = null;

  // Campos de configuração no modal
  let editBankroll = config.initialBankroll;
  let editStakeMode: StakeMode = config.stakeMode;
  let editBasePct = config.baseStakePct;
  let editFixedAmt = config.fixedAmount;
  let editKelly = config.kellyFraction;
  let editStopLoss = config.stopLossPct;
  let editTakeProfit = config.takeProfitPct;

  $: effectiveStake = Math.min(balance, Math.max(1, customStake ?? recommendedStake));
  $: if (recommendedStake && customStake === null) {
    effectiveStake = Math.min(balance, Math.max(1, recommendedStake));
  }

  function openConfigModal() {
    editBankroll = config.initialBankroll;
    editStakeMode = config.stakeMode;
    editBasePct = config.baseStakePct;
    editFixedAmt = config.fixedAmount;
    editKelly = config.kellyFraction;
    editStopLoss = config.stopLossPct;
    editTakeProfit = config.takeProfitPct;
    showModal = true;
  }

  function stepStake(delta: number) {
    const base = customStake ?? recommendedStake;
    const next = Math.round(Math.max(1, Math.min(balance, base + delta)) * 100) / 100;
    customStake = next;
  }

  function resetStakeToSuggested() {
    customStake = null;
  }

  function executeBet(target: WinnerState) {
    const source =
      (signalStatus === 'ENTER_PLAYER' && target === 'PLAYER') ||
      (signalStatus === 'ENTER_BANKER' && target === 'BANKER') ||
      (signalStatus === 'ENTER_TIE' && target === 'TIE')
        ? signalStatus
        : 'MANUAL';

    onPlaceBet(target, effectiveStake, source);
    customStake = null;
  }

  function applyNewSession() {
    onStartNewSession({
      initialBankroll: Number(editBankroll) || 1000,
      stakeMode: editStakeMode,
      baseStakePct: Number(editBasePct) || 2,
      fixedAmount: Number(editFixedAmt) || 20,
      kellyFraction: Number(editKelly) || 0.25,
      stopLossPct: Number(editStopLoss) || 15,
      takeProfitPct: Number(editTakeProfit) || 25
    });
    customStake = null;
    showModal = false;
  }
</script>

<div class="bankroll-cockpit">
  <div class="bankroll-top">
    <div class="metric-chip">
      <span class="m-lbl">BANCA</span>
      <strong class="m-val">R$ {balance.toFixed(2)}</strong>
    </div>

    <div class="metric-chip">
      <span class="m-lbl">PnL ({metrics.wins}W/{metrics.losses}L)</span>
      <strong class="m-val {metrics.netPnl > 0 ? 'pos' : (metrics.netPnl < 0 ? 'neg' : '')}">
        {metrics.netPnl >= 0 ? '+' : ''}R$ {metrics.netPnl.toFixed(2)}
      </strong>
    </div>

    <div class="stake-control">
      <button class="step-btn" on:click={() => stepStake(-5)} disabled={status !== 'ACTIVE' || activeBet !== null}>-</button>
      <button class="stake-pill" title="Toque para voltar à stake sugerida" on:click={resetStakeToSuggested}>
        <span class="m-lbl">{customStake !== null ? 'MANUAL' : 'STAKE'}</span>
        <strong>R$ {effectiveStake.toFixed(0)}</strong>
      </button>
      <button class="step-btn" on:click={() => stepStake(5)} disabled={status !== 'ACTIVE' || activeBet !== null}>+</button>
    </div>

    <div class="bankroll-actions">
      <button class="icon-btn" title="Configurações e Extrato" on:click={openConfigModal}>⚙️</button>
      <button class="icon-btn danger" title="Encerrar Sessão" disabled={status !== 'ACTIVE'} on:click={onCloseSession}>🏁</button>
    </div>
  </div>

  {#if status !== 'ACTIVE'}
    <div class="session-halted">
      <span>
        {status === 'STOP_LOSS_HIT' ? '🛑 STOP LOSS ATINGIDO' :
         status === 'TAKE_PROFIT_HIT' ? '🏆 META TAKE PROFIT ATINGIDA' : '🔒 SESSÃO ENCERRADA'}
      </span>
      <button class="restart-btn" on:click={openConfigModal}>NOVA SESSÃO</button>
    </div>
  {:else if activeBet}
    <div class="active-bet-strip">
      <span>
        🎯 APOSTA ATIVA: <strong>{activeBet.target}</strong> • R$ {activeBet.amount.toFixed(2)} ({activeBet.payoutOdds}:1)
      </span>
      <button class="cancel-bet-btn" on:click={onCancelBet}>✕ CANCELAR</button>
    </div>
  {:else}
    <div class="bet-exec-row">
      <button
        class="bet-btn player {signalStatus === 'ENTER_PLAYER' ? 'signal-glow-p' : ''}"
        disabled={balance < 1}
        on:click={() => executeBet('PLAYER')}
      >
        <span>APOSTAR PLAYER</span>
        <small>1:1 • R$ {effectiveStake.toFixed(2)}</small>
      </button>

      <button
        class="bet-btn tie {signalStatus === 'ENTER_TIE' ? 'signal-glow-t' : ''}"
        disabled={balance < 1}
        on:click={() => executeBet('TIE')}
      >
        <span>TIE</span>
        <small>4:1+ • R$ {effectiveStake.toFixed(2)}</small>
      </button>

      <button
        class="bet-btn banker {signalStatus === 'ENTER_BANKER' ? 'signal-glow-b' : ''}"
        disabled={balance < 1}
        on:click={() => executeBet('BANKER')}
      >
        <span>APOSTAR BANKER</span>
        <small>1:1 • R$ {effectiveStake.toFixed(2)}</small>
      </button>
    </div>
  {/if}
</div>

{#if showModal}
  <!-- svelte-ignore a11y-click-events-have-key-events -->
  <!-- svelte-ignore a11y-no-static-element-interactions -->
  <div class="modal-backdrop" on:click|self={() => showModal = false}>
    <div class="modal-card">
      <div class="modal-header">
        <h3>GESTÃO DE BANCA & EXTRATO</h3>
        <button class="close-btn" on:click={() => showModal = false}>✕</button>
      </div>

      <div class="summary-grid">
        <div><span>Win Rate</span><strong>{metrics.winRate.toFixed(1)}%</strong></div>
        <div><span>Profit Factor</span><strong>{Number.isFinite(metrics.profitFactor) ? metrics.profitFactor.toFixed(2) : '∞'}</strong></div>
        <div><span>Max DD</span><strong>-{metrics.maxDrawdownPct.toFixed(1)}%</strong></div>
        <div><span>SL / TP</span><strong>R$ {metrics.stopLossFloor.toFixed(0)} / {metrics.takeProfitTarget.toFixed(0)}</strong></div>
      </div>

      <div class="cfg-grid">
        <label>
          <span>Banca Inicial (R$)</span>
          <input type="number" min="10" step="10" bind:value={editBankroll} />
        </label>

        <label>
          <span>Modo de Stake</span>
          <select bind:value={editStakeMode}>
            <option value="FRACTIONAL_KELLY">Kelly Fracionário</option>
            <option value="FIXED_PCT">% da Banca</option>
            <option value="FIXED_AMOUNT">Valor Fixo (R$)</option>
          </select>
        </label>

        {#if editStakeMode === 'FRACTIONAL_KELLY'}
          <label>
            <span>Fração Kelly (0.05–1.0)</span>
            <input type="number" min="0.05" max="1" step="0.05" bind:value={editKelly} />
          </label>
        {:else if editStakeMode === 'FIXED_PCT'}
          <label>
            <span>% da Banca</span>
            <input type="number" min="0.5" max="25" step="0.5" bind:value={editBasePct} />
          </label>
        {:else}
          <label>
            <span>Valor Fixo (R$)</span>
            <input type="number" min="1" step="1" bind:value={editFixedAmt} />
          </label>
        {/if}

        <label>
          <span>Stop Loss (%)</span>
          <input type="number" min="5" max="100" step="1" bind:value={editStopLoss} />
        </label>

        <label>
          <span>Take Profit (%)</span>
          <input type="number" min="5" max="500" step="5" bind:value={editTakeProfit} />
        </label>
      </div>

      <button class="apply-btn" on:click={applyNewSession}>INICIAR NOVA SESSÃO COM ESTA CONFIGURAÇÃO</button>

      <div class="ledger-box">
        <h4>EXTRATO DA SESSÃO ({ledger.length} entradas)</h4>
        {#if ledger.length === 0}
          <p class="empty-ledger">Nenhuma aposta liquidada ainda.</p>
        {:else}
          <div class="ledger-list">
            {#each [...ledger].reverse() as item}
              <div class="ledger-row">
                <span class="l-target {item.target.toLowerCase()}">{item.target}</span>
                <span class="l-src">{item.signalSource}</span>
                <span class="l-pnl {item.pnl >= 0 ? 'pos' : 'neg'}">
                  {item.pnl >= 0 ? '+' : ''}R$ {item.pnl.toFixed(2)}
                </span>
              </div>
            {/each}
          </div>
        {/if}
      </div>
    </div>
  </div>
{/if}

<style>
  .bankroll-cockpit {
    background: #18181b;
    border: 1px solid #27272a;
    border-radius: 8px;
    padding: 6px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .bankroll-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
  }
  .metric-chip {
    display: flex;
    flex-direction: column;
    background: #09090b;
    border: 1px solid #27272a;
    border-radius: 5px;
    padding: 3px 6px;
  }
  .m-lbl { font-size: 8px; color: #71717a; font-weight: 700; letter-spacing: 0.3px; }
  .m-val { font-size: 11px; font-family: monospace; color: #e4e4e7; }
  .m-val.pos { color: #22c55e; }
  .m-val.neg { color: #f87171; }

  .stake-control {
    display: flex;
    align-items: center;
    background: #09090b;
    border: 1px solid #27272a;
    border-radius: 5px;
    overflow: hidden;
  }
  .step-btn {
    background: #27272a;
    color: #e4e4e7;
    border: none;
    width: 22px;
    height: 30px;
    font-weight: 800;
    cursor: pointer;
    padding: 0;
  }
  .step-btn:disabled { opacity: 0.35; }
  .stake-pill {
    background: transparent;
    border: none;
    color: #fbbf24;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 2px 6px;
    cursor: pointer;
    font-family: monospace;
  }
  .stake-pill strong { font-size: 11px; }

  .bankroll-actions { display: flex; gap: 4px; }
  .icon-btn {
    background: #27272a;
    color: #e4e4e7;
    border: 1px solid #3f3f46;
    border-radius: 5px;
    width: 28px;
    height: 30px;
    font-size: 12px;
    cursor: pointer;
    padding: 0;
  }
  .icon-btn.danger { border-color: rgba(248, 113, 113, 0.4); }
  .icon-btn:disabled { opacity: 0.35; cursor: not-allowed; }

  .bet-exec-row {
    display: grid;
    grid-template-columns: 1fr 0.72fr 1fr;
    gap: 6px;
  }
  .bet-btn {
    padding: 8px 4px;
    border-radius: 6px;
    font-weight: 800;
    cursor: pointer;
    border: 1px solid #3f3f46;
    background: #09090b;
    color: #e4e4e7;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1px;
    touch-action: manipulation;
  }
  .bet-btn span { font-size: 10px; letter-spacing: 0.3px; }
  .bet-btn small { font-size: 9px; font-family: monospace; opacity: 0.8; }
  .bet-btn.player { color: #38bdf8; border-color: rgba(56, 189, 248, 0.35); }
  .bet-btn.tie { color: #22c55e; border-color: rgba(34, 197, 94, 0.35); }
  .bet-btn.banker { color: #f87171; border-color: rgba(248, 113, 113, 0.35); }
  .bet-btn:disabled { opacity: 0.35; cursor: not-allowed; }

  .signal-glow-p {
    background: rgba(56, 189, 248, 0.24) !important;
    border: 1.5px solid #38bdf8 !important;
    box-shadow: 0 0 10px rgba(56, 189, 248, 0.35);
  }
  .signal-glow-t {
    background: rgba(34, 197, 94, 0.24) !important;
    border: 1.5px solid #22c55e !important;
    box-shadow: 0 0 10px rgba(34, 197, 94, 0.35);
  }
  .signal-glow-b {
    background: rgba(248, 113, 113, 0.24) !important;
    border: 1.5px solid #f87171 !important;
    box-shadow: 0 0 10px rgba(248, 113, 113, 0.35);
  }

  .active-bet-strip {
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: rgba(245, 158, 11, 0.16);
    border: 1px solid rgba(245, 158, 11, 0.5);
    color: #fbbf24;
    padding: 7px 10px;
    border-radius: 6px;
    font-size: 11px;
    font-family: monospace;
  }
  .cancel-bet-btn {
    background: #ef4444;
    color: #fff;
    border: none;
    border-radius: 4px;
    padding: 4px 8px;
    font-size: 10px;
    font-weight: 800;
    cursor: pointer;
  }

  .session-halted {
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: rgba(239, 68, 68, 0.16);
    border: 1px solid rgba(239, 68, 68, 0.45);
    color: #fca5a5;
    padding: 7px 10px;
    border-radius: 6px;
    font-size: 11px;
    font-weight: 800;
  }
  .restart-btn {
    background: #22c55e;
    color: #000;
    border: none;
    border-radius: 4px;
    padding: 4px 8px;
    font-size: 10px;
    font-weight: 800;
    cursor: pointer;
  }

  .modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.8);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 12px;
    z-index: 50;
  }
  .modal-card {
    width: 100%;
    max-width: 460px;
    max-height: 88vh;
    overflow-y: auto;
    background: #18181b;
    border: 1px solid #3f3f46;
    border-radius: 10px;
    padding: 12px;
  }
  .modal-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 10px;
  }
  .modal-header h3 { margin: 0; font-size: 12px; color: #e4e4e7; }
  .close-btn { background: #27272a; color: #a1a1aa; border: none; border-radius: 4px; padding: 4px 8px; cursor: pointer; font-weight: bold; }

  .summary-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 6px;
    margin-bottom: 10px;
  }
  .summary-grid div {
    background: #09090b;
    border: 1px solid #27272a;
    border-radius: 6px;
    padding: 6px;
    display: flex;
    flex-direction: column;
  }
  .summary-grid span { font-size: 9px; color: #71717a; }
  .summary-grid strong { font-size: 11px; font-family: monospace; color: #e4e4e7; }

  .cfg-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-bottom: 10px;
  }
  .cfg-grid label { display: flex; flex-direction: column; gap: 3px; font-size: 10px; color: #a1a1aa; }
  .cfg-grid input, .cfg-grid select {
    background: #09090b;
    color: #fff;
    border: 1px solid #3f3f46;
    border-radius: 5px;
    padding: 6px 8px;
    font-size: 12px;
    font-family: monospace;
  }
  .apply-btn {
    width: 100%;
    padding: 9px;
    background: #22c55e;
    color: #000;
    border: none;
    border-radius: 6px;
    font-weight: 800;
    font-size: 11px;
    cursor: pointer;
    margin-bottom: 10px;
  }

  .ledger-box h4 { margin: 0 0 6px 0; font-size: 10px; color: #a1a1aa; }
  .empty-ledger { font-size: 11px; color: #71717a; margin: 0; }
  .ledger-list { display: flex; flex-direction: column; gap: 4px; max-height: 160px; overflow-y: auto; }
  .ledger-row {
    display: flex;
    justify-content: space-between;
    background: #09090b;
    border: 1px solid #27272a;
    border-radius: 4px;
    padding: 5px 8px;
    font-size: 11px;
    font-family: monospace;
  }
  .l-target.player { color: #38bdf8; font-weight: 700; }
  .l-target.banker { color: #f87171; font-weight: 700; }
  .l-target.tie { color: #22c55e; font-weight: 700; }
  .l-src { color: #71717a; font-size: 10px; }
  .l-pnl.pos { color: #22c55e; font-weight: 700; }
  .l-pnl.neg { color: #f87171; font-weight: 700; }
</style>
