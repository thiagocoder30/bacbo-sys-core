<script lang="ts">
  import type { SessionSnapshot } from '../../core/entities/Session';
  import { askConfirm } from '../stores/confirmStore';
  import { gameStore } from '../stores/gameStore';
  import { createBackup, restoreBackup } from '../../infrastructure/database/backupStorage';

  export let getSession: () => SessionSnapshot | null;
  let message = '';

  async function download() {
    try {
      const data = await createBackup($gameStore.rounds, getSession());
      const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `bacbo-backup-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      message = `Backup com ${data.rounds.length} rodadas enviado para Downloads.`;
    } catch (e) {
      message = e instanceof Error ? e.message : 'Falha ao gerar o backup.';
    }
  }

  async function restore(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const ok = await askConfirm(
      'Restaurar backup',
      'Todos os dados deste aparelho serão substituídos pelos do arquivo.',
      'Restaurar'
    );
    if (!ok) return;
    try {
      await restoreBackup(await file.text());
      location.reload();
    } catch (e) {
      message = e instanceof Error ? e.message : 'Falha ao restaurar.';
    }
  }
</script>

<section class="backup">
  <strong>Backup dos dados</strong>
  <p>Os dados ficam só neste aparelho. Guarde uma cópia de vez em quando.</p>
  <button on:click={download}>Baixar backup</button>
  <label>Restaurar de um arquivo<input type="file" accept=".json,application/json" on:change={restore} /></label>
  {#if message}<p>{message}</p>{/if}
</section>

<style>
  .backup { border: 1px solid #27272a; border-radius: 8px; padding: 10px; margin: 6px 0; font-size: 13px; }
  button { width: 100%; padding: 12px; background: #27272a; color: #fff; border: 1px solid #22c55e; border-radius: 6px; font-weight: 700; }
  label { display: flex; flex-direction: column; gap: 6px; margin-top: 12px; color: #a1a1aa; }
</style>
