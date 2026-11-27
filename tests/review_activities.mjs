import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { launchBrowser } from '../scripts/browser-tool.mjs';
import { finishScript } from './story-driver.mjs';

const smoke = process.env.NE_ACTIVITY_SMOKE === '1';
const portable = process.env.NE_HOST_KIND === 'portable';
const output = process.env.NE_ACTIVITY_OUTPUT ?? `tests/results/activities-v2/${portable ? 'portable' : 'developer'}`;
const baseUrl = new URL(process.env.NE_URL ?? 'http://127.0.0.1:5173/');
baseUrl.searchParams.set('review', '1');
const keyCodes = { left: 'ArrowLeft', up: 'ArrowUp', right: 'ArrowRight', down: 'ArrowDown' };
const directions = Object.keys(keyCodes);
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1672, height: 941 } });
await context.addInitScript(() => {
  window.__activityPaint = [];
  const clear = CanvasRenderingContext2D.prototype.clearRect;
  CanvasRenderingContext2D.prototype.clearRect = function(...args) {
    if (this.canvas.width === 1672 && args[0] === 0 && args[1] === 0) window.__activityPaint = [];
    return clear.apply(this, args);
  };
  const fill = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function(label, x, y, ...rest) {
    if (this.canvas.width === 1672) {
      const matrix = this.getTransform();
      const width = this.measureText(String(label)).width;
      const left = x - (this.textAlign === 'center' ? width / 2 : this.textAlign === 'right' ? width : 0);
      window.__activityPaint.push({ text: String(label), x: x * matrix.a + y * matrix.c + matrix.e, y: x * matrix.b + y * matrix.d + matrix.f, left: left * matrix.a + matrix.e, right: (left + width) * matrix.a + matrix.e });
    }
    return fill.call(this, label, x, y, ...rest);
  };
});
const page = await context.newPage();
const errors = [], checks = [], frames = [], focusEvidence = [];
const earnedBests = {};
page.on('pageerror', error => errors.push(String(error)));
page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
const snapshot = () => page.evaluate(() => window.__NE__.snapshot());
function check(name, condition) { checks.push({ name, pass: !!condition }); assert.ok(condition, name); }

async function screenshot(name, expectedJudgment) {
  // PNG compression / browser screenshot transfer can exceed a 700ms cue.
  // Copy the actual painted canvas cheaply, then use the real Journey pause
  // while exporting that frozen review copy. Never modify the game clock.
  if (expectedJudgment) await page.waitForFunction(judgment =>
    window.__activityPaint.some(text => text.text === judgment), expectedJudgment);
  const captured = await page.evaluate(() => {
    const canvas = document.querySelector('canvas');
    const copy = document.createElement('canvas');
    copy.width = canvas.width; copy.height = canvas.height;
    copy.getContext('2d').drawImage(canvas, 0, 0);
    window.__activityStill = copy;
    const state = window.__NE__.snapshot();
    const recorder = window.__activityCapture?.recorder;
    const recording = recorder?.state === 'recording';
    if (recording) recorder.pause();
    return { state, pause: state.mode === 'world' && state.timing?.phase === 'running', recording };
  });
  let pausedTime;
  if (captured.pause) {
    await page.keyboard.press('j');
    await page.waitForFunction(() => window.__NE__.snapshot().mode === 'journey' && window.__NE__.snapshot().timing.paused);
    pausedTime = (await snapshot()).timing.elapsedMs;
  }
  try {
    const encoded = await page.evaluate(() => window.__activityStill.toDataURL('image/png').split(',')[1]);
    await fs.writeFile(`${output}/${name}.png`, Buffer.from(encoded, 'base64'));
    frames.push({ name, snapshot: captured.state, method: 'Actual painted canvas copied before real Journey pause; PNG exported while paused.' });
    if (captured.pause) assert.equal((await snapshot()).timing.elapsedMs, pausedTime, `${name}: PNG inspection keeps the clock frozen`);
  } finally {
    if (captured.pause) {
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => window.__NE__.snapshot().mode === 'world'
        && window.__activityPaint.some(text => text.text === 'Score'));
    }
    if (captured.recording) await page.evaluate(() => {
      if (window.__activityCapture.recorder.state === 'paused') window.__activityCapture.recorder.resume();
    });
  }
}

