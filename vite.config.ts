import { defineConfig } from 'vite';
import { masterScriptPlugin } from './scripts/script-source.mjs';
import { applyIdentity, GAME_SLUG } from './src/core/identity';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { loginFiles, protectPage } from './scripts/login.mjs';
import { bundle } from './scripts/build-portable.mjs';

export default defineConfig(({ mode }) => ({
  plugins: [
    masterScriptPlugin(),
    {
      name: `${GAME_SLUG}-login`,
      transformIndexHtml: {
        order: 'post',
        async handler(html, ctx) {
          if (path.resolve(ctx.filename) !== path.resolve('index.html')) return;
          const shell = applyIdentity(html);
          if (!ctx.server) return shell;
          const entryScript = shell.match(/<script [^>]*src="[^"]*\/src\/main\.ts[^"]*"><\/script>/)?.[0];
          return (await protectPage({ shell, entryScript }, 'dev', bundle)).html;
        },
      },
      generateBundle: {
        order: 'post',
        async handler(_, output) {
          const index = output['index.html'];
          const entries = Object.values(output).filter(file => file.type === 'chunk');
          if (index?.type !== 'asset' || entries.length !== 1 || !entries[0].isEntry)
            throw Error('Expected a single Phaser entry and index.html for the protected build');
          const entry = entries[0];
          const html = String(index.source);
          const tag = html.match(/<script [^>]*src="[^"]+"><\/script>/)?.[0];
          if (!tag?.includes(entry.fileName)) throw Error('Cannot locate the Phaser entry in index.html');
          // Vite places the module in the head. Mount the form after the title
          // so its controls exist before the login script runs.
          const shell = html.replace(tag, '').replace('</body>', tag + '</body>');
          const page = await protectPage({ shell, entryScript: tag, program: entry.code }, 'vite', bundle);
          delete output[entry.fileName];
          index.source = page.html;
          this.emitFile({ type: 'asset', fileName: 'story.bin', source: page.encrypted });
          for (const [fileName, source] of Object.entries(loginFiles))
            this.emitFile({ type: 'asset', fileName, source: fs.readFileSync(source) });
        },
      },
    },
    { name: `${GAME_SLUG}-runtime-assets`, generateBundle() {
      const { assets } = vm.runInNewContext(bundle('src/content/scenes.ts'));
      for (const file of new Set<string>(Object.values(assets) as string[]))
        this.emitFile({ type: 'asset', fileName: file, source: fs.readFileSync('public/' + file) });
    } },
  ],
  base: mode === 'pages' ? '/NE/' : './',
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  build: {
    outDir: mode === 'pages' ? 'dist-pages' : 'dist',
    target: 'es2022', chunkSizeWarningLimit: 1800, copyPublicDir: false,
  },
}));
