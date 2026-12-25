import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { launchBrowser, enterGroupName } from '../scripts/browser-tool.mjs';
import { finishScript, visitJourney, waitForMemory } from './story-driver.mjs';

const url = new URL(process.env.NE_URL ?? 'http://127.0.0.1:5173/');
const away = new URL('/__ne_smoke_elsewhere', url.protocol === 'file:' ? 'http://127.0.0.1:5173' : url);
const browser = await launchBrowser({ ignoreDefaultArgs: ['--disable-back-forward-cache'] });
const state = page => page.evaluate(() => window.__NE__.snapshot());
const save = page => page.evaluate(() => JSON.parse(localStorage.getItem('ne.v06')));
const button = (page, name) => page.getByRole('button', { name, exact: true });
const errors = [];
const titleImages = process.env.NE_TITLE_EVIDENCE;

async function captureTitle(page, name) {
  if (!titleImages) return;
  await fs.mkdir(titleImages, { recursive: true });
  await page.screenshot({ path: path.join(titleImages, name + '.png') });
}

async function start(page, name) {
  await button(page, name).click();
  await page.waitForFunction(() => {
    const s = window.__NE__.snapshot();
    return s.mode !== 'title' && !s.transitioning;
  });
}

async function clickAction(page, id) {
  const marker = (await state(page)).interactions.find(action => action.id === id);
  assert.ok(marker?.enabled, id);
  const canvas = await page.locator('canvas').boundingBox();
  await page.mouse.click(canvas.x + marker.marker.x * canvas.width / 1672,
    canvas.y + marker.marker.y * canvas.height / 941);
}

async function clickTravel(page, direction, destination) {
  await clickAction(page, '@' + direction);
  await page.waitForFunction(scene => {
    const s = window.__NE__.snapshot();
    return s.scene === scene && !s.transitioning;
  }, destination);
}

