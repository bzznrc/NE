/** Actual rendered climbing articulation: sixteen independently placed limb
 * combinations, every reach of a complete ascent and a caught fall. */
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { launchBrowser } from '../scripts/browser-tool.mjs';

const output = process.env.NE_CLIMB_ANATOMY_OUTPUT ?? 'tests/results/anatomy-polish/climbing';
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser(), context = await browser.newContext({ viewport: { width: 1672, height: 941 } });
await context.routeWebSocket('**', socket => socket.onMessage(() => {}));
await context.addInitScript(() => {
  localStorage.setItem('ne.v06', JSON.stringify({ version: 6, sceneId: 'castle-top-rope', storyFlowIndex: 9,
    memories: [], visited: [], scenes: {} }));
  const clear = CanvasRenderingContext2D.prototype.clearRect;
  CanvasRenderingContext2D.prototype.clearRect = function(...args) {
    if (this.canvas.width === 1672 && this.canvas.height === 941) window.__climbSurface = this.canvas;
    return clear.apply(this, args);
  };
});
const page = await context.newPage(), errors = [], poses = [], reaches = [];
page.on('pageerror', e => errors.push(String(e)));
const snapshot = () => page.evaluate(() => window.__NE__.snapshot());
const wait = ms => page.waitForTimeout(ms);
const crop = { x: 610, y: 135, width: 400, height: 650 };
const capture = async name => page.screenshot({ path: `${output}/${name}.png`, clip: crop });
async function retry() { await page.keyboard.press('r'); await page.keyboard.press('Enter'); await wait(60); }
async function move(limb, key = 'ArrowUp') {
  await page.keyboard.press(String(limb + 1)); await page.keyboard.press(key);
  await wait(180); const mid = (await snapshot()).timing.climb;
  if (mid.motion) await capture(`reach-${reaches.length}-moving`);
  await page.waitForFunction(() => !window.__NE__.snapshot().timing.climb.motion);
  await wait(90); reaches.push({ limb, key, mid, settled: (await snapshot()).timing.climb });
}
try {
  await page.goto(process.env.NE_URL ?? 'http://127.0.0.1:5173/');
  await page.waitForFunction(() => window.__NE__?.snapshot()?.scene === 'castle-top-rope');
  await page.keyboard.press('t'); await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__NE__.snapshot().timing?.phase === 'running');
  await page.evaluate(() => {
    const chunks = [], recorder = new MediaRecorder(window.__climbSurface.captureStream(30), { mimeType: 'video/webm' });
    window.__climbMovie = { recorder, finished: new Promise(resolve => {
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      recorder.onstop = async () => resolve(Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer())));
    }) }; recorder.start();
  });
  await capture('ascent-start');
  for (let round = 0; round < 6 && (await snapshot()).timing.phase !== 'complete'; round++) {
    for (let limb = 0; limb < 4 && (await snapshot()).timing.phase !== 'complete'; limb++) await move(limb);
    await capture(`ascent-round-${round}`);
  }
  assert.equal((await snapshot()).timing.phase, 'complete');
  await page.screenshot({ path: `${output}/ascent-complete-wide.png` });
  const bytes = await page.evaluate(async () => { window.__climbMovie.recorder.stop(); return await window.__climbMovie.finished; });
  assert.ok(bytes.length > 20000); await fs.writeFile(`${output}/full-ascent.webm`, Buffer.from(bytes));
  for (let mask = 0; mask < 16; mask++) {
    await retry();
    for (let limb = 0; limb < 4; limb++) if (mask & 1 << limb) await move(limb);
    await capture(`combination-${String(mask).padStart(2, '0')}`);
    poses.push({ mask, state: (await snapshot()).timing.climb });
  }
  // Side reaches and a caught fall are independent of the straight ascent.
  await retry(); await move(0, 'ArrowLeft'); await move(1, 'ArrowRight'); await capture('side-reaches');
  await page.keyboard.press('1'); await page.keyboard.press('Space');
  await page.keyboard.press('2'); await page.keyboard.press('Space');
  await page.waitForFunction(() => window.__NE__.snapshot().timing.failed);
  await wait(200); await page.screenshot({ path: `${output}/caught-fall-wide.png` });
  assert.deepEqual(errors, []);
  await fs.writeFile(`${output}/report.json`, JSON.stringify({ errors, poses, reaches, recordedBytes: bytes.length }, null, 2));
  console.log(`PASS sixteen limb combinations, ${reaches.length} real reaches, complete ascent and caught fall`);
} finally { await browser.close(); }
