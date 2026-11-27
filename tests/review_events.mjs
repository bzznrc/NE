/** Focused scripted-event acceptance: real pointer/keyboard and read-only
 * diagnostics. Baseline mode deliberately uses the preceding compiled build. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { launchBrowser } from '../scripts/browser-tool.mjs';
import { readMasterScriptSource } from '../scripts/script-source.mjs';
import { bundle } from '../scripts/build-portable.mjs';

const baseline = process.env.NE_EVENTS_BASELINE === '1';
const portable = process.env.NE_HOST_KIND === 'portable';
const phase = baseline ? 'baseline' : portable ? 'portable' : 'developer';
const output = process.env.NE_EVENTS_OUTPUT ?? `tests/results/scripted-events/${phase}`;
const baseURL = new URL(process.env.NE_URL ?? (baseline ? 'http://127.0.0.1:4173/' : 'http://127.0.0.1:5173/'));
baseURL.searchParams.set('review', '1');
const eventScenes = ['castle-top-rope', 'turin-apartment', 'osaka-sushi', 'amsterdam-apartment'];
const requestedScenes = process.env.NE_EVENTS_SCENES?.split(',');
const targets = requestedScenes ? eventScenes.filter(scene => requestedScenes.includes(scene)) : eventScenes;
assert.ok(targets.length && (!requestedScenes || targets.length === requestedScenes.length), 'Requested event scenes must be existing focused settings');
const { document: master, sourceHash } = readMasterScriptSource();
const sourceScenes = master.acts.flatMap(act => act.scenes);
const { journeyStops } = vm.runInNewContext(bundle('src/content/journey.ts'));
const checks = [], errors = [], missing = [], captures = [], recordings = [], observations = [];
let portableArtifact;
let activePage, failureState;
await fs.mkdir(output, { recursive: true });

function check(name, value, detail) {
  checks.push({ name, pass: !!value, ...(detail === undefined ? {} : { detail }) });
  console.log(`${value ? 'PASS' : 'FAIL'} ${name}`);
  assert.ok(value, name);
}
const browser = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1672, height: 941 }, deviceScaleFactor: 1 });
await context.addInitScript(() => {
  window.__eventPaint = { texts: [], images: [], lines: [], rectangles: [] };
  window.__placementPaintSamples = [];
  window.__arrivalPaintSamples = [];
  let arrivalSampleQueued = false;
  const sampleArrivalPaint = () => {
    if (arrivalSampleQueued) return;
    arrivalSampleQueued = true;
    queueMicrotask(() => {
      arrivalSampleQueued = false;
      const supporting = window.__NE__?.snapshot().supporting;
      if (!supporting?.arrivalVisible || !supporting.arrival) return;
      window.__arrivalPaintSamples.push({ arrival: supporting.arrival,
        images: window.__eventPaint.images.slice() });
      if (window.__arrivalPaintSamples.length > 1024) window.__arrivalPaintSamples.shift();
    });
  };
  let placementSampleQueued = false;
  const samplePlacementPaint = () => {
    if (placementSampleQueued) return;
    placementSampleQueued = true;
    // The renderer finishes synchronously. Observe its complete paint and the
    // matching read-only state in one microtask, rather than across two browser
    // round trips that can straddle a short placement animation.
    queueMicrotask(() => {
      placementSampleQueued = false;
      const placement = window.__NE__?.snapshot().scriptPresentation?.placement;
      if (placement?.phase !== 'placing') return;
      const { images, rectangles } = window.__eventPaint;
      window.__placementPaintSamples.push({ placement, images: images.slice(), rectangles: rectangles.slice() });
      if (window.__placementPaintSamples.length > 1024) window.__placementPaintSamples.shift();
    });
  };
  const prototype = CanvasRenderingContext2D.prototype;
  const clear = prototype.clearRect, fill = prototype.fillText, draw = prototype.drawImage, line = prototype.lineTo, curve = prototype.quadraticCurveTo, fillRect = prototype.fillRect;
  const names = new WeakMap();
  prototype.clearRect = function(...args) {
    if (this.canvas.width === 1672 && args[0] === 0 && args[1] === 0)
      window.__eventPaint = { texts: [], images: [], lines: [], rectangles: [] };
    return clear.apply(this, args);
  };
  prototype.fillText = function(text, x, y, ...args) {
    if (this.canvas.width === 1672) {
      const width = this.measureText(text).width, matrix = this.getTransform();
      const offset = this.textAlign === 'center' ? width / 2 : this.textAlign === 'right' ? width : 0;
      window.__eventPaint.texts.push({ text: String(text), left: x - offset + matrix.e, right: x - offset + width + matrix.e, y: y + matrix.f });
    }
    return fill.call(this, text, x, y, ...args);
  };
  prototype.drawImage = function(image, ...args) {
    if (this.canvas.width === 1672) {
      if (!names.has(image)) {
        const src = image.src ?? '';
        names.set(image, src.startsWith('data:')
          ? Object.entries(window.NE_ASSETS ?? {}).find(([, value]) => value === src)?.[0] ?? 'embedded-image'
          : src.split('/').at(-1));
      }
      const m = this.getTransform();
      window.__eventPaint.images.push({ asset: names.get(image), width: image.width, height: image.height, args,
        transform: { a: m.a, b: m.b, c: m.c, d: m.d, e: m.e, f: m.f } });
      if (/placement/i.test(names.get(image))) samplePlacementPaint();
      if (/arrival/i.test(names.get(image))) sampleArrivalPaint();
    }
    return draw.call(this, image, ...args);
  };
  prototype.lineTo = function(x, y) {
    if (this.canvas.width === 1672) {
      const m = this.getTransform();
      window.__eventPaint.lines.push({ x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f });
    }
    return line.call(this, x, y);
  };
  prototype.quadraticCurveTo = function(cx, cy, x, y) {
    if (this.canvas.width === 1672) {
      const m = this.getTransform();
      window.__eventPaint.lines.push({ x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f,
        cx: m.a * cx + m.c * cy + m.e, cy: m.b * cx + m.d * cy + m.f });
    }
    return curve.call(this, cx, cy, x, y);
  };
  prototype.fillRect = function(x, y, width, height) {
    if (this.canvas.width === 1672 && width > 16 && width < 50 && height > 16 && height < 45) {
      const m = this.getTransform();
      window.__eventPaint.rectangles.push({ width, height,
        bottom: { x: m.a * (x + width / 2) + m.c * (y + height) + m.e,
          y: m.b * (x + width / 2) + m.d * (y + height) + m.f } });
    }
    return fillRect.call(this, x, y, width, height);
  };
});
const state = page => page.evaluate(() => window.__NE__?.snapshot());
async function newScene(sceneId, fixture = {}) {
  const page = await context.newPage();
  activePage = page;
  page.on('pageerror', error => errors.push({ scene: sceneId, error: String(error) }));
  page.on('console', message => { if (message.type() === 'error') errors.push({ scene: sceneId, text: message.text() }); });
  page.on('response', response => { if (response.status() >= 400) missing.push({ scene: sceneId, status: response.status(), url: response.url() }); });
  await page.addInitScript(({ sceneId, fixture }) => {
    if (sessionStorage.getItem('ne-event-fixture')) return;
    localStorage.setItem('ne.v06', JSON.stringify({ version: 6, sceneId, visited: [sceneId], memories: [], scenes: {}, ...fixture }));
    sessionStorage.setItem('ne-event-fixture', '1');
  }, { sceneId, fixture });
  await page.goto(baseURL.href);
  await page.waitForFunction(id => window.__NE__?.snapshot().scene === id && !window.__NE__.snapshot().transitioning, sceneId);
  return page;
}
async function screenshot(page, name) {
  const file = `${output}/${name}.png`;
  await page.screenshot({ path: file }); captures.push(file);
}
async function clickPoint(page, point) {
  const canvas = await page.locator('canvas').boundingBox();
  assert.ok(canvas, 'A live game canvas is required');
  await page.mouse.click(canvas.x + point.x * canvas.width / 1672, canvas.y + point.y * canvas.height / 941);
}
async function recordStart(page) {
  await page.evaluate(() => {
    const canvas = document.querySelector('canvas'), stream = canvas.captureStream(24), chunks = [];
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
    window.__eventRecording = { recorder, ready: new Promise(resolve => {
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => {
        stream.getTracks().forEach(track => track.stop());
        const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(',')[1]);
        reader.readAsDataURL(new Blob(chunks, { type: 'video/webm' }));
      };
    }) };
    recorder.start();
  });
}
async function recordEnd(page, name) {
  const before = await state(page);
  if (before.mode !== 'journey') await page.keyboard.press('j');
  const encoded = await page.evaluate(() => {
    window.__eventRecording.recorder.stop(); return window.__eventRecording.ready;
  });
  const bytes = Buffer.from(encoded, 'base64'), file = `${output}/${name}.webm`;
  await fs.writeFile(file, bytes);
  assert.ok(bytes.length > 10000, 'A recorded event contains actual moving game frames');
  const review = await context.newPage();
  const strip = await review.evaluate(async base64 => {
    const video = document.createElement('video'); video.muted = true;
    video.src = `data:video/webm;base64,${base64}`;
    await new Promise((resolve, reject) => { video.onloadedmetadata = resolve; video.onerror = reject; });
    if (!Number.isFinite(video.duration)) {
      video.currentTime = 1e10; await new Promise(resolve => { video.onseeked = resolve; });
    }
    const canvas = document.createElement('canvas'); canvas.width = 1338; canvas.height = 800;
    const c = canvas.getContext('2d'); c.fillStyle = '#252023'; c.fillRect(0, 0, canvas.width, canvas.height);
    for (const [index, fraction] of [.12, .36, .63, .88].entries()) {
      const seconds = Math.min(video.duration - .03, Math.max(.01, video.duration * fraction));
      video.currentTime = seconds; await new Promise(resolve => { video.onseeked = resolve; });
      const x = index % 2 * 669, y = Math.floor(index / 2) * 400;
      c.drawImage(video, x, y, 669, 376); c.fillStyle = '#f8f1e7'; c.font = '17px Segoe UI';
      c.fillText(`${seconds.toFixed(2)}s / actual scripted event`, x + 10, y + 394);
    }
    return canvas.toDataURL('image/png').split(',')[1];
  }, encoded);
  const filmstrip = `${output}/${name}-filmstrip.png`;
  await fs.writeFile(filmstrip, Buffer.from(strip, 'base64'));
  await review.close(); await page.bringToFront();
  if (before.mode !== 'journey') await page.keyboard.press('Escape');
  recordings.push({ file, bytes: bytes.length, filmstrip });
}
async function beginSection(page, sceneId, sectionId) {
  const before = await state(page);
  const interaction = before.interactions.find(item => item.sequence === sectionId);
  assert.ok(interaction, `${sceneId}/${sectionId} has an available mapped interaction`);
  await clickPoint(page, interaction.marker);
  await page.waitForFunction(({ sceneId, sectionId }) => {
    const snapshot = window.__NE__?.snapshot();
    return snapshot && (snapshot.scene !== sceneId || snapshot.script.currentSectionId === sectionId);
  }, { sceneId, sectionId }, { timeout: 20000 });
  assert.equal((await state(page)).scene, sceneId, 'The pointer selects the event, not an overlapping portal');
}
async function playSection(page, sceneId, sectionId, { onLine, onPending, onWait, delayMs = 250 } = {}) {
  const source = sourceScenes.find(scene => scene.runtime_id === sceneId).sections.find(section => section.id === sectionId);
  const expected = source.beats.flatMap((beat, index) => beat.type === 'dialogue' ? [{ ...beat, index }] : []);
  const speech = []; let lastBeat = -1;
  await beginSection(page, sceneId, sectionId);
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    const snapshot = await state(page), script = snapshot.script;
    if (!script.currentSectionId && script.completedSectionIds.includes(sectionId)) break;
    if (script.currentLine) {
      const line = script.currentLine, index = script.currentBeatIndex;
      if (index !== lastBeat) {
        const next = expected[speech.length];
        assert.deepEqual({ speaker: line.speaker, text: line.text, delivery: line.delivery },
          { speaker: next.speaker, text: next.text, delivery: next.delivery }, 'Only exact approved speech plays in source order');
        assert.equal(index, next.index); speech.push({ ...line, index }); lastBeat = index;
      }
      await page.waitForFunction(text => {
        const normalize = value => value.replace(/\s+/gu, ' ').trim();
        return normalize(window.__eventPaint.texts.map(item => item.text).join(' ')).includes(normalize(text));
      }, line.text, { timeout: 6000 });
      if (onLine) await onLine(page, line, index);
      if (delayMs) await page.waitForTimeout(delayMs);
      await page.keyboard.press('e');
    } else if (script.pendingAction) {
      if (onPending) await onPending(page, script.pendingAction, snapshot);
      await page.keyboard.press('e');
    } else {
      if (onWait) await onWait(page, snapshot);
      await page.waitForTimeout(40);
    }
  }
  const final = await state(page);
  assert.ok(final.script.completedSectionIds.includes(sectionId), `${sceneId}/${sectionId} completes`);
  assert.equal(speech.length, expected.length, 'Every approved speech beat played once');
  observations.push({ sceneId, sectionId, speech, final });
  return final;
}
const near = (a, b, tolerance = .01) => Math.hypot(a.x - b.x, a.y - b.y) <= tolerance;
async function menuPause(page, name) {
  await page.keyboard.press('j');
  const paused = await state(page);
  assert.equal(paused.mode, 'journey');
  await page.waitForTimeout(450);
  const held = await state(page);
  const clocks = value => ({ supporting: value.supporting?.elapsedMs,
    cue: value.supporting?.cueElapsedMs, meal: value.scriptPresentation?.meal?.elapsedMs,
    placement: value.scriptPresentation?.placement?.elapsedMs,
    keepsakes: value.scriptPresentation?.keepsakes, photo: value.scriptPresentation?.photo,
    tensions: value.supporting?.ropes.map(rope => rope.tension) });
  check(`${name}: Journey freezes event and placement clocks`, JSON.stringify(clocks(paused)) === JSON.stringify(clocks(held)));
  await page.keyboard.press('Escape');
  const resumed = await state(page);
  check(`${name}: closing Journey restores the prior event context`, resumed.mode === (paused.script.currentSectionId ? 'dialogue' : 'world'));
}
async function journeyTo(page, sceneId) {
  if ((await state(page)).mode !== 'journey') await page.keyboard.press('j');
  await page.keyboard.press('Home');
  const index = journeyStops.findIndex(stop => stop.sceneId === sceneId);
  assert.ok(index >= 0);
  for (let step = 0; step < index; step++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForFunction(id => window.__NE__?.snapshot().scene === id && !window.__NE__.snapshot().transitioning, sceneId);
}
function validateActors(snapshot) {
  const actors = snapshot.supporting.actors;
  assert.equal(new Set(actors.map(actor => actor.id)).size, actors.length, 'Every supporting person has one stable identity');
  for (const actor of actors) {
    assert.ok(Number.isFinite(actor.scale) && actor.scale > 0, `${actor.id} has a calibrated positive scale`);
    assert.ok(Object.values(actor.pins).every(pin => Number.isFinite(pin.x) && Number.isFinite(pin.y)), `${actor.id} contact pins are finite`);
    assert.ok(!['nur', 'enrico'].includes(actor.asset), 'Supporting identities never borrow protagonist art');
    if (actor.artStatus === 'pending') assert.equal(actor.visible, false, 'Missing references never invent a visible character');
  }
  for (const rope of snapshot.supporting.ropes) {
    const climber = actors.find(actor => actor.id === rope.climber), belayer = actors.find(actor => actor.id === rope.belayer);
    assert.ok(climber && belayer);
    assert.ok(near(rope.harness, climber.pins.harness), 'A rope stays registered to its climber harness');
    assert.ok(near(rope.device, belayer.pins.harness), 'A rope stays registered to its belay device');
    assert.ok(near(rope.brakeHand, belayer.pins.brakeHand), 'The rope tail stays registered to its brake hand');
  }
}
async function uniformSupportingArt(page) {
  const paint = await page.evaluate(() => window.__eventPaint);
  const images = paint.images.filter(image => /yingruo|namrata|flora|friso|meal[-a-z]|placement/i.test(image.asset));
  for (const image of images) {
    const m = image.transform, scaleX = Math.hypot(m.a, m.b), scaleY = Math.hypot(m.c, m.d);
    const sourceWidth = image.args.length === 8 ? image.args[2] : image.width;
    const sourceHeight = image.args.length === 8 ? image.args[3] : image.height;
    const width = image.args.length === 8 ? image.args[6] : image.args.length === 4 ? image.args[2] : image.width;
    const height = image.args.length === 8 ? image.args[7] : image.args.length === 4 ? image.args[3] : image.height;
    assert.ok(Math.abs(width * scaleX / sourceWidth - height * scaleY / sourceHeight) < .001,
      `${image.asset} is drawn uniformly, without stretching a body or pose`);
  }
  return images;
}
async function renderedRopePins(page, snapshot) {
  const lines = await page.evaluate(() => window.__eventPaint.lines);
  const expected = snapshot.supporting.ropes.flatMap(rope => rope.segments?.filter(segment => segment.rendered) ?? []);
  for (const segment of expected) assert.ok(lines.some(point => near(point, segment.to, .5)),
    `Actual rendered ${segment.role} rope endpoint meets the registered contact`);
  return expected.length;
}
function paintedBounds(image) {
  const [x, y, width, height] = image.args.length === 8 ? image.args.slice(4, 8)
    : image.args.length === 4 ? image.args : [image.args[0], image.args[1], image.width, image.height];
  const m = image.transform;
  const corners = [[x, y], [x + width, y], [x, y + height], [x + width, y + height]].map(([px, py]) => ({
    x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f,
  }));
  return { left: Math.min(...corners.map(point => point.x)), right: Math.max(...corners.map(point => point.x)),
    top: Math.min(...corners.map(point => point.y)), bottom: Math.max(...corners.map(point => point.y)) };
}

async function castleEvent(page) {
  const initial = await state(page); validateActors(initial);
  check('Castle: three distinct scripted friends bind to the existing hall', ['yingruo', 'flora', 'namrata'].every(id => initial.supporting.actors.some(actor => actor.id === id)));
  check('Castle: all three referenced friends use their own dedicated artwork', ['yingruo', 'flora', 'namrata'].every(id => initial.supporting.actors.find(actor => actor.id === id)?.visible));
  const initialFrames = await uniformSupportingArt(page);
  check('Castle: actual canvas draws three registered supporting bodies', initialFrames.length >= 3);
  const namrata = initial.supporting.actors.find(actor => actor.id === 'namrata');
  await clickPoint(page, namrata.contact);
  await page.waitForTimeout(100);
  await page.waitForFunction(() => window.__NE__?.snapshot().player.pose !== 'walk', null, { timeout: 18000 });
  const stood = await state(page);
  check('Castle: free walking respects the belayer foot space', stood.mode === 'world' && !near(stood.player, namrata.contact, 22));
  await recordStart(page);
  let shout = false, tightened = false, pullPaused = false;
  const ropeMotion = [];
  await playSection(page, 'castle-top-rope', 'yingruo', { delayMs: 900, onLine: async (current, line) => {
    const snapshot = await state(current); validateActors(snapshot);
    check('Castle: drawn rope endpoints remain attached to actor pins', await renderedRopePins(current, snapshot) >= 4);
    if (line.speaker === 'Yingruo') {
      shout = true;
      const actor = snapshot.supporting.actors.find(actor => actor.id === 'yingruo');
      check('Castle: TAKE speech activates Yingruo hanging/shout expression', actor.pose === 'hanging' && actor.expression === 'speaking');
      check('Castle: both leads have separate space before the conversation',
        Math.hypot(snapshot.player.x - snapshot.companion.x, snapshot.player.y - snapshot.companion.y) >= 100 * snapshot.player.scale - 1);
      const before = snapshot.player;
      await current.keyboard.down('d'); await current.waitForTimeout(180); await current.keyboard.up('d');
      check('Castle: movement cannot displace the protagonist during dialogue', near(before, (await state(current)).player));
      await current.keyboard.press('t');
      check('Castle: an activity cannot start inside a scripted line', (await state(current)).timing === null);
      await menuPause(current, 'Castle shout'); await screenshot(current, 'castle-yingruo-take');
    } else {
      tightened = snapshot.supporting.ropes.find(rope => rope.climber === 'yingruo').tension > .45;
      await screenshot(current, 'castle-yingruo-rope-tightened');
    }
  }, onWait: async (current, snapshot) => {
    if (snapshot.supporting.lastCue === 'rope-tighten') {
      if (!pullPaused) { pullPaused = true; await menuPause(current, 'Castle rope pull'); }
      const after = await state(current), rope = after.supporting.ropes.find(rope => rope.climber === 'yingruo');
      const lines = await current.evaluate(() => window.__eventPaint.lines);
      const actual = lines.find(point => point.cx !== undefined && near(point, rope.harness, .5));
      ropeMotion.push({ elapsedMs: after.supporting.cueElapsedMs, tension: rope.tension, controlX: actual?.cx, painted: after.rendering.painted });
    }
  } });
  check('Castle: authored rope-tighten beat changes rope tension', shout && tightened);
  check('Castle: rope tension changes actual painted curve geometry over time', new Set(ropeMotion.filter(sample => Number.isFinite(sample.controlX)).map(sample => sample.controlX.toFixed(2))).size > 2);
  observations.push({ sceneId: 'castle-top-rope', ropeMotion });
  const advice = [], floraMotion = [];
  const fixedHolds = initial.supporting.holds.map(hold => ({ id: hold.id, position: hold.position }));
  let lookDownCaptured = false;
  const sampleFlora = async (current, snapshot) => {
    const flora = snapshot.supporting.actors.find(actor => actor.id === 'flora');
    assert.equal(snapshot.supporting.holds.length, 4, 'Flora has four authored hand/foot contacts');
    assert.deepEqual(snapshot.supporting.holds.map(hold => ({ id: hold.id, position: hold.position })), fixedHolds,
      'Wall holds stay fixed while the complete pose changes');
    assert.ok(snapshot.supporting.holds.every(hold => near(hold.position, hold.contact, hold.radius + .1)),
      'Both palms and both toes remain on their intended holds');
    floraMotion.push({ cue: snapshot.supporting.lastCue, frame: flora.frame, expression: flora.expression, pose: flora.pose });
    if (snapshot.supporting.lastCue === 'flora-look-down' && !lookDownCaptured) {
      lookDownCaptured = true; await screenshot(current, 'castle-flora-look-down');
    }
  };
  await playSection(page, 'castle-top-rope', 'flora', { delayMs: 900, onLine: async (current, line) => {
    const snapshot = await state(current); validateActors(snapshot);
    await sampleFlora(current, snapshot);
    const paint = await current.evaluate(() => window.__eventPaint);
    const belayer = paint.images.find(image => /namrata/i.test(image.asset));
    const leads = paint.images.filter(image => /^(?:nur|enrico)(?:-city|-active|-water)?(?:\.png)?$/i.test(image.asset));
    const belayerBounds = paintedBounds(belayer);
    check('Castle: both painted lead bodies leave the belayer visible', leads.length === 2
      && leads.every(image => paintedBounds(image).right <= belayerBounds.left - 3));
    const flora = snapshot.supporting.actors.find(actor => actor.id === 'flora');
    check('Castle: Flora retains her wall/harness squat stance', flora.plane === 'wall' && flora.contactKind === 'harness' && /squat|look-down/.test(flora.pose));
    await renderedRopePins(current, snapshot);
    if (line.speaker === 'Namrata') {
      advice.push(line.text);
      const actor = snapshot.supporting.actors.find(actor => actor.id === 'namrata');
      check(`Castle: Namrata reacts to “${line.text}”`, actor.pose === 'belaying' && actor.expression === 'speaking');
      await screenshot(current, `castle-namrata-advice-${advice.length}`);
      if (advice.length === 1) {
        await current.waitForTimeout(1550);
        const settled = await state(current), body = settled.supporting.actors.find(actor => actor.id === 'namrata');
        const paint = await current.evaluate(() => window.__eventPaint);
        const drawn = paint.images.find(image => /namrata/i.test(image.asset));
        check('Castle: a long-held advice line paints the settled whole-body frame', body.frame === 0
          && JSON.stringify(drawn.args.slice(0, 4)) === JSON.stringify([body.sourceFrame.source.x, body.sourceFrame.source.y,
            body.sourceFrame.source.w, body.sourceFrame.source.h]));
        await renderedRopePins(current, settled);
        await screenshot(current, 'castle-namrata-advice-settled');
        await current.waitForTimeout(350);
        const idle = await state(current);
        check('Castle: settled dialogue resumes cached rendering', idle.rendering.painted - settled.rendering.painted <= 2
          && idle.rendering.skipped > settled.rendering.skipped);
      }
    }
  }, onWait: sampleFlora });
  const expectedAdvice = sourceScenes.find(scene => scene.runtime_id === 'castle-top-rope').sections
    .find(section => section.id === 'flora').beats.filter(beat => beat.type === 'dialogue' && beat.speaker === 'Namrata').map(beat => beat.text);
  check('Castle: both approved advice lines stay intact', advice.length === 2 && JSON.stringify(advice) === JSON.stringify(expectedAdvice));
  check('Castle: Flora visibly uses squat, speech and look-down complete poses', lookDownCaptured && new Set(floraMotion.map(sample => sample.frame)).size === 3);
  observations.push({ sceneId: 'castle-top-rope', floraMotion });
  await recordEnd(page, 'castle-scripted-friends');
  const final = await state(page);
  check('Castle: source completion grants the existing memory once', final.memories.filter(id => id === 'castle-evenings').length === 1);
  await screenshot(page, 'castle-complete');
  await page.reload(); await page.waitForFunction(() => !!window.__NE__?.snapshot().supporting);
  check('Castle: saved completion survives reload', (await state(page)).script.completedSectionIds.includes('flora'));
  const memories = [...(await state(page)).memories];
  await playSection(page, 'castle-top-rope', 'yingruo', { delayMs: 0 });
  check('Castle: replay preserves earned memories without duplicate rewards', JSON.stringify((await state(page)).memories) === JSON.stringify(memories));
}

async function turinEvent(page) {
  await recordStart(page);
  let stove = false, reaction = false, preparing = false;
  await playSection(page, 'turin-apartment', 'dinner', { delayMs: 850, onLine: async (current, line, index) => {
    const snapshot = await state(current); validateActors(snapshot);
    const friso = snapshot.supporting.actors.find(actor => actor.id === 'friso');
    stove ||= friso?.visible && friso.artStatus === 'placeholder';
    check('Turin: both protagonists are seated at distinct glass-table contacts', snapshot.supporting.tableSeated
      && snapshot.supporting.protagonists?.length === 2
      && new Set(snapshot.supporting.protagonists.map(actor => actor.id)).size === 2);
    const nur = snapshot.supporting.protagonists.find(actor => actor.id === 'nur');
    check('Turin: the near listener faces the current conversation', nur.facing === (line.speaker === 'Friso' ? 'left' : 'right'));
    const beat = sourceScenes.find(scene => scene.runtime_id === 'turin-apartment').sections.find(section => section.id === 'dinner').beats[index];
    if (beat.stage?.cue === 'eggs-off-heat' && !reaction) {
      reaction = snapshot.supporting.stove === 'off-heat';
      await menuPause(current, 'Turin carbonara');
      await screenshot(current, 'turin-friso-eggs-off-heat');
    }
    await uniformSupportingArt(current);
  }, onWait: async (_current, snapshot) => { preparing ||= snapshot.supporting.stove === 'stirring'; } });
  check('Turin: authorised Friso placeholder prepares then takes the pan off heat', stove && preparing && reaction);
  const graduates = (await state(page)).supporting.actors.filter(actor => actor.id.startsWith('graduate-'));
  check('Turin: unreferenced Graduates retain distinct pending-art bindings', graduates.length >= 2 && graduates.every(actor => actor.artStatus === 'pending' && !actor.visible));
  await playSection(page, 'turin-apartment', 'visit', { delayMs: 800, onLine: async current => {
    const snapshot = await state(current);
    check('Turin: arrival bags stay inside the existing apartment', snapshot.scene === 'turin-apartment' && snapshot.scriptPresentation.bags);
    await screenshot(current, 'turin-arrival-bags');
  } });
  const arrivalSamples = await page.evaluate(() => window.__arrivalPaintSamples);
  const arrivalBodies = sample => sample.images.filter(image => /^(enrico-arrival\.png|arrivalEnrico)$/.test(image.asset));
  check('Turin: four whole carrying/lowering/releasing/return poses are actually painted',
    new Set(arrivalSamples.map(sample => sample.arrival.frame)).size === 4);
  check('Turin: arrival paints exactly one complete visitor and no duplicate walking Enrico',
    arrivalSamples.length > 0 && arrivalSamples.every(sample => arrivalBodies(sample).length === 1
      && arrivalBodies(sample)[0].args.length === 8
      && !sample.images.some(image => /^(enrico\.png|enrico)$/.test(image.asset))));
  check('Turin: painted bags stay on the measured hand until release and rest on the floor',
    arrivalSamples.every(({ arrival }) => arrival.released
      ? Math.abs(arrival.bagBottom-arrival.floorY) < .001
      : Math.hypot(arrival.bagGrip.x-arrival.hand.x,arrival.bagGrip.y-arrival.hand.y) < .001));
  observations.push({ scene: 'turin-apartment', arrivalSamples });
  await recordEnd(page, 'turin-carbonara-and-arrival');
  const final = await state(page);
  check('Turin: dinner and arrival complete with one unchanged memory', final.script.completedSectionIds.includes('dinner') && final.script.completedSectionIds.includes('visit')
    && final.memories.filter(id => id === 'turin-dinners').length === 1);
  await page.reload(); await page.waitForFunction(() => !!window.__NE__?.snapshot().supporting);
  check('Turin: saved arrival state restores without duplicate reward', (await state(page)).script.completedSectionIds.includes('visit') && (await state(page)).memories.length === 1);
}

async function osakaEvent(page) {
  await recordStart(page);
  const phases = [], phonePositions = [];
  const initial = await state(page);
  check('Osaka: exactly five stable seated identities are present', initial.mealPresentation?.actors.length === 5
    && ['nur', 'enrico', 'yugo', 'natsumi', 'naru'].every(id => initial.mealPresentation.actors.some(actor => actor.id === id)));
  const contacts = Object.fromEntries(initial.mealPresentation.actors.map(actor => [actor.id, actor.pelvis]));
  const phoneHolders = new Set(); let transferCaptured = false, careCaptured = false;
  const sampleMeal = async (current, snapshot) => {
    const meal = snapshot.scriptPresentation.meal, view = snapshot.mealPresentation;
    const actors = Object.fromEntries(view.actors.map(actor => [actor.id, actor]));
    assert.ok(view.actors.every(actor => near(actor.pelvis, contacts[actor.id])), 'Whole meal gestures preserve every chair contact');
    assert.equal(actors.naru.sharesCompletePoseWith, 'natsumi', 'Naru stays in his complete mother/high-chair presentation');
    assert.ok(actors.naru.uprightEquivalentHeight < actors.natsumi.uprightEquivalentHeight * .6, 'Naru retains child proportions');
    const drawnPhones = Number(view.phone.moving) + Number(actors.nur.frame === 3) + Number(actors.natsumi.frame === 1);
    assert.equal(drawnPhones, view.phone.visible ? 1 : 0, 'Held endpoint art and transfer prop never duplicate the phone');
    if (view.phone.heldBy) phoneHolders.add(view.phone.heldBy);
    phonePositions.push({ ...view.phone, elapsedMs: meal.elapsedMs, actors: view.actors.map(actor => ({ id: actor.id, frame: actor.frame })) });
    if (view.phone.moving && view.phone.progress > .35 && view.phone.progress < .65 && !transferCaptured) {
      transferCaptured = true; await screenshot(current, 'osaka-phone-transfer');
    }
    if (meal.phase === 'care' && meal.elapsedMs < meal.durationMs && actors.natsumi.frame === 2 && !careCaptured) {
      careCaptured = true; await screenshot(current, 'osaka-natsumi-naru-care');
    }
  };
  await playSection(page, 'osaka-sushi', 'sushi', { delayMs: 700, onLine: async (current, line) => {
    const snapshot = await state(current), meal = snapshot.scriptPresentation.meal;
    await sampleMeal(current, snapshot); await uniformSupportingArt(current);
    phases.push({ speaker: line.speaker, phase: meal.phase, elapsedMs: meal.elapsedMs });
    if (line.delivery === 'via translator') {
      check('Osaka: source translation activates the phone-use stage', snapshot.scriptPresentation.phone && meal.phase === 'phone-use');
      await menuPause(current, 'Osaka translation');
      for (const width of [960, 640]) {
        await current.setViewportSize({ width, height: Math.round(width * 941 / 1672) });
        await current.waitForTimeout(80); await screenshot(current, `osaka-translator-${width}`);
        const paint = await current.evaluate(() => window.__eventPaint.texts);
        check(`Osaka: exact source text and phone panel fit${width}px`, paint.every(text => text.left >= -2 && text.right <= 1674 && text.y >= -2 && text.y <= 943));
      }
      await current.setViewportSize({ width: 1672, height: 941 });
    }
  }, onWait: async (current, snapshot) => {
    await sampleMeal(current, snapshot);
    if (snapshot.scriptPresentation.meal.phase !== 'idle') phases.push({ phase: snapshot.scriptPresentation.meal.phase });
  } });
  await page.waitForTimeout(1200); await screenshot(page, 'osaka-complete');
  await recordEnd(page, 'osaka-meal-phone-care');
  observations.push({ sceneId: 'osaka-sushi', phases, phonePositions });
  check('Osaka: phone and care actions run within the five-person meal', phases.some(item => item.phase === 'phone-use') && phases.some(item => item.phase === 'care'));
  check('Osaka: one phone visibly transfers from Nur to Natsumi', phoneHolders.has('nur') && phoneHolders.has('natsumi') && transferCaptured
    && new Set(phonePositions.filter(phone => phone.moving).map(phone => phone.position.x.toFixed(2))).size > 2);
  check('Osaka: a real complete-family care pose was captured', careCaptured);
  check('Osaka: unchanged memory reward does not depend on new gestures', (await state(page)).memories.filter(id => id === 'osaka-table-memory').length === 1);
}

async function amsterdamEvent(page) {
  await recordStart(page);
  const placements = [], moves = [], paintedPlacements = [];
  const releaseChecks = new Set(), heldChecks = new Set();
  const collectPlacementEvidence = async current => {
    const samples = await current.evaluate(() => window.__placementPaintSamples.splice(0));
    for (const { placement, images, rectangles } of samples) {
      const key = `${placement.kind}/${placement.index}`;
      const bodies = images.filter(image => /placement/i.test(image.asset));
      assert.equal(bodies.length, 1, 'Exactly one complete placement body replaces the ordinary walking actor');
      assert.deepEqual(bodies[0].args.slice(0, 4), [placement.pose.source.x, placement.pose.source.y,
        placement.pose.source.w, placement.pose.source.h], 'The rendered complete body is the registered pose');
      assert.ok(!images.some(image => image.asset.replace(/\.png$/i, '') === placement.actor
        || ['city', 'active', 'water'].some(outfit => image.asset.replace(/\.png$/i, '') === placement.actor + '-' + outfit)),
      'The old actor is not drawn underneath the complete reaching pose');
      if (placement.elapsedMs < placement.durationMs * .44 && !heldChecks.has(key)
        && placement.pose.active && rectangles.some(rectangle => near(rectangle.bottom, placement.pose.hand, 3))) {
        heldChecks.add(key); paintedPlacements.push({ key, phase: 'held', placement, body: bodies[0], rectangles });
        check(`Amsterdam: ${key} stays attached to the complete body's palm`, true);
      }
      if (placement.elapsedMs > placement.durationMs * .55 && !releaseChecks.has(key)) {
        assert.ok(placement.pose.active && placement.pose.frame === 1, 'A complete extended-reach pose is active');
        const distance = Math.hypot(placement.to.x - placement.pose.hand.x, placement.to.y - placement.pose.hand.y);
        releaseChecks.add(key); paintedPlacements.push({ key, phase: 'release', placement, body: bodies[0], distance });
        check(`Amsterdam: ${key} has a short registered hand-to-surface release`, distance <= 50.01, { distance });
      }
    }
  };
  let pausedPlacement = false;
  const handlers = { delayMs: 600, onPending: async (current, action, snapshot) => {
    const presentation = snapshot.scriptPresentation;
    placements.push({ action: action.kind, keepsakes: presentation.keepsakes, photo: presentation.photo });
    if (action.kind === 'place-photo') check('Amsterdam: photograph is offered only after all keepsakes', presentation.keepsakes === 3 && !presentation.photo);
    check('Amsterdam: final memory is not awarded before the final photograph', !snapshot.memories.includes('amsterdam-home-memory'));
  }, onWait: async (current, snapshot) => {
    await collectPlacementEvidence(current);
    const placement = snapshot.scriptPresentation.placement;
    if (placement.phase !== 'idle') {
      moves.push({ actor: placement.actor, phase: placement.phase, player: snapshot.player, companion: snapshot.companion,
        elapsedMs: placement.elapsedMs, keepsakes: snapshot.scriptPresentation.keepsakes,
        from: placement.from, to: placement.to, pose: placement.pose,
        transferDistance: Math.hypot(placement.to.x - placement.from.x, placement.to.y - placement.from.y) });
      if (!pausedPlacement) {
        pausedPlacement = true;
        await menuPause(current, 'Amsterdam placement');
        await screenshot(current, 'amsterdam-placement-approach');
      }
    }
  } };
  await playSection(page, 'amsterdam-apartment', 'unpack', handlers);
  await collectPlacementEvidence(page);
  check('Amsterdam: unpacking changes independent box/keepsake state', (await state(page)).scriptPresentation.keepsakes === 2 && (await state(page)).scriptPresentation.boxesUnpacked > 0);
  await screenshot(page, 'amsterdam-unpacked-keepsakes');
  const final = await playSection(page, 'amsterdam-apartment', 'last-box', handlers);
  await collectPlacementEvidence(page);
  check('Amsterdam: the final physical placement is the Modena photograph', placements.at(-1)?.action === 'place-photo' && final.scriptPresentation.photo && final.scriptPresentation.keepsakes === 3);
  check('Amsterdam: actual actor approach and placement occur before completion', moves.some(move => move.phase === 'approach') && moves.some(move => move.phase === 'placing'));
  check('Amsterdam: every placed object has actual palm-contact and release evidence', heldChecks.size === 4 && releaseChecks.size === 4);
  check('Amsterdam: photograph completes the existing final memory once', final.memories.filter(id => id === 'amsterdam-home-memory').length === 1);
  const unwritten = sourceScenes.find(scene => scene.runtime_id === 'amsterdam-apartment').sections.find(section => section.id === 'last-box').beats.at(-1);
  check('Amsterdam: no personal ending message is invented or spoken', unwritten.type === 'direction'
    && final.script.directionLedger.some(item => item.text === unwritten.text && item.status === 'preserved-gap'));
  await screenshot(page, 'amsterdam-photo-final-completion'); await recordEnd(page, 'amsterdam-unpacking-photo-last');
  observations.push({ sceneId: 'amsterdam-apartment', placements, moves, paintedPlacements });
  await page.reload(); await page.waitForFunction(() => !!window.__NE__?.snapshot().supporting);
  const restored = await state(page);
  check('Amsterdam: placed objects and completion restore safely', restored.scriptPresentation.photo && restored.scriptPresentation.keepsakes === 3
    && restored.script.completedSectionIds.includes('last-box') && restored.memories.length === 1);
}

try {
  if (portable) {
    assert.equal(baseURL.protocol, 'file:', 'Portable acceptance opens the exact local export');
    const fileURL = new URL(baseURL); fileURL.search = ''; fileURL.hash = '';
    const bytes = await fs.readFile(fileURLToPath(fileURL));
    portableArtifact = { bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex') };
    check('Exact portable export contains the current source fingerprint', bytes.includes(Buffer.from(sourceHash)));
  }
  check('Existing roster remains17 settings', sourceScenes.length === 17);
  if (!baseline) {
    const birthday = sourceScenes.find(scene => scene.runtime_id === 'vonder-common');
    check('The master birthday setting isJanuary2025', birthday.sections[0].title.includes('January 2025'));
    if (targets.includes('castle-top-rope')) {
      const interruption = await newScene('castle-top-rope');
      await beginSection(interruption, 'castle-top-rope', 'yingruo');
      await journeyTo(interruption, 'turin-apartment');
      await journeyTo(interruption, 'castle-top-rope');
      const restored = await state(interruption);
      check('Journey travel safely interrupts an unfinished event without rewards', restored.script.currentSectionId === null
        && !restored.script.completedSectionIds.includes('yingruo') && !restored.memories.includes('castle-evenings'));
      await interruption.close();
    }
  }
  for (const sceneId of targets) {
    const page = await newScene(sceneId);
    const initial = await state(page);
    check(`${sceneId}: actual game loads with one canvas`, initial.scene === sceneId && await page.locator('canvas').count() === 1);
    observations.push({ sceneId, initial });
    await screenshot(page, `${sceneId}-initial`);
    if (!baseline) assert.equal(initial.script.sourceHash, sourceHash, 'The running game must match the current master');
    if (!baseline) {
      if (sceneId === 'castle-top-rope') await castleEvent(page);
      if (sceneId === 'turin-apartment') await turinEvent(page);
      if (sceneId === 'osaka-sushi') await osakaEvent(page);
      if (sceneId === 'amsterdam-apartment') await amsterdamEvent(page);
    }
    await page.close();
  }
  check('No browser exceptions or missing local resources', errors.length === 0 && missing.length === 0);
} catch (error) {
  if (activePage && !activePage.isClosed()) {
    failureState = await state(activePage).catch(() => undefined);
    await screenshot(activePage, 'FAILURE').catch(() => {});
  }
  checks.push({ name: 'Complete focused event route', pass: false, error: String(error) });
  process.exitCode = 1; console.error(error);
} finally {
  await fs.writeFile(`${output}/report.json`, JSON.stringify({ phase, method: 'Actual game via installed Edge; isolated fixture saves, real pointer/keyboard and read-only diagnostics.', url: baseURL.href,
    sourceHash: baseline ? 'Preceding compiled build, see observed snapshots' : sourceHash, portableArtifact, scenes: targets,
    total: checks.length, passed: checks.filter(check => check.pass).length, checks, errors, missing, captures, recordings, observations, failureState }, null, 2));
  await browser.close();
}
