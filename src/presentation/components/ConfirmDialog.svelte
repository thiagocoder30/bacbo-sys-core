<script lang="ts">
  import { confirmRequest } from '../stores/confirmStore';

  /** O foco começa em Cancelar, para um Enter acidental não apagar nada. */
  function focusOnOpen(node: HTMLElement) {
    node.focus();
  }

  function onKey(event: KeyboardEvent) {
    if (event.key === 'Escape') $confirmRequest?.resolve(false);
  }
</script>

<svelte:window on:keydown={onKey} />

{#if $confirmRequest}
  <!-- svelte-ignore a11y-click-events-have-key-events -->
  <!-- svelte-ignore a11y-no-static-element-interactions -->
  <div class="backdrop" on:click|self={() => $confirmRequest?.resolve(false)}>
    <div class="card" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-text">
      <h2 id="confirm-title">{$confirmRequest.title}</h2>
      <p id="confirm-text">{$confirmRequest.message}</p>
      <div class="actions">
        <button class="cancel" use:focusOnOpen on:click={() => $confirmRequest?.resolve(false)}>Cancelar</button>
        <button class="ok" on:click={() => $confirmRequest?.resolve(true)}>{$confirmRequest.confirmLabel}</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .backdrop { position: fixed; inset: 0; z-index: 900; background: rgba(0, 0, 0, 0.78); display: flex; align-items: center; justify-content: center; padding: 16px; }
  .card { width: 100%; max-width: 380px; background: #18181b; border: 1px solid #3f3f46; border-radius: 12px; padding: 18px; color: #e4e4e7; }
  h2 { margin: 0 0 8px; font-size: 17px; }
  p { margin: 0 0 18px; font-size: 14px; line-height: 1.5; color: #a1a1aa; }
  .actions { display: flex; gap: 10px; }
  button { flex: 1; padding: 13px; border-radius: 8px; font-size: 14px; font-weight: 800; cursor: pointer; }
  .cancel { background: #27272a; color: #e4e4e7; border: 1px solid #3f3f46; }
  .ok { background: rgba(248, 113, 113, 0.18); color: #f87171; border: 1px solid rgba(248, 113, 113, 0.6); }
</style>
