import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { protectedGame } from './build-portable.mjs';
import { loginFiles } from './login.mjs';

const { html, encrypted } = await protectedGame('publish');

// A separate allowlisted folder prevents accidentally packaging the original,
// playable export or personal reference material. Never copy a public directory.
const files = {
  'index.html': html, 'story.bin': encrypted,
  ...Object.fromEntries(Object.entries(loginFiles).map(([file, source]) => [file, fs.readFileSync(source)])),
};
fs.mkdirSync('publish', { recursive: true });
const extra = fs.readdirSync('publish').filter(file => !Object.hasOwn(files, file));
if (extra.length) throw Error('Unexpected files in publish/. Move them before packaging: ' + extra.join(', '));
for (const [file, contents] of Object.entries(files)) fs.writeFileSync('publish/' + file, contents);
fs.mkdirSync('preview', { recursive: true });
const zip = 'preview/Nur-and-Enrico.zip';
const python = fs.existsSync('.tools/python-v2/python.exe') ? '.tools/python-v2/python.exe'
  : process.platform === 'win32' ? 'python' : 'python3';
const pack = spawnSync(python, ['-m', 'zipfile', '-c', zip, ...Object.keys(files).map(file => 'publish/' + file)],
  { stdio: 'inherit', windowsHide: true });
if (pack.status !== 0) throw pack.error ?? Error('Unable to create the upload ZIP.');
console.log('Protected static site in publish/ and ' + zip);
