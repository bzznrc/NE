import { groupName, wrappingKey } from './key';

const gate = document.querySelector<HTMLElement>('#entry')!;
const form = gate.querySelector('form')!;
const input = form.querySelector('input')!;
const button = form.querySelector('button')!;
const status = gate.querySelector<HTMLElement>('[role=status]')!;
const config: {salt: string; iv: string; wrapped: string; letters: number} =
  JSON.parse(document.querySelector('#envelope')!.textContent!);
const bytes = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
input.style.setProperty('--letters', String(config.letters));
let pending = false;
let timer = 0;

function reset() {
  form.removeAttribute('aria-busy');
  form.classList.remove('miss', 'open');
  input.removeAttribute('aria-invalid');
  status.textContent = '';
}

function retry(message: string, wrong = false) {
  reset();
  pending = false;
  input.readOnly = false;
  button.disabled = false;
  if (wrong) {
    input.setAttribute('aria-invalid', 'true');
    form.classList.add('miss');
    input.focus();
    input.select();
  }
  status.textContent = message;
  status.scrollIntoView({ block: 'nearest' });
}

async function start(key: CryptoKey) {
  const response = await fetch('./story.bin?v=' + encodeURIComponent(config.iv));
  if (!response.ok) throw Error('Game file unavailable');
  const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(config.iv) },
    key, await response.arrayBuffer());
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
  const url = URL.createObjectURL(new Blob([await new Response(stream).blob()], { type: 'text/javascript' }));
  try {
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.onload = () => resolve();
      script.onerror = reject;
      script.src = url;
      document.body.append(script);
    });
  } finally { URL.revokeObjectURL(url); }
  const title = document.getElementById('title-screen')!;
  const loading = document.getElementById('loading')!;
  const ready = () => {
    if (title.hidden && !loading.textContent?.startsWith('Unable to start')) return;
    observer.disconnect();
    gate.classList.add('leaving');
    window.setTimeout(() => gate.remove(), 350);
  };
  const observer = new MutationObserver(ready);
  observer.observe(title, { attributes: true });
  observer.observe(loading, { childList: true });
  ready();
}

async function unlock() {
  window.clearTimeout(timer);
  if (pending) return;
  reset();
  const name = groupName(input.value);
  if (name.length !== config.letters) return retry('Nome del gruppo?', true);
  pending = true;
  input.readOnly = true;
  button.disabled = true;
  form.setAttribute('aria-busy', 'true');
  try {
    const key = await wrappingKey(name, bytes(config.salt));
    let gameKey: CryptoKey;
    try {
      gameKey = await crypto.subtle.unwrapKey('raw', bytes(config.wrapped), key,
        'AES-KW', 'AES-GCM', false, ['decrypt']);
    } catch { return retry('Riprova!', true); }
    form.classList.add('open');
    input.blur();
    status.textContent = 'Apertura…';
    status.scrollIntoView({ block: 'nearest' });
    await start(gameKey);
    input.value = '';
  } catch {
    retry('Connessione? Riprova.');
  }
}

// Never put the name in a URL, a saved preference or the game save.
form.addEventListener('submit', event => { event.preventDefault(); void unlock(); });
input.addEventListener('input', event => {
  window.clearTimeout(timer);
  if (pending) return;
  reset();
  if (!(event as InputEvent).isComposing && groupName(input.value).length === config.letters)
    timer = window.setTimeout(unlock, 320);
});
if (!window.crypto?.subtle || !window.DecompressionStream) {
  input.disabled = button.disabled = true;
  status.textContent = 'Apri con un browser aggiornato su HTTPS.';
} else if (matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true });