async function visit(index, id) {
  if ((await snapshot()).mode !== 'journey') await page.keyboard.press('j');
  await page.keyboard.press('Home');
  for (let step = 0; step < index; step++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForFunction(id => { const state = window.__NE__?.snapshot(); return state?.scene === id && !state.transitioning; }, id);
  check(`${id}: real Journey input loads scene`, (await snapshot()).scene === id);
}

async function beginRecording() {
  await page.evaluate(() => {
    const canvas = document.querySelector('canvas'), chunks = [];
    const recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: 'video/webm' });
    window.__activityCapture = { recorder, ready: new Promise(resolve => {
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = async () => resolve(Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer())));
    }) };
    recorder.start();
  });
}

async function endRecording(name) {
  // Exporting a large MediaRecorder blob and decoding it can be slow. Use the
  // real Journey pause so test inspection cost never plays the activity.
  await page.keyboard.press('j');
  await page.waitForFunction(() => window.__NE__.snapshot().mode === 'journey' && window.__NE__.snapshot().timing.paused);
  const pausedTime = (await snapshot()).timing.elapsedMs;
  const bytes = await page.evaluate(async () => {
    window.__activityCapture.recorder.stop(); return await window.__activityCapture.ready;
  });
  await fs.writeFile(`${output}/${name}.webm`, Buffer.from(bytes));
  check(`${name}: fresh movement recording has data`, bytes.length > 10000);
  const review = await context.newPage();
  await review.bringToFront();
  await page.waitForTimeout(120);
  const visibility = await page.evaluate(() => ({ hidden: document.hidden, focused: document.hasFocus() }));
  const strip = await review.evaluate(async data => {
    const video = document.createElement('video'); video.muted = true;
    video.src = `data:video/webm;base64,${data}`;
    await new Promise((resolve, reject) => { video.onloadedmetadata = resolve; video.onerror = reject; });
    if (!Number.isFinite(video.duration)) {
      video.currentTime = 1e10;
      await new Promise(resolve => video.onseeked = resolve);
    }
    const duration = video.duration;
    const canvas = document.createElement('canvas'); canvas.width = 1338; canvas.height = 800;
    const c = canvas.getContext('2d'); c.fillStyle = '#252023'; c.fillRect(0, 0, canvas.width, canvas.height);
    for (const [index, fraction] of [.05, .35, .65, .92].entries()) {
      const time = Math.max(.02, Math.min(duration - .05, duration * fraction));
      video.currentTime = time;
      await new Promise(resolve => video.onseeked = resolve);
      const x = index % 2 * 669, y = Math.floor(index / 2) * 400;
      c.drawImage(video, x, y, 669, 376);
      c.font = '17px Segoe UI'; c.fillStyle = '#f8f1e7'; c.fillText(`${time.toFixed(2)}s / actual recording`, x + 12, y + 394);
    }
    return canvas.toDataURL('image/png').split(',')[1];
  }, Buffer.from(bytes).toString('base64'));
  await fs.writeFile(`${output}/${name}-filmstrip.png`, Buffer.from(strip, 'base64'));
  const suspended = (await snapshot()).timing;
  focusEvidence.push({ name, ...visibility, pauseMechanism: 'real Journey during recording export/review', paused: suspended.paused, frozen: suspended.elapsedMs === pausedTime });
  check(`${name}: recording export and review leave the activity clock frozen`, suspended.paused && suspended.elapsedMs === pausedTime);
  await review.close(); await page.bringToFront();
  await page.keyboard.press('Escape');
}

