<script lang="ts">
  const KEY = '@BacBoCore:aceite-v1';

  function read(): boolean {
    try {
      return localStorage.getItem(KEY) !== null;
    } catch {
      return false;
    }
  }

  let accepted = read();
  let adult = false;
  let aware = false;

  function accept() {
    if (!adult || !aware) return;
    try {
      localStorage.setItem(KEY, new Date().toISOString());
    } catch {
      // Sem armazenamento: o aviso volta na próxima abertura.
    }
    accepted = true;
  }
</script>

{#if !accepted}
  <div class="gate" role="dialog" aria-modal="true" aria-labelledby="gate-title">
    <div class="card">
      <h2 id="gate-title">Antes de começar</h2>
      <p>Este app <strong>registra rodadas e simula apostas</strong>. Ele não faz apostas reais.</p>
      <ul>
        <li>Os padrões descrevem o que já saiu e <strong>não preveem a próxima rodada</strong>.</li>
        <li>A casa tem vantagem. Quem aposta dinheiro tende a perder com o tempo.</li>
        <li>Aposta não é renda nem investimento. Não tente recuperar perdas.</li>
      </ul>
      <p>Se o jogo estiver causando problemas, procure os Jogadores Anônimos ou um serviço de saúde do SUS.</p>
      <label><input type="checkbox" bind:checked={adult} /> Tenho 18 anos ou mais.</label>
      <label><input type="checkbox" bind:checked={aware} /> Entendi que posso perder dinheiro e que não há garantia de acerto.</label>
      <button disabled={!adult || !aware} on:click={accept}>Entrar</button>
    </div>
  </div>
{/if}

<style>
  .gate { position: fixed; inset: 0; z-index: 1000; background: #09090b; overflow-y: auto; padding: 16px; }
  .card { max-width: 440px; margin: 0 auto; font-size: 14px; line-height: 1.5; color: #e4e4e7; }
  h2 { font-size: 20px; }
  label { display: flex; gap: 10px; align-items: flex-start; margin: 14px 0; }
  input { width: 20px; height: 20px; flex: none; }
  button { width: 100%; padding: 14px; border: none; border-radius: 8px; background: #22c55e; color: #000; font-weight: 800; font-size: 15px; }
  button:disabled { background: #27272a; color: #71717a; }
</style>
