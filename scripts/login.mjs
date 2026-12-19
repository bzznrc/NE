import fs from 'node:fs';
import { parseEnv } from 'node:util';
import { gzipSync } from 'node:zlib';
import { groupName, wrappingKey } from '../src/access/key.ts';

export const loginFiles = {
  'group.png': 'src/access/group.png',
  'wallpaper.svg': 'src/access/wallpaper.svg',
  'trip.png': 'art-source/narrative/access/trip.png',
  'matcha.png': 'art-source/narrative/access/matcha.png',
  'nur.webp': 'public/assets/ui/nur-portrait.webp',
  'piazza.webp': 'public/assets/modena/pomposa-backdrop.webp',
};

export function configuredName() {
  const local = fs.existsSync('.env.local') ? parseEnv(fs.readFileSync('.env.local', 'utf8')) : {};
  const name = groupName(process.env.NE_GROUP_NAME ?? local.NE_GROUP_NAME ?? '');
  if (!name) throw Error('Set NE_GROUP_NAME in .env.local or the build environment before launching or building.');
  return name;
}

const base64 = bytes => Buffer.from(bytes).toString('base64');
const read = file => fs.readFileSync('src/access/' + file, 'utf8');

// Every entry uses the same form and key check. Only the local Vite server
// loads live source modules. All packaged game programs are encrypted.
export async function protectPage({ shell, entryScript, program }, format, bundle) {
  if (!entryScript || !shell.includes(entryScript)) throw Error('Game entry script missing');
  const name = configuredName();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
  const wrapped = await crypto.subtle.wrapKey('raw', key, await wrappingKey(name, salt), 'AES-KW');
  const config = { salt: base64(salt), iv: base64(iv), wrapped: base64(wrapped), letters: name.length, format };
  const encrypted = format === 'dev' ? null :
    Buffer.from(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, gzipSync(program)));

  let css = read('chat.css');
  let chat = read('chat.html');
  if (format === 'portable' || format === 'dev') {
    for (const [file, source] of Object.entries(loginFiles)) {
      const type = file.endsWith('.svg') ? 'svg+xml' : file.split('.').pop();
      const url = format === 'dev' ? '/' + source.replace(/^public\//, '') :
        'data:image/' + type + ';base64,' + base64(fs.readFileSync(source));
      chat = chat.replaceAll('./' + file, () => url);
      css = css.replaceAll('./' + file, () => url);
    }
  }
  const embedded = format === 'portable'
    ? '<script id="story" type="application/octet-stream">' + base64(encrypted) + '</script>' : '';
  const html = shell.replace('</head>', () => '<style>' + css + '</style></head>')
    .replace(entryScript, () => chat +
      '<script type="application/json" id="envelope">' + JSON.stringify(config) + '</script>' +
      embedded + '<script>' + bundle('src/access/entry.ts') + '</script>');
  return { html, encrypted };
}