/** Real physical keys scheduled against the public monotonic activity snapshot.
 * Exact 0ms scoring boundaries belong to unit tests; the browser observes RAF
 * latency and tests the central Great window plus a deliberately late Good. */
async function cue(offsetMs = 0, wrong = false, repeatKind) {
  const before = (await snapshot()).timing;
  const expected = before.cues[0];
  assert.ok(expected, 'A pending cue must exist before pressing');
  await page.waitForFunction(target => window.__NE__?.snapshot().timing.elapsedMs >= target, expected.atMs + offsetMs, { polling: 'raf' });
  const input = wrong ? directions[(directions.indexOf(expected.key) + 1) % directions.length] : expected.key;
  const key = keyCodes[input];
  assert.ok(key, `Known four-direction key: ${input}`);
  await page.keyboard.down(key);
  await page.waitForTimeout(20);
  const first = (await snapshot()).timing;
  if (repeatKind) {
    await page.keyboard.down(key);
    await page.waitForTimeout(30);
    const repeated = (await snapshot()).timing;
    check(`${repeatKind}: holding/repeating a physical key cannot score twice`, repeated.score === first.score && repeated.cueIndex === first.cueIndex);
  }
  await page.keyboard.up(key);
  await page.waitForTimeout(20);
  return { ...(await snapshot()).timing, expectedKey: expected.key, inputKey: input, scoreBefore: before.score };
}

async function checkScoreHud(kind) {
  const state = await snapshot();
  const texts = await page.evaluate(() => window.__activityPaint);
  const right = texts.filter(text => text.x > 1100);
  const combined = right.map(text => text.text).join(' ');
  check(`${kind}: minimal right-side Score and Best labels are rendered`, /\bscore\b/i.test(combined) && /\bbest\b/i.test(combined));
  const numbers = combined.match(/\b\d+\b/g) ?? [];
  check(`${kind}: rendered current and best numbers match game state`, numbers.length >= 2 && numbers.includes(String(state.timing.score)) && numbers.includes(String(state.activityBest)));
  const counters = right.filter(text => /\b(score|best)\b/i.test(text.text) || /^\d+$/.test(text.text));
  check(`${kind}: Score and Best text stays inside the game canvas`, counters.length >= 2 && counters.every(text => text.left >= 0 && text.right <= 1672));
}

async function verifyClimbingRecord() {
  if ((await snapshot()).timing.phase === 'practice') await page.keyboard.press('ArrowLeft');
  const deadline = Date.now() + 50000;
  while ((await snapshot()).timing.phase === 'running') {
    const current = (await snapshot()).timing;
    if (current.cues.length) await cue();
    else await page.waitForTimeout(100);
    assert.ok(Date.now() < deadline, 'Full scored run finishes within its short authored duration');
  }
  const complete = await snapshot(), earned = complete.timing.score;
  earnedBests.climb = earned;
  check('climb: a complete unassisted four-way run earns a positive record', earned > 1000 && complete.activityBest === earned && complete.timing.bestEligible);
  await screenshot('climb-earned-best');
  await page.setViewportSize({ width: 960, height: 700 });
  await page.waitForTimeout(120);
  await checkScoreHud('climb best at960px');
  await screenshot('climb-score-960');
  await page.setViewportSize({ width: 1672, height: 941 });
  await page.waitForTimeout(80);
  await page.reload();
  await page.waitForFunction(() => window.__NE__?.snapshot().scene === 'castle-top-rope');
  await page.keyboard.press('t');
  const restored = await snapshot();
  check('climb: Best survives an actual host reload and current score starts fresh', restored.activityBest === earned && restored.timing.phase === 'practice' && restored.timing.score === 0);
  return earned;
}

