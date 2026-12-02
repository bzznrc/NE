import { defineConfig } from 'vite';
import { masterScriptPlugin } from './scripts/script-source.mjs';
import { applyIdentity, GAME_SLUG } from './src/core/identity';
import fs from 'node:fs';
import vm from 'node:vm';
import { bundle } from './scripts/build-portable.mjs';

export default defineConfig({
  plugins: [
    masterScriptPlugin(),
    { name: `${GAME_SLUG}-identity`, transformIndexHtml: applyIdentity },
    { name: `${GAME_SLUG}-runtime-assets`, generateBundle() {
      const { assets } = vm.runInNewContext(bundle('src/content/scenes.ts'));
      for (const file of new Set<string>(Object.values(assets) as string[]))
        this.emitFile({ type: 'asset', fileName: file, source: fs.readFileSync('public/' + file) });
    } },
  ],
  base: './',
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 1800, copyPublicDir: false },
});
