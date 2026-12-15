import { execFileSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { applyIdentity } from '../src/core/identity.ts';

const game = 'http://127.0.0.1:5173/';
const debuggerUrl = 'http://127.0.0.1:9237';
const profile = path.resolve('.tools/edge-debug');

async function waitFor(probe, description, child) {
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    const result = await probe();
    if (result) return result;
    if (child?.exitCode != null) throw Error(`${description}: process exited (${child.exitCode})`);
    await delay(150);
  }
  throw Error(`Timed out waiting for ${description}`);
}

function start(executable, args) {
  const child = spawn(executable, args, { detached: true, stdio: 'ignore', windowsHide: true });
  child.unref();
  return child;
}

async function read(url) {
  try { return await fetch(url, { signal: AbortSignal.timeout(1500) }); }
  catch { return undefined; }
}

async function serverReady() {
  const response = await read(game);
  if (!response) return false;
  const html = await response.text();
  if (!html.includes('/@vite/client') || !html.includes(applyIdentity('<title>__GAME_NAME__</title>'))) {
    throw Error('Port 5173 is serving a different application.');
  }
  return true;
}

if (!await serverReady()) {
  await waitFor(serverReady, 'the NE development server', start(process.execPath, ['scripts/dev-server.mjs']));
}
if (process.argv.includes('--server-only')) process.exit(0);

const targets = async () => {
  const response = await read(debuggerUrl + '/json/list');
  if (!response) return undefined;
  if (!response.ok) throw Error('Port 9237 is occupied by a different service.');
  return response.json();
};
const findGame = pages => pages?.find(p => p.type === 'page' && p.url.startsWith(game) && p.webSocketDebuggerUrl);
const pages = await targets();
let target = findGame(pages);
if (!pages) {
  const edge = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA]
    .filter(Boolean).map(root => path.join(root, 'Microsoft/Edge/Application/msedge.exe')).find(existsSync);
  if (!edge) throw Error('Microsoft Edge was not found.');
  start(edge, ['--remote-debugging-port=9237', `--user-data-dir=${profile}`, '--no-first-run',
    '--no-default-browser-check', '--disable-sync', '--disable-background-mode', '--edge-skip-compat-layer-relaunch', game]);
  // Edge advertises its debugger before its startup tab exists. Let that tab
  // finish opening, otherwise creating a second tab races the first launch.
  target = await waitFor(async () => findGame(await targets()), 'the first NE browser tab');
} else if (!target) {
  // Only create a tab in the workspace profile, even if another tool has
  // taken the configured port. An existing game tab can simply be activated.
  const command = execFileSync('powershell.exe', ['-NoProfile', '-Command',
    "$owner = (Get-NetTCPConnection -LocalPort 9237 -State Listen | Select-Object -First 1).OwningProcess; (Get-CimInstance Win32_Process -Filter \"ProcessId=$owner\").CommandLine"],
    { windowsHide: true, encoding: 'utf8' });
  const directory = command.match(/"--user-data-dir=([^"]+)"|--user-data-dir="([^"]+)"|--user-data-dir=([^\s"]+)/i);
  const currentProfile = directory?.slice(1).find(Boolean);
  if (!currentProfile || path.resolve(currentProfile).toLowerCase() !== profile.toLowerCase()) {
    throw Error('Port 9237 belongs to a different browser profile.');
  }
  const response = await fetch(debuggerUrl + '/json/new?' + encodeURIComponent(game), { method: 'PUT' });
  if (!response.ok) throw Error(`Edge could not open the game (${response.status})`);
  target = await waitFor(async () => findGame(await targets()), 'the new NE browser tab');
}
const activated = await fetch(debuggerUrl + '/json/activate/' + target.id);
if (!activated.ok) throw Error(`Edge could not activate the game tab (${activated.status})`);
