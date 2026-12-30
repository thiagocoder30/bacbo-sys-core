import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    svelte(),
    VitePWA({
      registerType: 'autoUpdate',
      /**
       * Fix Termux (aarch64-android):
       * workbox-build@7.4.1 usa @rollup/plugin-terser@1.0.0, que executa
       * o Terser em Worker thread. No Termux o Worker não resolve os
       * renderChunk hooks antes do Rollup fechar → "Unfinished hook action(s)".
       *
       * `mode: 'development'` desabilita o Terser APENAS no service worker.
       * O bundle principal continua minificado pelo esbuild (padrão Vite).
       * Delta: SW ~2-3 KB maior. Comportamento idêntico.
       */
      workbox: {
        mode: 'development'
      },
      manifest: {
        name: 'BacBo.Sys Core',
        short_name: 'BacBo.Sys',
        description: 'Registro e simulador de padrões (paper trading)',
        theme_color: '#09090b',
        background_color: '#09090b',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          { src: '/icon.svg', sizes: '192x192 512x512', type: 'image/svg+xml', purpose: 'any maskable' }
        ]
      }
    })
  ],
});
