import assert from 'node:assert/strict';
import { launchBrowser } from '../scripts/browser-tool.mjs';
import { finishScript, visitJourney } from './story-driver.mjs';

const url = new URL(process.env.NE_URL ?? 'http://127.0.0.1:5173/');
const away = new URL('/__ne_smoke_elsewhere', url.protocol === 'file:' ? 'http://127.0.0.1:5173' : url);
const start = 'modena-2019';
const browser = await launchBrowser({ ignoreDefaultArgs: ['--disable-back-forward-cache'] });
const state = page => page.evaluate(() => window.__NE__.snapshot());
const save = page => page.evaluate(() => JSON.parse(localStorage.getItem('ne.v06')));
const ready = page => page.waitForFunction(() => !!window.__NE__);
const errors = [];

async function clickAction(page, id) {
  const marker = (await state(page)).interactions.find(action => action.id === id);
  assert.ok(marker?.enabled);
  const canvas = await page.locator('canvas').boundingBox();
  assert.ok(canvas);
  await page.mouse.click(canvas.x + marker.marker.x * canvas.width / 1672,
    canvas.y + marker.marker.y * canvas.height / 941);
}

async function clickTravel(page, direction, destination) {
  await clickAction(page, `@${direction}`);
  await page.waitForFunction(scene => {
    const snapshot = window.__NE__.snapshot();
    return snapshot.scene === scene && !snapshot.transitioning;
  }, destination);
}

try {
  const context = await browser.newContext({ viewport: { width: 800, height: 500 } });
  await context.addInitScript(() => {
    window.addEventListener('pageshow', event => { window.__smokeRestored = event.persisted; });
  });
  await context.route(away.href, route => route.fulfill({ contentType: 'text/html', body: '<title>Other page</title>' }));
  const olderTab = await context.newPage();
  olderTab.on('pageerror', error => errors.push(error.message));
  await olderTab.addInitScript(() => {
    if (sessionStorage.getItem('ne-smoke-fixture')) return;
    sessionStorage.setItem('ne-smoke-fixture', '1');
    localStorage.setItem('ne.v06', JSON.stringify({
      version: 6, sceneId: 'amsterdam-apartment', visited: ['amsterdam-apartment'],
      memories: ['future-smoke-memory'],
      scenes: { 'modena-2019': { completedConversation: true, scriptSections: ['greet'], observations: ['enrico'] } },
      activityBests: { climb: 4321 },
    }));
  });
  await olderTab.goto(url.href);
  await ready(olderTab);
  const first = await state(olderTab);
  assert.equal(first.scene, start);
  assert.equal(first.stage, 'arrive');
  assert.deepEqual(first.memories, ['future-smoke-memory']);
  await clickAction(olderTab, 'enrico');
  await olderTab.waitForFunction(() => window.__NE__.snapshot().script.currentSectionId === 'greet');
  const greeted = await finishScript(olderTab);
  assert.ok(greeted.script.completedSectionIds.includes('greet'));
  assert.ok(!greeted.interactions.some(action => action.id === 'enrico'));
  console.log('PASS An existing save opens with a clickable Modena greeting that disappears after use');

  const tab = await context.newPage();
  tab.on('pageerror', error => errors.push(error.message));
  await tab.goto(url.href);
  await ready(tab);
  await clickTravel(tab, 'next', 'windsor-town');
  await clickTravel(tab, 'previous', start);
  assert.ok((await state(tab)).interactions.some(action => action.id === 'enrico'));
  await visitJourney(tab, 'turin-square');
  assert.equal((await save(tab)).sceneId, 'turin-square');
  // Use document navigation so the older tab commits its pagehide save.
  await olderTab.goto(away.href);
  assert.equal((await save(tab)).sceneId, 'turin-square');
  assert.ok((await save(tab)).visited.includes('windsor-town'));
  console.log('PASS Both arrows work and the older tab preserves newer progress');

  await tab.goto(away.href);
  await tab.evaluate(() => history.back());
  await tab.waitForURL(url.href, { waitUntil: 'commit' });
  await tab.waitForFunction(() => window.__smokeRestored === true || !!window.__NE__);
  const cached = await tab.evaluate(() => window.__smokeRestored === true);
  await ready(tab);
  assert.equal((await state(tab)).scene, cached ? 'turin-square' : start);
  await tab.keyboard.press('j');
  assert.equal((await state(tab)).mode, 'journey');
  await tab.keyboard.press('Escape');
  assert.equal((await state(tab)).mode, 'world');
  console.log(`PASS Browser Back returns a responsive game (${cached ? 'cached session' : 'fresh load'})`);

  await tab.reload();
  await ready(tab);
  const relaunched = await state(tab);
  assert.equal(relaunched.scene, start);
  assert.equal(relaunched.stage, 'arrive');
  assert.ok(relaunched.interactions.some(action => action.id === 'enrico'));
  assert.ok(relaunched.visited.includes('turin-square'));
  assert.ok(relaunched.memories.includes('future-smoke-memory'));
  assert.equal((await save(tab)).activityBests.climb, 4321);
  assert.deepEqual(errors, []);
  console.log('PASS Reload starts at the beginning and retains visits, memories and bests');
} finally {
  await browser.close();
}
