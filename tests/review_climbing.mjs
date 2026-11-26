/** Focused rear-climbing review. Both people use the existing labelled render-only
 * scale inspection; authored story protagonists, saves and rewards stay intact. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { launchBrowser } from '../scripts/browser-tool.mjs';

const portable = process.env.NE_HOST_KIND === 'portable';
const output = process.env.NE_CLIMB_OUTPUT ?? `tests/results/climbing-rear/${portable ? 'portable' : 'developer'}`;
const url = new URL(process.env.NE_URL ?? 'http://127.0.0.1:5173/');
url.searchParams.set('review', 'scale');
const keys = { left: 'ArrowLeft', up: 'ArrowUp', right: 'ArrowRight', down: 'ArrowDown' };
const checks = [], captures = [], errors = [], geometry = {};
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1672, height: 941 }, deviceScaleFactor: 1 });
await context.addInitScript(() => {
  localStorage.setItem('ne.v06', JSON.stringify({ version: 6, sceneId: 'castle-top-rope', visited: ['castle-top-rope'], memories: [], scenes: {} }));
  const reset = () => ({ bodies: [], oldParts: 0, routeHolds: 0, journeyPainted: false });
  window.__rearPaint = reset();
  window.__rearFrameHistory = [];
  const proto = CanvasRenderingContext2D.prototype;
  const clear = proto.clearRect, draw = proto.drawImage, ellipse = proto.ellipse, text = proto.fillText;
  proto.clearRect = function(...args) {
    if (this.canvas.width === 1672 && args[0] === 0 && args[1] === 0) window.__rearPaint = reset();
    return clear.apply(this, args);
  };
  proto.drawImage = function(image, ...args) {
    if (this.canvas.width === 1672 && typeof image.src === 'string') {
      const name = ['nur', 'enrico'].find(who => image.src.includes(`${who}-climb-rear.png`)
        || image.src === window.NE_ASSETS?.[`${who}-climb-rear`]);
      const old = ['nur', 'enrico'].some(who => image.src.includes(`${who}-climb-parts.png`)
        || image.src === window.NE_ASSETS?.[`${who}-climb-parts`]);
      if (old) window.__rearPaint.oldParts++;
      if (name) {
        const { a, b, c, d, e, f } = this.getTransform();
        window.__rearPaint.bodies.push({ who: name, args, a, b, c, d, e, f, imageWidth: image.width, imageHeight: image.height });
        if (window.__rearFrameHistory.length < 4096) window.__rearFrameHistory.push({ who: name, sx: args[0], sy: args[1], atMs: performance.now() });
      }
    }
    return draw.call(this, image, ...args);
  };
  proto.ellipse = function(...args) {
    if (this.canvas.width === 1672 && this.fillStyle === '#62c4b4') window.__rearPaint.routeHolds++;
    return ellipse.apply(this, args);
  };
  proto.fillText = function(label, ...args) {
    if (this.canvas.width === 1672 && /^Test (on|off)$/.test(String(label))) window.__rearPaint.journeyPainted = true;
    return text.call(this, label, ...args);
  };
});

function check(name, condition) {
  checks.push({ name, pass: !!condition });
  assert.ok(condition, name);
}
const state = page => page.evaluate(() => window.__NE__.snapshot());
const paint = page => page.evaluate(() => window.__rearPaint);
const frame = sample => sample.bodies.map(body => [body.who, body.args[0], body.args[1]]);

async function capture(page, name) {
  const file = `${output}/${name}.png`;
  await page.screenshot({ path: file });
  captures.push({ file, state: await state(page), paint: await paint(page) });
}

async function record(page) {
  await page.evaluate(() => {
    const chunks = [], canvas = document.querySelector('canvas');
    const recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: 'video/webm' });
    window.__rearRecording = { recorder, result: new Promise(resolve => {
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.readAsDataURL(new Blob(chunks, { type: 'video/webm' }));
      };
    }) };
    recorder.start();
  });
}

async function finishRecording(page, who) {
  // Review/export cost must never advance gameplay.
  await page.keyboard.press('j');
  await page.waitForFunction(() => window.__NE__.snapshot().timing.paused);
  const before = (await state(page)).timing.elapsedMs;
  const base64 = await page.evaluate(() => { window.__rearRecording.recorder.stop(); return window.__rearRecording.result; });
  const bytes = Buffer.from(base64, 'base64');
  await fs.writeFile(`${output}/${who}-rear-climbing.webm`, bytes);
  check(`${who}: actual runtime motion recording saved`, bytes.length > 10000);
  const review = await context.newPage();
  const strip = await review.evaluate(async source => {
    const video = document.createElement('video'); video.muted = true;
    video.src = `data:video/webm;base64,${source}`;
    await new Promise((resolve, reject) => { video.onloadedmetadata = resolve; video.onerror = reject; });
    if (!Number.isFinite(video.duration)) {
      video.currentTime = 1e10;
      await new Promise(resolve => video.onseeked = resolve);
    }
    const canvas = document.createElement('canvas'); canvas.width = 1338; canvas.height = 800;
    const c = canvas.getContext('2d'); c.fillStyle = '#252023'; c.fillRect(0, 0, canvas.width, canvas.height);
    for (const [index, fraction] of [.12, .34, .6, .86].entries()) {
      const time = Math.min(video.duration - .05, Math.max(.02, video.duration * fraction));
      video.currentTime = time;
      await new Promise(resolve => video.onseeked = resolve);
      const x = index % 2 * 669, y = Math.floor(index / 2) * 400;
      c.drawImage(video, x, y, 669, 376);
      c.font = '17px Segoe UI'; c.fillStyle = '#f8f1e7';
      c.fillText(`${time.toFixed(2)}s / actual runtime recording`, x + 12, y + 394);
    }
    return canvas.toDataURL('image/png').split(',')[1];
  }, base64);
  await fs.writeFile(`${output}/${who}-rear-climbing-filmstrip.png`, Buffer.from(strip, 'base64'));
  await review.close();
  check(`${who}: recording inspection preserves paused clock`, (await state(page)).timing.elapsedMs === before);
  await page.bringToFront(); await page.keyboard.press('Escape');
}

async function cue(page, wrong = false) {
  let before = (await state(page)).timing;
  let expected = before.cues[0];
  assert.ok(expected, 'pending cue');
  // Screenshot encoding can outlast the next cue. Let an already-past cue
  // become a genuine miss, then schedule the next physical press from the
  // live activity clock; inspection cost must not create a stale-key failure.
  while (before.elapsedMs > expected.atMs - 60) {
    await page.waitForFunction(index => window.__NE__.snapshot().timing.cueIndex !== index, before.cueIndex);
    before = (await state(page)).timing;
    expected = before.cues[0];
    assert.ok(expected, 'A future cue remains after inspection');
  }
  await page.waitForFunction(time => window.__NE__.snapshot().timing.elapsedMs >= time, expected.atMs, { polling: 'raf' });
  const input = wrong ? Object.keys(keys).find(key => key !== expected.key) : expected.key;
  await page.keyboard.press(keys[input]);
  return { before, after: (await state(page)).timing, expected };
}

let fatal;
try {
  for (const who of ['nur', 'enrico']) {
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(String(error)));
    page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
    await page.goto(url.href);
    await page.waitForFunction(() => window.__NE__?.snapshot().scene === 'castle-top-rope' && window.__NE_SCALE_REVIEW__);
    const version = await page.evaluate(() => window.__NE__.version);
    check(`${who}: ${portable ? 'exact portable file' : 'actual Vite/Phaser entry'} starts`, portable ? !version.includes('phaser') : version.includes('phaser'));
    const ordinary = await state(page);
    check(`${who}: story Castle protagonist remains Nur`, ordinary.player.id === 'nur');
    const accepted = await page.evaluate(who => {
      const { x, y } = window.__NE__.snapshot().player;
      return window.__NE_SCALE_REVIEW__.pose(who, { x, y });
    }, who);
    check(`${who}: existing labelled render inspection selects body`, accepted);
    await page.keyboard.press('t');
    await page.waitForFunction(who => window.__NE__.snapshot().timing?.phase === 'practice' && window.__rearPaint.bodies.some(body => body.who === who), who);
    const practice = await paint(page);
    check(`${who}: one complete rear frame replaces segmented limb drawing`, practice.bodies.length === 1 && practice.oldParts === 0);
    check(`${who}: no authored teal route holds are drawn`, practice.routeHolds === 0);
    const body = practice.bodies[0];
    check(`${who}: atlas is sampled as one complete 4-by-2 cell`, body.args.length === 8 && body.args[2] === body.imageWidth / 4 && body.args[3] === body.imageHeight / 2);
    check(`${who}: rear body is upright, uniformly scaled and never mirrored`, body.a > 0 && body.d > 0 && Math.abs(body.a - body.d) < 1e-7 && Math.abs(body.b) < 1e-7 && Math.abs(body.c) < 1e-7);
    geometry[who] = body;
    await capture(page, `${who}-practice`);
    await record(page);
    await page.keyboard.press('ArrowLeft');
    const start = await state(page), phases = new Set();
    for (let index = 0; index < 4; index++) {
      const result = await cue(page);
      check(`${who}: timed ${result.expected.key} earns success and progress`, ['Great', 'Good'].includes(result.after.lastJudgment) && result.after.progress > result.before.progress && result.after.score > result.before.score);
      await page.waitForFunction(time => window.__NE__.snapshot().timing.elapsedMs >= time, result.after.elapsedMs + 145, { polling: 'raf' });
      await capture(page, `${who}-move-${index + 1}-reach`);
      phases.add(JSON.stringify(frame(await paint(page))));
      await page.waitForFunction(time => window.__NE__.snapshot().timing.elapsedMs >= time, result.after.elapsedMs + 330, { polling: 'raf' });
      await capture(page, `${who}-move-${index + 1}-settled`);
      phases.add(JSON.stringify(frame(await paint(page))));
    }
    check(`${who}: successes visibly advance several whole illustrated poses`, phases.size >= 4);
    const renderedFrames = await page.evaluate(() => [...new Set(window.__rearFrameHistory.map(sample => `${sample.sx},${sample.sy}`))]);
    check(`${who}: all eight whole-body cells are actually painted during the first climb cycle`, renderedFrames.length === 8);
    const climbed = await state(page);
    check(`${who}: successful motion raises shared wall contact`, climbed.activityContact.y < start.activityContact.y - 8);
    await page.waitForFunction(() => Math.abs(window.__NE__.snapshot().activityContact.progress - window.__NE__.snapshot().timing.progress) < 1e-9);
    const frozen = await paint(page), beforeWrong = await state(page);
    const wrong = await cue(page, true);
    await page.waitForTimeout(330);
    check(`${who}: wrong key loses points without moving the climber`, wrong.after.lastJudgment === 'Miss' && wrong.after.score < wrong.before.score && wrong.after.progress === wrong.before.progress && (await state(page)).activityContact.y === beforeWrong.activityContact.y);
    check(`${who}: miss holds a single complete pose`, JSON.stringify(frame(await paint(page))) === JSON.stringify(frame(frozen)));
    await capture(page, `${who}-miss-hesitation`);
    const beforeMenuFrame = frame(await paint(page));
    await page.keyboard.press('j');
    // Input state changes before the next canvas frame. Journey deliberately
    // paints the full hall under its overlay, so observe that completed paint
    // before comparing it with a later paused paint.
    await page.waitForFunction(() => window.__NE__.snapshot().timing.paused && window.__rearPaint.journeyPainted);
    const pauseState = await state(page), pauseFrame = frame(await paint(page));
    await page.waitForTimeout(650);
    const paused = await state(page);
    check(`${who}: Journey freezes timing, pose and shared ascent`, paused.timing.elapsedMs === pauseState.timing.elapsedMs && paused.activityContact.y === pauseState.activityContact.y && JSON.stringify(frame(await paint(page))) === JSON.stringify(pauseFrame));
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__NE__.snapshot().mode === 'world'
      && !window.__NE__.snapshot().timing.paused && window.__rearPaint.bodies.length === 1);
    check(`${who}: closing Journey resumes same climbing session`, (await state(page)).activityContact.y === pauseState.activityContact.y
      && JSON.stringify(frame(await paint(page))) === JSON.stringify(beforeMenuFrame));
    for (let index = 0; index < 4; index++) await cue(page);
    await finishRecording(page, who);
    await page.setViewportSize({ width: 960, height: 700 });
    await page.waitForTimeout(100); await capture(page, `${who}-960`);
    check(`${who}: responsive canvas remains within 960px viewport`, await page.locator('canvas').evaluate(canvas => canvas.getBoundingClientRect().width <= innerWidth + 1));
    await page.keyboard.press('r');
    check(`${who}: retry resets practice and ascent`, (await state(page)).timing.phase === 'practice' && (await state(page)).timing.progress === 0);
    await page.keyboard.press('g');
    await page.waitForFunction(() => window.__NE__.snapshot().timing.progress > 0);
    check(`${who}: gentle assist animates the same optional activity`, (await paint(page)).bodies[0]?.who === who && (await state(page)).timing.assisted);
    await page.keyboard.press('x');
    const exited = await state(page);
    check(`${who}: exit restores authored story identity and safe floor play`, !exited.timing && exited.player.id === ordinary.player.id && exited.mode === 'world');
    check(`${who}: inspection never changes memories or story protagonist`, JSON.stringify(exited.memories) === JSON.stringify(ordinary.memories) && exited.player.id === ordinary.player.id);
    await page.close();
  }
  const ratio = geometry.enrico.a / geometry.nur.a;
  check('Both rear sprites keep the canonical Enrico/Nur relative height', Math.abs(ratio - 222 / 208) < .0001);
  check('No browser exceptions or missing assets', errors.length === 0);
} catch (error) {
  fatal = String(error);
} finally {
  await fs.writeFile(`${output}/report.json`, JSON.stringify({ url: url.href, mode: portable ? 'exact Windows portable file' : 'real localhost Vite/Phaser',
    inspection: 'Existing labelled ?review=scale render override selects both bodies without changing authored Nur story identity. Anatomy is reviewed from complete new artwork and fresh runtime clips, not inferred from check counts.',
    checks, total: checks.length, passed: checks.filter(check => check.pass).length, errors, fatal, geometry, captures }, null, 2));
  await browser.close();
}
if (fatal) throw Error(fatal);
console.log(`Rear climbing browser checks: ${checks.filter(check => check.pass).length}/${checks.length}`);
