import { defineConfig } from 'vite';
import { masterScriptPlugin } from './scripts/script-source.mjs';
import { applyIdentity, GAME_SLUG } from './src/core/identity';

export default defineConfig({
  plugins: [
    masterScriptPlugin(),
    { name: `${GAME_SLUG}-identity`, transformIndexHtml: applyIdentity },
  ],
  base: './',
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 1800 },
});
