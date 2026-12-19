/** Real pointer traversal of the broadened Amsterdam promenade. Fixture saves
 * select source sections before boot; the running game is never mutated. */
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { launchBrowser, openGame } from '../scripts/browser-tool.mjs';
import { readMasterScriptSource } from '../scripts/script-source.mjs';

const output = process.env.NE_EXPLORATION_OUTPUT ?? 'tests/results/art-refinement/exploration/developer';
const url = new URL(process.env.NE_URL ?? 'http://127.0.0.1:5173/');
url.searchParams.set('review', '1');
const source = readMasterScriptSource().document;
const scripts = source.acts.flatMap(act => act.scenes);
const fixture = { version: 6, sceneId: 'amsterdam-canal', visited: ['amsterdam-canal'], memories: [],
  scenes: Object.fromEntries(scripts.map(scene => [scene.runtime_id, { completedConversation: true,
    observations: [], scriptSections: scene.sections.map(section => section.id) }])) };
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1672, height: 941 }, deviceScaleFactor: 1 });
const page = await context.newPage(), errors = [], checks = [], samples = [];
page.on('pageerror', error => errors.push(String(error)));
page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
await page.addInitScript(fixture => {
  if (!sessionStorage.getItem('ne-exploration-fixture')) {
    localStorage.setItem('ne.v06', JSON.stringify(fixture));
    sessionStorage.setItem('ne-exploration-fixture', '1');
  }
  window.__explorationText = [];
  const clear = CanvasRenderingContext2D.prototype.clearRect, fill = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.clearRect = function(...args) {
    if (this.canvas.width === 1672) window.__explorationText = [];
    return clear.apply(this, args);
  };
  CanvasRenderingContext2D.prototype.fillText = function(text, x, y, ...args) {
    if (this.canvas.width === 1672) window.__explorationText.push({ text: String(text), x, y, size: parseFloat(this.font) });
    return fill.call(this, text, x, y, ...args);
  };
}, fixture);
const state = () => page.evaluate(() => window.__NE__.snapshot());
async function click(x, y) {
  const rect = await page.locator('canvas').boundingBox();
  await page.mouse.click(rect.x + x * rect.width / 1672, rect.y + y * rect.height / 941);
}
async function check(name, run) { await run(); checks.push({ name, pass: true }); console.log('PASS', name); }
async function shot(name) { await page.screenshot({ path: `${output}/${name}.png` }); }
try {
  await openGame(page, url.href);
  await page.waitForFunction(() => window.__NE__?.snapshot().scene === 'amsterdam-canal');
  await page.waitForTimeout(150);
  await check('All visible arrows occupy consistent left/right edge lanes and points have no tooltip text', async () => {
    const snapshot = await state();
    for (const action of snapshot.interactions) {
      if (action.kind === '<' || action.kind === '>') assert.equal(action.marker.x, action.kind === '<' ? 64 : 1608);
    }
    const texts = await page.evaluate(() => window.__explorationText);
    assert.ok(texts.some(text => text.text === '>' && text.x === 1608 && text.size >= 64));
    assert.ok(!texts.some(text => text.text.startsWith('E ·')));
    assert.ok(!texts.some(text => /A city to get to know|Different streets|Travel preview|Home: our/.test(text.text)));
  });
  await shot('01-canal-arrival');
  await page.evaluate(() => {
    const canvas = document.querySelector('canvas'), stream = canvas.captureStream(24), chunks = [];
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
    window.__explorationRecording = { recorder, ready: new Promise(resolve => {
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = async () => { stream.getTracks().forEach(track => track.stop()); resolve(Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer()))); };
    }) };
    recorder.start();
  });
  for (const [name, point] of [['foreground-left', { x: 500, y: 910 }], ['foreground-right', { x: 744, y: 916 }],
    ['street-approach', { x: 530, y: 810 }], ['return-foreground', { x: 535, y: 900 }]]) {
    await click(point.x, point.y);
    await page.waitForFunction(point => {
      const s = window.__NE__.snapshot(); return Math.hypot(s.player.x - point.x, s.player.y - point.y) < 4;
    }, point, { timeout: 10000 });
    await page.waitForFunction(() => {
      const s = window.__NE__?.snapshot();
      return s && Math.hypot(s.player.x - s.companion.x, s.player.y - s.companion.y) > s.player.scale * 80;
    }, null, { timeout: 7000 });
    await page.waitForTimeout(350);
    const snapshot = await state(); samples.push({ name, player: snapshot.player, companion: snapshot.companion });
    assert.equal(snapshot.mode, 'world'); assert.equal(snapshot.sequence, '');
    assert.equal(snapshot.player.id, 'nur'); assert.equal(snapshot.companion.id, 'enrico');
    await page.waitForTimeout(220); await shot(`02-${name}`);
  }
  await check('Pointer walking crosses the promenade laterally and follows the connected street approach', async () => {
    assert.ok(Math.max(...samples.map(sample => sample.player.x)) - Math.min(...samples.map(sample => sample.player.x)) >= 240);
    assert.ok(Math.max(...samples.map(sample => sample.player.y)) - Math.min(...samples.map(sample => sample.player.y)) >= 100);
  });
  const bytes = await page.evaluate(async () => { window.__explorationRecording.recorder.stop(); return await window.__explorationRecording.ready; });
  await fs.writeFile(`${output}/amsterdam-promenade.webm`, Buffer.from(bytes));
  const review = await context.newPage();
  const strip = await review.evaluate(async bytes => {
    const video = document.createElement('video'); video.muted = true;
    video.src = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'video/webm' }));
    await new Promise(resolve => { video.onloadedmetadata = resolve; });
    // WebM capture streams can expose infinite duration until a large seek.
    if (!Number.isFinite(video.duration)) { video.currentTime = 1e6; await new Promise(resolve => { video.onseeked = resolve; }); }
    const duration = video.duration, canvas = document.createElement('canvas'); canvas.width = 1672; canvas.height = 941 * 4;
    const c = canvas.getContext('2d');
    for (let i = 0; i < 4; i++) {
      video.currentTime = Math.max(.01, Math.min(duration - .05, duration * (i + .4) / 4));
      await new Promise(resolve => { video.onseeked = resolve; });
      c.drawImage(video, 0, i * 941, 1672, 941);
    }
    return canvas.toDataURL('image/png').split(',')[1];
  }, bytes);
  await fs.writeFile(`${output}/amsterdam-motion-filmstrip.png`, Buffer.from(strip, 'base64'));
  await review.close(); await page.bringToFront();
  await check('The single right arrow visits the next apartment in the ordinary route', async () => {
    await click(1608, 500);
    await page.waitForFunction(() => window.__NE__.snapshot().scene === 'amsterdam-apartment' && !window.__NE__.snapshot().transitioning, null, { timeout: 10000 });
    assert.ok((await state()).interactions.some(action => action.kind === '<' && action.marker.x === 64 && action.marker.y === 500));
    await shot('03-apartment-edge-arrow');
  });
  await check('The left arrow returns to the canal using the same edge slot', async () => {
    await click(64, 500);
    await page.waitForFunction(() => window.__NE__.snapshot().scene === 'amsterdam-canal' && !window.__NE__.snapshot().transitioning, null, { timeout: 10000 });
    assert.deepEqual((await state()).memories, []);
  });
  await check('640px view keeps arrows visible and blank old hit rectangles remain scenery', async () => {
    await page.setViewportSize({ width: 640, height: 720 }); await page.waitForTimeout(150);
    const texts = await page.evaluate(() => window.__explorationText);
    const arrows = texts.filter(text => text.text === '>'); assert.equal(arrows.length, 1);
    assert.ok(arrows.every(text => text.x === 1608 && text.size >= 64));
    await click(540, 812); await page.waitForTimeout(250);
    assert.equal((await state()).scene, 'amsterdam-canal'); assert.equal((await state()).sequence, '');
    await shot('04-canal-640');
  });
  await check('Toya exposes its enabled Osaka return as a real left-edge arrow', async () => {
    await page.setViewportSize({ width: 1672, height: 941 });
    await page.keyboard.press('j'); await page.keyboard.press('Home');
    for (let index = 0; index < 13; index++) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__NE__?.snapshot().scene === 'toya-lake' && !window.__NE__.snapshot().transitioning);
    const action = (await state()).interactions.find(action => action.id === '@previous');
    assert.ok(action); assert.equal(action.kind, '<');
    assert.equal(action.enabled, true); assert.equal(action.target, 'osaka-sushi');
    assert.deepEqual(action.marker, { x: 64, y: 500 });
    await shot('05-toya-visible-osaka-return');
    await click(action.marker.x, action.marker.y);
    await page.waitForFunction(() => window.__NE__?.snapshot().scene === 'osaka-sushi' && !window.__NE__.snapshot().transitioning);
    assert.deepEqual((await state()).memories, []);
    await shot('06-osaka-returned-through-arrow');
  });
  await check('No browser exceptions or missing assets', async () => assert.deepEqual(errors, []));
} catch (error) {
  checks.push({ name: 'Complete exploration route', pass: false, error: String(error) });
  await shot('FAILURE').catch(() => {}); console.error(error); process.exitCode = 1;
} finally {
  await fs.writeFile(`${output}/report.json`, JSON.stringify({ url: url.href, total: checks.length,
    passed: checks.filter(check => check.pass).length, checks, samples, errors }, null, 2));
  await browser.close();
}
