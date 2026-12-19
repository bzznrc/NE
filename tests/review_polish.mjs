/** HISTORICAL pre-declutter collection/branch acceptance, retained as evidence.
 * Current ordinary-play entrypoint: review_declutter.mjs (npm run test:browser).
 * This file's former reward/gallery assumptions are not current requirements. */
import { launchBrowser, openGame } from '../scripts/browser-tool.mjs';
import { finishScript } from './story-driver.mjs';
import fs from 'node:fs/promises';

const baseURL = new URL(process.env.NE_TEST_URL ?? 'http://127.0.0.1:5173/');
baseURL.searchParams.set('review', '1');
const label = process.env.NE_TEST_LABEL ?? 'developer';
const output = process.env.NE_TEST_OUTPUT ?? `tests/results/models/${label}`;
await fs.mkdir(output, { recursive: true });
const scenes = ['modena-2019','windsor-town','windsor-long-walk','turin-square','turin-apartment','wembley-olympic-way','vonder-apartment','vonder-common','castle-garden','castle-top-rope','tokyo-night','osaka-sushi','toya-lake','toya-farm','amsterdam-canal','amsterdam-apartment','tenerife-coast'];
const checks = [], errors = [], missing = [];
function record(name, pass, detail) {
  checks.push({ name, pass: !!pass, ...(detail ? { detail } : {}) });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}`);
  if (!pass) throw Error(name);
}
const browser = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1672, height: 941 } });
page.on('pageerror', error => errors.push(String(error)));
page.on('response', response => { if (response.status() >= 400) missing.push(`${response.status()} ${response.url()}`); });
const state = () => page.evaluate(() => window.__NE__.snapshot());
async function waitScene(id) {
  await page.waitForFunction(id => window.__NE__?.snapshot().scene === id && !window.__NE__.snapshot().transitioning, id);
}
async function finishDialogue() {
  await finishScript(page);
  record('Ordered source dialogue and directions finish in their intended state', !(await state()).script.currentSectionId);
}
async function visit(index) {
  if ((await state()).script.currentSectionId) await finishDialogue();
  if ((await state()).mode !== 'journey') await page.keyboard.press('j');
  await page.keyboard.press('Home');
  for (let step = 0; step < index; step++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await waitScene(scenes[index]);
}
async function screenshot(name) { await page.screenshot({ path: `${output}/${name}.jpg`, type: 'jpeg', quality: 86 }); }
async function clickSection(section) {
  const point = (await state()).interactions.find(item => item.sequence === section)?.marker;
  if (!point) throw Error(`No visible entry for ${section}`);
  const bounds = await page.locator('canvas').boundingBox();
  await page.mouse.click(bounds.x + point.x * bounds.width / 1672, bounds.y + point.y * bounds.height / 941);
}
async function beginRecording() {
  await page.evaluate(() => {
    const chunks = [], canvas = document.querySelector('canvas');
    const recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: 'video/webm' });
    window.__walkRecording = { recorder, ready: new Promise(resolve => {
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = async () => resolve(Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer())));
    }) };
    recorder.start();
  });
}
async function endRecording() {
  const bytes = await page.evaluate(async () => { window.__walkRecording.recorder.stop(); return await window.__walkRecording.ready; });
  await fs.writeFile(`${output}/walking-and-seating.webm`, Buffer.from(bytes));
}
try {
  await openGame(page, baseURL.href);
  await page.waitForFunction(() => window.__NE__);
  record('Actual host starts in Modena', (await state()).scene === scenes[0]);
  record('Only one game canvas exists', await page.locator('canvas').count() === 1);
  record('Expected host version', (await page.evaluate(() => window.__NE__.version)).includes(label === 'portable' ? '0.9.0' : 'phaser'));
  await screenshot('01-live-world');
  await beginRecording();
  const start = (await state()).player;
  await page.keyboard.down('d'); await page.waitForTimeout(450); await page.keyboard.up('d');
  record('Real movement advances position and distance gait', (await state()).player.x > start.x && (await state()).walkDistance > 0);
  // Keep the motion clip continuous through seating; verify the last safe walking
  // position after a second short move/reload once the clip is saved below.
  // Real hotspot navigation, staged seating, reward and transition.
  await clickSection('greet');
  await page.waitForFunction(() => window.__NE__.snapshot().sequence === 'greet', null, { timeout: 15000 });
  await finishDialogue();
  record('Both characters use seated poses after walking to chairs', (await state()).player.pose === 'sit' && (await state()).companion.pose === 'sit');
  await screenshot('02-modena-seated');
  await page.waitForTimeout(700); await endRecording();
  await clickSection('greet');
  await page.waitForFunction(() => window.__NE__.snapshot().sequence === 'greet', null, { timeout: 15000 });
  await finishDialogue();
  record('Greeting replay remains seated and cannot duplicate its source reward', (await state()).mode === 'world' && (await state()).memories.length === 1);
  await page.keyboard.press('m');
  record('Completed memory opens in the single Journey menu', (await state()).mode === 'journey' && (await state()).memories.includes('modena-evenings'));
  await screenshot('03-discovered-memory');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__NE__.snapshot().stage === 'together');
  record('Closing Journey preserves the source seated state', (await state()).player.pose === 'sit' && (await state()).companion.pose === 'sit');
  await clickSection('depart');
  await page.waitForFunction(() => window.__NE__.snapshot().sequence === 'depart', null, { timeout: 15000 });
  await finishDialogue();
  record('Normal story departure reaches the existing chapter ending', (await state()).mode === 'ending');
  await page.keyboard.press('e'); await waitScene('windsor-town');
  record('Normal story transition selects Enrico', (await state()).player.id === 'enrico');
  await page.keyboard.down('d'); await page.waitForTimeout(350); await page.keyboard.up('d');
  const lastPosition = (await state()).player;
  await openGame(page); await page.waitForFunction(() => window.__NE__);
  record('Hard reload retains the last safe walking position', Math.hypot((await state()).player.x - lastPosition.x, (await state()).player.y - lastPosition.y) < 1);
  for (let index = 0; index < scenes.length; index++) {
    await visit(index);
    record(`Setting loads: ${scenes[index]}`, (await state()).scene === scenes[index]);
    await screenshot(`scene-${String(index + 1).padStart(2, '0')}-${scenes[index]}`);
  }
  record('All17 review visits retained', (await state()).visited.length === 17);
  record('Review travel does not invent rewards', (await state()).memories.length === 1);
  await openGame(page); await page.waitForFunction(() => window.__NE__);
  const restored = await state();
  record('Save reload retains scene, memories and17 visits', restored.scene === 'tenerife-coast' && restored.memories.includes('modena-evenings') && restored.visited.length === 17);
  record('Water reload remains safely on sand as Nur', restored.coast.phase === 'beach' && restored.player.id === 'nur');
  await visit(15);
  const identitySamples = [];
  // These blank-floor clicks exercise stale follower endpoints through turns.
  // The exact 20 ms simulation sequence is also a deterministic core regression.
  for (const [x, y, milliseconds] of [[704,682,1080],[990,638,1380],[1210,880,1080],[1342,858,980]]) {
    await page.mouse.click(x, y); await page.waitForTimeout(milliseconds);
    identitySamples.push(await state());
  }
  record('Amsterdam floor clicks retain distinct Nur and Enrico actors', identitySamples.every(sample => sample.mode === 'world' && sample.player.id === 'nur' && sample.companion.id === 'enrico'));
  await screenshot('amsterdam-distinct-cast-after-clicks');
  await openGame(page); await page.waitForFunction(() => window.__NE__);
  const apartmentReload = await state();
  record('Amsterdam reload retains distinct identities and safe companion space', apartmentReload.player.id === 'nur' && apartmentReload.companion.id === 'enrico'
    && Math.hypot(apartmentReload.player.x-apartmentReload.companion.x,apartmentReload.player.y-apartmentReload.companion.y)>80*apartmentReload.player.scale);
  await visit(16);
  if (label === 'developer') {
    if (process.env.NE_TEST_HMR === '0') {
      await openGame(page); await page.waitForFunction(() => window.__NE__);
      record('Hard reload replaces the host with one canvas (HMR explicitly disabled)', await page.locator('canvas').count() === 1);
    } else {
      await page.evaluate(() => { window.__previousRuntime = window.__NE__; });
      const now = new Date(); await fs.utimes('src/main.ts', now, now);
      await page.waitForFunction(() => window.__NE__ !== window.__previousRuntime, null, { timeout: 15000 });
      record('Vite refresh replaces the host with one canvas', await page.locator('canvas').count() === 1);
    }
    await page.keyboard.press('j'); record('After refresh one key opens one Journey', (await state()).mode === 'journey');
    await page.keyboard.press('j'); record('After refresh one key closes one Journey', (await state()).mode === 'world');
  }
  await page.setViewportSize({ width: 960, height: 700 });
  await page.keyboard.press('j'); await screenshot('04-small-journey');
  const bounds = await page.locator('canvas').boundingBox();
  record('960x700 preserves scene aspect ratio', Math.abs(bounds.width / bounds.height - 1672 / 941) < .01);
  record('960x700 contains the entire menu canvas', bounds.x >= -1 && bounds.y >= -1 && bounds.x + bounds.width <= 961 && bounds.y + bounds.height <= 701);
  for (const size of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
    await page.setViewportSize(size); await page.waitForTimeout(100);
    const canvas = await page.locator('canvas').boundingBox();
    record(`${size.width}x${size.height} contains the whole menu`, canvas.x >= -1 && canvas.y >= -1 && canvas.x + canvas.width <= size.width + 1 && canvas.y + canvas.height <= size.height + 1);
    await screenshot(`menu-${size.width}x${size.height}`);
  }
  record('No browser exceptions', errors.length === 0, errors);
  record('No missing HTTP assets', missing.length === 0, missing);
} catch (error) {
  await screenshot('FAILURE').catch(() => {});
  checks.push({ name: 'Complete route', pass: false, detail: String(error), state: await state().catch(() => null) });
  process.exitCode = 1;
  console.error(error);
} finally {
  await fs.writeFile(`${output}/report.json`, JSON.stringify({ label, url: baseURL, method: 'Installed Microsoft Edge, Playwright real pointer/keyboard, actual Vite/Phaser or exact generated portable file; save reload and no state mutation.', total: checks.length, passed: checks.filter(check => check.pass).length, checks, errors, missing }, null, 2));
  await browser.close();
}