async function exercise(kind) {
  if (!smoke) await beginRecording();
  await screenshot(`${kind}-practice`);
  await page.keyboard.press('ArrowLeft');
  check(`${kind}: practice starts a fresh unscored clock`, (await snapshot()).timing.phase === 'running' && (await snapshot()).timing.score === 0);
  const chart = (await snapshot()).timing.cues;
  check(`${kind}: cue cadence is substantially faster than the old slow sequence`, chart.length === 3 && chart[1].atMs - chart[0].atMs <= 850 && chart[2].atMs - chart[1].atMs <= 850);
  const start = (await snapshot()).activityContact, correct = new Set();
  const great = await cue(0, false, kind); correct.add(great.expectedKey);
  check(`${kind}: a central timestamp key receives Great and high points`, great.lastJudgment === 'Great' && great.score - great.scoreBefore >= 800);
  const greatPoints = great.score - great.scoreBefore;
  await page.waitForTimeout(140);
  await screenshot(`${kind}-great-motion`, 'Great');
  const moved = (await snapshot()).activityContact;
  check(`${kind}: judgment visibly moves the same shared contact`, Math.hypot(moved.x - start.x, moved.y - start.y) > 1);
  await checkScoreHud(kind);
  if (!smoke) {
    const good = await cue(110); correct.add(good.expectedKey);
    check(`${kind}: Good timing earns fewer points than central Great`, good.lastJudgment === 'Good' && good.score > good.scoreBefore && good.score - good.scoreBefore < greatPoints);
    // After this deliberately late Good, the middle of the next gap is
    // safely outside both windows and beyond the physical-press spam guard.
    await page.waitForTimeout(180);
    const early = await snapshot();
    await page.keyboard.press(keyCodes[directions[(directions.indexOf(early.timing.cues[0].key) + 1) % directions.length]]);
    const afterEarly = await snapshot();
    check(`${kind}: an off-time press modestly reduces score without consuming a cue`, afterEarly.timing.score < early.timing.score && afterEarly.timing.cueIndex === early.timing.cueIndex);
    const progress = afterEarly.timing.progress;
    const wrong = await cue(0, true);
    check(`${kind}: wrong direction reduces score and hesitates without lost progress`, wrong.lastJudgment === 'Miss' && wrong.score < wrong.scoreBefore && wrong.progress === progress);
    await screenshot(`${kind}-miss-hesitation`, 'Miss');
  }
  for (let index = 0; correct.size < 4 && index < 12; index++) {
    const result = await cue();
    check(`${kind}: ${result.expectedKey} direction accepts real timing input`, result.lastJudgment === 'Great' || result.lastJudgment === 'Good');
    correct.add(result.expectedKey);
  }
  check(`${kind}: all four arrow directions are playable`, correct.size === 4);
  if (!smoke) {
    await endRecording(`${kind}-timed-motion`);
    await page.keyboard.press('j');
    await page.waitForTimeout(100);
    const paused = (await snapshot()).timing.elapsedMs;
    await page.waitForTimeout(700);
    check(`${kind}: Journey pauses the activity clock`, (await snapshot()).timing.elapsedMs === paused);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
    check(`${kind}: closing Journey resumes the same activity`, (await snapshot()).timing.kind === kind && (await snapshot()).mode === 'world');
    const beforeRetryBest = (await snapshot()).activityBest;
    await page.keyboard.press('r');
    const retry = await snapshot();
    check(`${kind}: retry returns to clean practice without losing Best`, retry.timing.phase === 'practice' && retry.timing.progress === 0 && retry.timing.score === 0 && retry.activityBest === beforeRetryBest);
  }
  let best = (await snapshot()).activityBest;
  if (kind === 'climb') best = await verifyClimbingRecord();
  if (smoke) return;
  await page.keyboard.press('g');
  const assist = await snapshot();
  check(`${kind}: assist starts the same cues without record eligibility`, assist.timing.assisted && !assist.timing.bestEligible);
  await page.waitForFunction(() => window.__NE__.snapshot().timing.progress > 0);
  check(`${kind}: assist earns visible progress`, (await snapshot()).timing.progress > 0);
  await page.mouse.click(897, 907);
  const completed = await snapshot();
  check(`${kind}: pointer finish safely completes without changing Best`, completed.timing.phase === 'complete' && completed.activityBest === best && !completed.timing.bestEligible);
  await screenshot(`${kind}-complete`);
}

