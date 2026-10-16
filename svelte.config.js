import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

export default {
  // O vitePreprocess permite que o Svelte entenda o TypeScript nativamente
  preprocess: vitePreprocess(),
};