try {
  const context = await browser.newContext({ viewport: { width: 1100, height: 620 } });
  await context.routeWebSocket('**', socket => socket.onMessage(() => {}));
  context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
  await context.addInitScript(() => {
    window.addEventListener('pageshow', event => { window.__smokeRestored = event.persisted; });
  });
  await context.route(away.href, route => route.fulfill({ contentType: 'text/html', body: '<title>Other page</title>' }));
  const olderTab = await context.newPage();
  await olderTab.addInitScript(() => {
    if (sessionStorage.getItem('ne-smoke-fixture')) return;
    sessionStorage.setItem('ne-smoke-fixture', '1');
    localStorage.setItem('ne.v06', JSON.stringify({
      version: 6, sceneId: 'amsterdam-apartment', visited: ['amsterdam-apartment'],
      memories: ['future-smoke-memory'], scenes: { 'amsterdam-apartment': {
        completedConversation: false, observations: ['future-observation'], player: { x: 1014, y: 814 },
      } }, activityBests: { climb: 4321 },
    }));
  });
  await olderTab.goto(url.href);
  const field = olderTab.locator('#group-name');
  assert.equal(await field.inputValue(), '');
  assert.equal(await olderTab.locator('#entry h1').innerText(), 'Login');
  const beforeLogin = await save(olderTab);
  await field.press('Enter');
  await olderTab.locator('#group-name[aria-invalid=true]').waitFor();
  assert.deepEqual(await save(olderTab), beforeLogin);
  await enterGroupName(olderTab);
  console.log('PASS Login precedes the game and rejected input leaves the save intact');
  assert.equal(await olderTab.title(), 'Nur & Enrico');
  assert.equal((await state(olderTab)).mode, 'title');
  assert.equal(await button(olderTab, 'Continue').isVisible(), true);
  await captureTitle(olderTab, 'title');
  const untouched = await save(olderTab);
  await button(olderTab, 'New Game').dblclick();
  assert.equal((await state(olderTab)).mode, 'title');
  assert.deepEqual(await save(olderTab), untouched);
  if (!await button(olderTab, 'Start over').isVisible()) await button(olderTab, 'New Game').click();
  assert.ok(await button(olderTab, 'Start over').isVisible());
  assert.equal(await olderTab.evaluate(() => document.activeElement?.textContent), 'Cancel');
  await captureTitle(olderTab, 'confirm-restart');
  await olderTab.keyboard.press('Escape');
  await button(olderTab, 'Journey').click();
  assert.equal((await state(olderTab)).mode, 'journey');
  await olderTab.keyboard.press('Escape');
  assert.equal((await state(olderTab)).mode, 'title');
  const muted = (await state(olderTab)).music.muted;
  await olderTab.keyboard.press('v');
  assert.equal((await state(olderTab)).music.muted, !muted);
  await olderTab.keyboard.press('v');
  assert.deepEqual(await save(olderTab), untouched);
  await start(olderTab, 'Continue');
  const first = await state(olderTab);
  assert.equal(first.scene, 'amsterdam-apartment');
  assert.equal(first.script.currentSectionId, 'unpack');
  assert.notDeepEqual([first.player.x,first.player.y],[1014,814]);
  assert.equal((await save(olderTab)).scenes['amsterdam-apartment'].player,undefined);
  assert.ok(first.memories.includes('future-smoke-memory'));
  assert.ok(first.observations.includes('future-observation'));
  console.log('PASS The title preserves progress and Continue starts Amsterdam from the opening');

  const tab = await context.newPage();
  await tab.goto(url.href); await enterGroupName(tab);
  await visitJourney(tab, 'modena-2019');
  assert.equal((await state(tab)).script.currentSectionId, 'greet');
  await tab.waitForFunction(() => window.__NE__.snapshot().script.currentSectionId === 'greet');
  await finishScript(tab);
  await tab.reload(); await enterGroupName(tab); await start(tab, 'Continue');
  assert.equal((await state(tab)).script.currentSectionId, 'greet');
  await finishScript(tab);
  assert.ok(!(await state(tab)).interactions.some(action => action.id === 'enrico'));
  await clickAction(tab, '@next');
  await finishScript(tab);
  await tab.waitForFunction(()=>window.__NE__.snapshot().scene==='windsor-town'&&!window.__NE__.snapshot().transitioning);
  await clickTravel(tab, 'previous', 'modena-2019');
  assert.equal((await state(tab)).script.currentSectionId, 'greet');
  console.log('PASS Both Continue and a return to Modena replay the greeting');

  await visitJourney(tab, 'windsor-town');
  await finishScript(tab);
  await clickAction(tab, '@next');
  await waitForMemory(tab, 'windsor-drinks');
  await tab.keyboard.press('j');
  assert.equal((await state(tab)).mode, 'journey');
  await tab.keyboard.press('Escape');
  await waitForMemory(tab, 'windsor-drinks');
  assert.equal((await save(tab)).currentVisit, undefined);
  await tab.reload(); await enterGroupName(tab); await start(tab, 'Continue');
  assert.equal((await state(tab)).script.currentSectionId, 'phone');
  await finishScript(tab);
  await clickAction(tab, '@next');
  await waitForMemory(tab, 'windsor-drinks');
  assert.ok((await state(tab)).memories.includes('future-smoke-memory'));
  await tab.keyboard.press('Space');
  await tab.waitForFunction(() => {
    const s = window.__NE__.snapshot();
    return s.scene === 'windsor-long-walk' && !s.transitioning;
  });
  console.log('PASS Close keeps the memory on screen and Continue starts at the Windsor call');

  await visitJourney(tab, 'vonder-apartment', 13);
  await tab.reload(); await enterGroupName(tab); await start(tab, 'Continue');
  assert.equal((await state(tab)).storyFlowIndex, 13);
  await visitJourney(tab, 'tenerife-coast');
  await finishScript(tab);
  await clickAction(tab, '@next');
  await tab.waitForFunction(() => !!window.__NE__.snapshot().interlude);
  await tab.reload(); await enterGroupName(tab); await start(tab, 'Continue');
  assert.equal((await state(tab)).interlude, null);
  assert.equal((await state(tab)).script.currentSectionId, 'water-intro');
  console.log('PASS Continue distinguishes the Vonder revisit and starts Tenerife again during its outbound call');

  await visitJourney(tab, 'turin-square');
  await olderTab.goto(away.href);
  assert.equal((await save(tab)).sceneId, 'turin-square');
  assert.ok((await save(tab)).visited.includes('windsor-town'));
  assert.equal((await save(tab)).activityBests.climb, 4321);
  await tab.goto(away.href);
  await tab.evaluate(() => history.back());
  // The offline document embeds all art. On a cold Back navigation the
  // form is parsed well before its submit listener at the end of the file.
  await tab.waitForURL(url.href, { waitUntil: 'commit' });
  // Back-cache restores already have a document and fire no new DOM event.
  await tab.waitForFunction(() => document.readyState !== 'loading');
  await enterGroupName(tab, { back: true });
  const cached = await tab.evaluate(() => window.__smokeRestored === true);
  if (!cached) await start(tab, 'Continue');
  assert.equal((await state(tab)).scene, 'turin-square');
  await tab.keyboard.press('j'); assert.equal((await state(tab)).mode, 'journey');
  await tab.keyboard.press('Escape'); assert.equal((await state(tab)).mode, 'world');
  console.log('PASS Older tabs retain newer scene selections and browser Back restores responsive play');

  await olderTab.goto(url.href); await enterGroupName(olderTab); await start(olderTab, 'Continue');
  await tab.reload(); await enterGroupName(tab);
  await button(tab, 'New Game').click(); await start(tab, 'Start over');
  assert.equal((await state(tab)).stage, 'arrive');
  assert.deepEqual((await save(tab)).memories, []);
  await olderTab.goto(away.href);
  assert.deepEqual((await save(tab)).visited, ['modena-2019']);
  assert.ok(!(await save(tab)).activityBests);
  console.log('PASS A confirmed restart opens Modena and old tabs cannot reinsert the previous game');

  const clean = await browser.newContext({ viewport: { width: 390, height: 700 } });
  const fresh = await clean.newPage();
  await fresh.goto(url.href); await enterGroupName(fresh);
  assert.equal(await button(fresh, 'Continue').count(), 0);
  await captureTitle(fresh, 'title-mobile');
  await fresh.reload(); await enterGroupName(fresh);
  assert.equal(await save(fresh), null);
  await start(fresh, 'New Game');
  assert.equal((await state(fresh)).scene, 'modena-2019');
  assert.equal((await state(fresh)).script.currentSectionId,'greet');
  console.log('PASS A fresh title creates no save until the player starts');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
