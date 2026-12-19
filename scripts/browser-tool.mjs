// Shared invocation is deliberately ordinary: installed Edge, no downloaded
// browser dependency, and no hard-coded Linux chromium path.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { configuredName } from './login.mjs';
import { chromium } from 'playwright';
export function launchBrowser(options = {}) {
  return process.platform === 'win32'
    ? chromium.launch({ channel: 'msedge', headless: true, ...options })
    : chromium.launch({ headless: true, ...options });
}

// Exercise the same form as players. Never send the local name to a remote
// target, even if a review URL redirects away from the game.
export async function enterGroupName(page, { back = false } = {}) {
  // A Back-cache restore keeps the already unlocked session.
  if (back) {
    await page.waitForFunction(() => window.__NE__ || document.querySelector('#group-name'));
    if (await page.evaluate(() => !!window.__NE__)) return;
  }
  const url = new URL(page.url());
  const local = url.protocol === 'file:' ? fileURLToPath(url) === path.resolve('preview/PLAY.html')
    : ['localhost', '127.0.0.1'].includes(url.hostname);
  if (!local) throw Error('Login fixtures require a local game URL');
  const field = page.locator('#entry #group-name');
  await field.waitFor();
  if (await page.evaluate(() => !!window.__NE__ || !document.querySelector('#title-screen').hidden))
    throw Error('Game started before login');
  await field.fill(configuredName());
  await field.press('Enter');
  await page.waitForSelector('#entry', { state: 'detached', timeout: 60000 });
}

export async function openGame(page, url, options) {
  if (url) await page.goto(url, options);
  else await page.reload();
  await enterGroupName(page);
}
