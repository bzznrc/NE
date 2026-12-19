import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import { launchBrowser, openGame } from '../scripts/browser-tool.mjs';
import { bundle } from '../scripts/build-portable.mjs';
import { captureFittedStage } from './fitted-stage.mjs';
import { finishScript, visitJourney } from './story-driver.mjs';

const { LIVE_UI } = vm.runInNewContext(bundle('src/ui/Interface.ts'));
const url = new URL(process.env.NE_URL ?? 'http://127.0.0.1:5173/');
const output = process.env.NE_UI_OUTPUT ?? 'tests/results/minimal-ui/developer';
const browser = await launchBrowser();
const errors = [];
const checks = [];
const read = page => page.evaluate(() => window.__NE__.snapshot());
const ordinary = snapshot => snapshot.interactions.filter(action => action.action !== 'travel');
const center = rect => ({ x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 });
const labels = ['Call about home', 'Call about Windsor', 'Call about laundry'];

async function click(page, point) {
  const box = await page.locator('#game-root canvas').last().boundingBox();
  assert.ok(box);
  await page.mouse.click(box.x + point.x * box.width / 1672, box.y + point.y * box.height / 941);
}

async function checkFit(page, name) {
  await captureFittedStage(page, `${output}/${name}.png`);
  checks.push(name);
}

try {
  await fs.mkdir(output, { recursive: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 736 }, deviceScaleFactor: 1 });
  await context.routeWebSocket('**', socket => socket.onMessage(() => {}));
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('minimal-ui-fixture')) {
      localStorage.setItem('ne.v06', JSON.stringify({ version: 6, sceneId: 'amsterdam-apartment',
        visited: ['amsterdam-apartment'], memories: ['future-minimal-ui-memory'], scenes: {}, activityBests: { climb: 4321 } }));
      sessionStorage.setItem('minimal-ui-fixture', '1');
    }
    const clear = CanvasRenderingContext2D.prototype.clearRect;
    const text = CanvasRenderingContext2D.prototype.fillText;
    const ellipse = CanvasRenderingContext2D.prototype.ellipse;
    window.__minimalUiText = [];
    window.__walkTargetRings = 0;
    CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      if (this.canvas.width === 1672 && args[0] === 0 && args[1] === 0) window.__minimalUiText = [];
      return clear.apply(this, args);
    };
    CanvasRenderingContext2D.prototype.fillText = function (label, ...args) {
      if (this.canvas.width === 1672) window.__minimalUiText.push(String(label));
      return text.call(this, label, ...args);
    };
    CanvasRenderingContext2D.prototype.ellipse = function (x, y, rx, ry, ...args) {
      if (this.canvas.width === 1672 && rx === 10 && ry === 4) window.__walkTargetRings++;
      return ellipse.call(this, x, y, rx, ry, ...args);
    };
  });
  await openGame(page, url.href);
  await page.waitForFunction(() => !!window.__NE__);
  await visitJourney(page, 'modena-2019');
  const canvas = page.locator('#game-root canvas').last();
  const bounds = await canvas.boundingBox();
  await page.mouse.move(bounds.x + bounds.width * 585 / 1672, bounds.y + bounds.height * 820 / 941);
  assert.equal(await canvas.evaluate(element => getComputedStyle(element).cursor), 'default');
  await click(page, { x: 585, y: 820 });
  await page.waitForFunction(() => window.__NE__.snapshot().player.x > 420);
  assert.equal(await page.evaluate(() => window.__walkTargetRings), 0);
  checks.push('Clicking the floor walks with an arrow cursor and no ground ring');
  await visitJourney(page, 'windsor-town');
  const arrival = await read(page);
  assert.deepEqual(ordinary(arrival).map(action => action.label), labels);
  assert.ok(!(await page.evaluate(() => window.__minimalUiText)).includes('Journey'));
  await checkFit(page, 'wide-windsor-choices');

  const windsorCall = ordinary(arrival).find(action => action.id === 'work');
  await click(page, windsorCall.marker);
  await page.waitForFunction(() => window.__NE__.snapshot().script.currentSectionId === 'phone');
  await page.keyboard.press('e');
  const painted = await page.evaluate(() => window.__minimalUiText);
  assert.ok(painted.every(text => !/^E\s*\/\s*click/i.test(text)), 'the completed line has no key hint');
  await checkFit(page, 'wide-windsor-dialogue');
  const finished = await finishScript(page);
  assert.deepEqual(ordinary(finished).map(action => action.label), [labels[0], labels[2]]);
  assert.ok(finished.script.completedSectionIds.includes('phone'));
  checks.push('Completing the Windsor call removes only its original choice');

  await visitJourney(page, 'turin-square');
  await visitJourney(page, 'windsor-town');
  assert.deepEqual(ordinary(await read(page)).map(action => action.label), labels);
  checks.push('Leaving and returning restores the completed call');
  await click(page, windsorCall.marker);
  await page.waitForFunction(() => window.__NE__.snapshot().script.currentSectionId === 'phone');
  assert.deepEqual(ordinary(await finishScript(page)).map(action => action.label), [labels[0], labels[2]]);

  await click(page, center(LIVE_UI.journey));
  await page.waitForFunction(() => window.__NE__.snapshot().mode === 'journey');
  await checkFit(page, 'wide-book-open');
  await page.keyboard.press('Escape');
  await click(page, center(LIVE_UI.replay));
  await page.waitForFunction(() => {
    const state = window.__NE__.snapshot();
    return !state.transitioning && state.scene === 'windsor-town' && state.interactions.some(item => item.id === 'work');
  });
  const replay = await read(page);
  assert.equal(replay.storyFlowIndex, arrival.storyFlowIndex);
  assert.deepEqual(ordinary(replay).map(action => action.label), labels);
  assert.deepEqual([replay.player.x, replay.player.y], [arrival.player.x, arrival.player.y]);
  const save = await page.evaluate(() => JSON.parse(localStorage.getItem('ne.v06')));
  assert.ok(save.memories.includes('future-minimal-ui-memory'));
  assert.equal(save.activityBests.climb, 4321);
  assert.ok(save.scenes['windsor-town'].scriptSections.includes('phone'));
  checks.push('The replay icon restarts the same stop and preserves saved progress');

  await page.setViewportSize({ width: 640, height: 440 });
  await page.waitForTimeout(100);
  await checkFit(page, 'compact-windsor-replay');
  const compactText = await page.evaluate(() => window.__minimalUiText);
  assert.ok(labels.every(label => compactText.includes(label)), 'all three compact choice labels paint in full');
  const next = (await read(page)).interactions.find(action => action.id === '@next');
  await click(page, next.marker);
  await page.waitForFunction(() => {
    const state = window.__NE__.snapshot();
    return state.scene === 'windsor-long-walk' && !state.transitioning;
  });
  checks.push('The travel arrow remains clickable after the viewport changes');

  await page.setViewportSize({ width: 791, height: 850 });
  await visitJourney(page, 'tokyo-night');
  await checkFit(page, 'tall-hanoi-arrival');
  await page.setViewportSize({ width: 1680, height: 430 });
  await page.waitForTimeout(100);
  await checkFit(page, 'ultrawide-hanoi-arrival');
  assert.deepEqual(errors, []);
  console.log(`PASS ${checks.length} minimal UI and viewport checks (${url.protocol})`);
} finally {
  await fs.writeFile(`${output}/report.json`, JSON.stringify({ url: url.href, checks, errors }, null, 2));
  await browser.close();
}
