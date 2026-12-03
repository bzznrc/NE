import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import { launchBrowser } from '../scripts/browser-tool.mjs';
import { bundle } from '../scripts/build-portable.mjs';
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
const marginArt = page => page.locator('.viewport-fill > div').evaluateAll(nodes => nodes.map(node => node.style.backgroundImage));

async function click(page, point) {
  const box = await page.locator('#game-root canvas').last().boundingBox();
  assert.ok(box);
  await page.mouse.click(box.x + point.x * box.width / 1672, box.y + point.y * box.height / 941);
}

async function checkFill(page, name) {
  const screenshot = await page.screenshot({ path: `${output}/${name}.png` });
  const colors = await page.evaluate(async png => {
    const raw = Uint8Array.from(atob(png), char => char.charCodeAt(0));
    const image = await createImageBitmap(new Blob([raw], { type: 'image/png' }));
    const surface = new OffscreenCanvas(image.width, image.height);
    const ctx = surface.getContext('2d');
    ctx.drawImage(image, 0, 0);
    const edges = [[2, image.height / 2], [image.width - 3, image.height / 2],
      [image.width / 2, 2], [image.width / 2, image.height - 3]];
    return edges.map(([x, y]) => {
      const pixels = ctx.getImageData(x - 1, y - 1, 3, 3).data;
      return [...pixels].filter((_, index) => index % 4 !== 3);
    });
  }, screenshot.toString('base64'));
  assert.ok(colors.every(samples => samples.some((value, i) => value !== [33, 30, 34][i % 3])),
    'art fills all four viewport edges, including the dark dialogue fade');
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
  await page.goto(url.href);
  await page.waitForFunction(() => !!window.__NE__);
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
  await checkFill(page, 'wide-windsor-choices');
  const scenery = await marginArt(page);
  assert.ok(scenery.length === 2 && scenery.every(source => source.startsWith('url("data:image/png;')));

  const windsorCall = ordinary(arrival).find(action => action.id === 'work');
  await click(page, windsorCall.marker);
  await page.waitForFunction(() => window.__NE__.snapshot().script.currentSectionId === 'phone');
  await page.keyboard.press('e');
  const painted = await page.evaluate(() => window.__minimalUiText);
  assert.ok(painted.every(text => !/^E\s*\/\s*click/i.test(text)), 'the completed line has no key hint');
  await checkFill(page, 'wide-windsor-dialogue');
  assert.deepEqual(await marginArt(page), scenery, 'speech adds a scrim without replacing any margin artwork');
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
  await page.screenshot({ path: `${output}/wide-book-open.png` });
  assert.deepEqual(await marginArt(page), scenery, 'the Journey menu cannot be baked into the viewport edge');
  checks.push('Dialogue and Journey keep the cached scenery in both margins');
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
  await checkFill(page, 'compact-windsor-replay');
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
  await checkFill(page, 'tall-hanoi-arrival');
  await page.setViewportSize({ width: 1680, height: 430 });
  await page.waitForTimeout(100);
  await checkFill(page, 'ultrawide-hanoi-arrival');
  assert.deepEqual(errors, []);
  console.log(`PASS ${checks.length} minimal UI and viewport checks (${url.protocol})`);
} finally {
  await fs.writeFile(`${output}/report.json`, JSON.stringify({ url: url.href, checks, errors }, null, 2));
  await browser.close();
}
