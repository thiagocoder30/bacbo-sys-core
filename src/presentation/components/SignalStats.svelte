<script lang="ts">
  import type { StrategyStats } from '../../application/signal-log/SignalLog';
  export let stats: StrategyStats[];
  export let onClear: () => void;
  export let title = 'Acerto medido (sem empates)';
  const pct = (v: number) => `${(v * 100).toFixed(0)}%`;
</script>

<section class="stats">
  <div class="head">
    <strong>{title}</strong>
    {#if stats.length}<button on:click={onClear}>Zerar</button>{/if}
  </div>
  {#each stats as s}
    <div class="row">
      <span>{s.strategy}</span>
      <span>{s.hits + s.misses ? pct(s.rate) : '-'} em {s.hits + s.misses} ({pct(s.low)}–{pct(s.high)}), {s.ties} emp.</span>
      <em>{s.reading}</em>
    </div>
  {:else}
    <div class="row">Nenhum sinal registrado ainda.</div>
  {/each}
</section>

<style>
  .stats { border: 1px solid #27272a; border-radius: 6px; padding: 6px 8px; margin: 6px 0; font-size: 12px; }
  .head { display: flex; justify-content: space-between; align-items: center; }
  .head button { background: transparent; color: #a1a1aa; border: 1px solid #3f3f46; border-radius: 4px; font-size: 12px; }
  .row { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px; padding-top: 4px; }
  em { color: #a1a1aa; }
</style>
