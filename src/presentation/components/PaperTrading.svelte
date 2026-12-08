<script lang="ts">
  import type { WinnerState } from '../../core/entities/Round';

  export let balance: number;
  export let activeBet: { target: WinnerState; amount: number; payoutOdds: number } | null;
  export let onPlaceBet: (target: WinnerState) => void;
  export let onReset: () => void;

  const STAKE = 10;
</script>

<div class="paper-panel">
  <div class="paper-header">
    <h3>PAPER TRADING (BAC BO OFICIAL)</h3>
    <button class="reset-paper" on:click={onReset}>↺ RESET</button>
  </div>

  <div class="paper-balance">
    <span class="pb-label">SALDO</span>
    <span class="pb-value">${balance.toFixed(2)}</span>
  </div>

  {#if activeBet}
    <div class="paper-active">
      <span class="pa-tag {activeBet.target.toLowerCase()}">{activeBet.target}</span>
      <span class="pa-amount">${activeBet.amount.toFixed(2)}</span>
      <span class="pa-odds">@ {activeBet.target === 'TIE' ? '4:1–88:1' : '1:1'}</span>
    </div>
    <p class="paper-hint">Aguardando reconciliação no próximo round (Push Tie = 90%)…</p>
  {:else}
    <div class="paper-actions">
      <button class="bet-btn player" on:click={() => onPlaceBet('PLAYER')} disabled={balance < STAKE}>
        PLAYER <small>1:1</small>
      </button>
      <button class="bet-btn banker" on:click={() => onPlaceBet('BANKER')} disabled={balance < STAKE}>
        BANKER <small>1:1</small>
      </button>
      <button class="bet-btn tie" on:click={() => onPlaceBet('TIE')} disabled={balance < STAKE}>
        TIE <small>4:1–88:1</small>
      </button>
    </div>
    <p class="paper-hint">Aposta fixa: ${STAKE.toFixed(2)} • Empate devolve 90% em P/B</p>
  {/if}
</div>

<style>
  .paper-panel { background: #18181b; border: 1px solid #27272a; border-radius: 10px; padding: 12px; margin-top: 12px; }
  .paper-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; padding-bottom: 8px; border-bottom: 1px solid #27272a; }
  .paper-header h3 { margin: 0; font-size: 10px; font-weight: 800; color: #a1a1aa; letter-spacing: 0.5px; }
  .reset-paper { background: #27272a; color: #a1a1aa; border: none; padding: 4px 8px; border-radius: 4px; font-size: 10px; cursor: pointer; font-weight: 700; }
  .paper-balance { display: flex; justify-content: space-between; align-items: baseline; background: #09090b; padding: 8px 10px; border-radius: 6px; margin-bottom: 10px; }
  .pb-label { font-size: 9px; color: #71717a; text-transform: uppercase; font-weight: 700; }
  .pb-value { font-size: 16px; font-weight: 800; color: #22c55e; font-family: monospace; }
  .paper-actions { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .bet-btn { padding: 10px 6px; border: 1px solid transparent; border-radius: 6px; font-weight: 700; font-size: 11px; cursor: pointer; display: flex; flex-direction: column; gap: 2px; align-items: center; }
  .bet-btn small { font-size: 9px; opacity: 0.75; font-weight: 600; }
  .bet-btn:disabled { opacity: 0.4; cursor: not-allowed; }
  .bet-btn.player { background: rgba(56, 189, 248, 0.15); color: #38bdf8; border-color: rgba(56, 189, 248, 0.4); }
  .bet-btn.banker { background: rgba(248, 113, 113, 0.15); color: #f87171; border-color: rgba(248, 113, 113, 0.4); }
  .bet-btn.tie { background: rgba(34, 197, 94, 0.15); color: #22c55e; border-color: rgba(34, 197, 94, 0.4); }
  .paper-active { display: flex; align-items: center; gap: 8px; background: #09090b; padding: 8px 10px; border-radius: 6px; margin-bottom: 4px; }
  .pa-tag { font-size: 10px; font-weight: 800; padding: 2px 6px; border-radius: 4px; }
  .pa-tag.player { background: rgba(56, 189, 248, 0.2); color: #38bdf8; }
  .pa-tag.banker { background: rgba(248, 113, 113, 0.2); color: #f87171; }
  .pa-tag.tie { background: rgba(34, 197, 94, 0.2); color: #22c55e; }
  .pa-amount { font-family: monospace; font-weight: 700; color: #e4e4e7; font-size: 12px; }
  .pa-odds { font-family: monospace; color: #71717a; font-size: 11px; }
  .paper-hint { margin: 6px 0 0; font-size: 9px; color: #71717a; text-align: center; }
</style>
