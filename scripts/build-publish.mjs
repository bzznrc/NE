import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { resolveConfig } from 'vite';
import { protectedGame } from './build-portable.mjs';
import { loginFiles } from './login.mjs';

const pages = process.argv.includes('--pages') ? await resolveConfig({ mode: 'pages' }, 'build') : null;
const outDir = pages?.build.outDir ?? 'publish';
const { html, encrypted } = await protectedGame('publish');

// A separate allowlisted folder prevents accidentally packaging the original,
// playable export or personal reference material. Never copy a public directory.
const files = {
  // The protected shell loads the chat art and encrypted game relative to the document.
  'index.html': pages ? html.replace('<head>', `<head>\n  <base href="${pages.base}">`) : html,
  'story.bin': encrypted,
  ...Object.fromEntries(Object.entries(loginFiles).map(([file, source]) => [file, fs.readFileSync(source)])),
};
fs.mkdirSync(outDir, { recursive: true });
const extra = fs.readdirSync(outDir).filter(file => !Object.hasOwn(files, file));
if (extra.length) throw Error(`Unexpected files in ${outDir}/. Move them before packaging: ` + extra.join(', '));
for (const [file, contents] of Object.entries(files)) fs.writeFileSync(path.join(outDir, file), contents);
if (pages) {
  console.log(`Protected site for ${pages.base} in ${outDir}/`);
} else {
  fs.mkdirSync('preview', { recursive: true });
  const zip = 'preview/Nur-and-Enrico.zip';
  const python = fs.existsSync('.tools/python-v2/python.exe') ? '.tools/python-v2/python.exe'
    : process.platform === 'win32' ? 'python' : 'python3';
  const pack = spawnSync(python, ['-m', 'zipfile', '-c', zip, ...Object.keys(files).map(file => 'publish/' + file)],
    { stdio: 'inherit', windowsHide: true });
  if (pack.status !== 0) throw pack.error ?? Error('Unable to create the upload ZIP.');
  console.log('Protected static site in publish/ and ' + zip);
}