let fatal;
try {
  await page.goto(baseUrl.href);
  await page.waitForFunction(() => window.__NE__);
  const version = await page.evaluate(() => window.__NE__.version);
  check(portable ? 'Exact portable host starts' : 'Actual developer host is Phaser', portable ? !version.includes('phaser') : version.includes('phaser'));
  await visit(9, 'castle-top-rope');
  await page.keyboard.press('t'); await exercise('climb');
  await page.keyboard.press('x'); check('Climb exit restores safe floor play', !(await snapshot()).timing);
  await visit(12, 'toya-lake');
  await page.keyboard.press('t'); await exercise('canoe');
  await page.keyboard.press('x'); check('Canoe exit restores optional scene interactions', !(await snapshot()).timing);
  await visit(16, 'tenerife-coast');
  const entry = (await snapshot()).interactions.find(item => item.sequence === 'water-intro');
  assert.ok(entry, 'The master water introduction has an available real interaction');
  const point = entry.marker;
  const bounds = await page.locator('canvas').boundingBox();
  await page.mouse.click(bounds.x + point.x / 1672 * bounds.width, bounds.y + point.y / 941 * bounds.height);
  await page.waitForFunction(() => window.__NE__.snapshot().script.currentSectionId === 'water-intro', null, { timeout: 15000 });
  await finishScript(page);
  check('The exact master water introduction completes before optional timing play', (await snapshot()).script.completedSectionIds.includes('water-intro'));
  check('Water entry starts Nur surfing', (await snapshot()).timing?.kind === 'surf' && (await snapshot()).player.id === 'nur');
  await exercise('surf');
  await page.mouse.click(1213, 907);
  check('Pointer turn gives Enrico his windsurf rig', (await snapshot()).timing?.kind === 'windsurf' && (await snapshot()).player.id === 'enrico');
  await exercise('windsurf');
  await page.keyboard.press('x');
  check('Water exit returns as Nur safely on sand', (await snapshot()).coast.phase === 'beach' && (await snapshot()).player.id === 'nur' && !(await snapshot()).timing);
  await visit(9, 'castle-top-rope');
  await page.keyboard.press('t');
  check('Playing the other three activities preserves the stored climbing Best', (await snapshot()).activityBest === earnedBests.climb);
  await page.keyboard.press('x');
  check('No browser exceptions or missing runtime assets', errors.length === 0);
} catch (error) {
  fatal = String(error);
  await page.screenshot({ path: `${output}/failure.png` }).catch(() => {});
} finally {
  if (!fatal) await fs.rm(`${output}/failure.png`, { force: true });
  await fs.writeFile(`${output}/report.json`, JSON.stringify({
    url: baseUrl,
    mode: smoke ? `four directions, score/Best and visible motion in ${portable ? 'portable' : 'developer'} host` : 'full four-way timing, score/Best, persistence and fresh motion evidence',
    method: `${portable ? 'Exact generated portable file at its Windows file origin' : 'Actual Vite/Phaser localhost entry'} in installed Microsoft Edge. Real keyboard/pointer input; scheduling reads public snapshots. Full runs record actual canvas motion and inspect actual Score/Best paint calls. Stills copy actual painted canvas pixels before real Journey pause; PNG compression/export and video decoding occur while paused. The recorder pauses during still inspection. No clock or game state is directly changed; native hidden-tab behavior is reported only as observed state.`,
    checks, passed: checks.filter(check => check.pass).length, total: checks.length, errors, fatal, frames, focusEvidence,
  }, null, 2));
  await browser.close();
}
if (fatal) throw Error(fatal);
console.log(`Activity browser checks: ${checks.filter(check => check.pass).length}/${checks.length}.`);
