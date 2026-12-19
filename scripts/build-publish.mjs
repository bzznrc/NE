import fs from 'node:fs';
import { gzipSync } from 'node:zlib';
import { parseEnv } from 'node:util';
import { spawnSync } from 'node:child_process';
import { bundle, portableParts } from './build-portable.mjs';
import { groupName, wrappingKey } from '../src/access/key.ts';

const local = fs.existsSync('.env.local') ? parseEnv(fs.readFileSync('.env.local', 'utf8')) : {};
const name = groupName(process.env.NE_GROUP_NAME ?? local.NE_GROUP_NAME ?? '');
if (!name) throw Error('Set NE_GROUP_NAME in .env.local or the build environment before publishing.');

// A wrong guess fails before downloading the game. A fresh key, IV and salt
// keep each release independent, even when the name stays the same.
const salt = crypto.getRandomValues(new Uint8Array(16));
const iv = crypto.getRandomValues(new Uint8Array(12));
const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
const wrapped = await crypto.subtle.wrapKey('raw', key, await wrappingKey(name, salt), 'AES-KW');
const { shell, entryScript, program } = portableParts();
const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, gzipSync(program));
const base64 = bytes => Buffer.from(bytes).toString('base64');
const config = { salt: base64(salt), iv: base64(iv), wrapped: base64(wrapped), letters: name.length };
const read = file => fs.readFileSync('src/access/' + file, 'utf8');
const html = shell.replace('</head>', () => '<style>' + read('chat.css') + '</style></head>')
  .replace(entryScript, () => read('chat.html') +
    '<script type="application/json" id="envelope">' + JSON.stringify(config) + '</script>' +
    '<script>' + bundle('src/access/entry.ts') + '</script>');

// A separate allowlisted folder prevents accidentally packaging the original,
// playable export or personal reference material. Never copy a public directory.
const files = {
  'index.html': html, 'story.bin': Buffer.from(encrypted),
  'wallpaper.svg': read('wallpaper.svg'),
  'trip.png': fs.readFileSync('art-source/narrative/access/trip.png'),
  'matcha.png': fs.readFileSync('art-source/narrative/access/matcha.png'),
  'nur.webp': fs.readFileSync('public/assets/ui/nur-portrait.webp'),
  'piazza.webp': fs.readFileSync('public/assets/modena/pomposa-backdrop.webp'),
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
