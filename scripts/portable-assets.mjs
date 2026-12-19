import { gunzipSync } from 'node:zlib';
import { wrappingKey } from '../src/access/key.ts';
import { configuredName } from './login.mjs';

/** Verify the shipped offline art against the same key and payload used by the browser. */
export async function portableAssets(html) {
  const section = id => {
    const tag = 'id="' + id + '"';
    const start = html.indexOf(tag);
    if (start < 0) throw Error('Missing portable ' + id);
    return html.slice(html.indexOf('>', start) + 1, html.indexOf('</script>', start));
  };
  const decode = s => Buffer.from(s, 'base64');
  const { salt, iv, wrapped } = JSON.parse(section('envelope'));
  const key = await crypto.subtle.unwrapKey('raw', decode(wrapped),
    await wrappingKey(configuredName(), decode(salt)), 'AES-KW', 'AES-GCM', false, ['decrypt']);
  const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode(iv) }, key, decode(section('story')));
  const program = gunzipSync(data).toString('utf8');
  const prefix = 'window.NE_ASSETS=';
  if (!program.startsWith(prefix)) throw Error('Missing portable image map');
  return JSON.parse(program.slice(prefix.length, program.indexOf('};') + 1));
}
