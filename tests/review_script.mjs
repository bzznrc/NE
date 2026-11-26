/** Exact master-script browser acceptance. The game is driven through its real
 * input and read-only diagnostics; fixture saves never rewrite authored text. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { launchBrowser } from '../scripts/browser-tool.mjs';
import { MASTER_SCRIPT_PATH, readMasterScriptSource } from '../scripts/script-source.mjs';

const portable = process.env.NE_HOST_KIND === 'portable';
const focused = process.env.NE_SCRIPT_FOCUSED === '1';
const output = process.env.NE_SCRIPT_OUTPUT ?? `tests/results/script-integration/${portable ? 'portable' : 'developer'}${focused ? '-staging' : ''}`;
const baseURL = new URL(process.env.NE_URL ?? 'http://127.0.0.1:5173/');
baseURL.searchParams.set('review', '1');
const checks = [], errors = [], missing = [], captures = [], scenesSeen = [];
const transcripts = [], directionResults = [], sectionResults = [], gaps = [];
const recordings = [];
let portableArtifact;
let activePage;
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const { document: master, sourceHash } = readMasterScriptSource();
const expectedScenes = master.acts.flatMap(act => act.scenes);
const memoryIds = [...new Set(expectedScenes.flatMap(scene => scene.sections.flatMap(section => section.memory_ids ?? [])))];
await fs.mkdir(output, { recursive: true });

function check(name, condition, detail) {
  checks.push({ name, pass: !!condition, ...(detail === undefined ? {} : { detail }) });
  console.log(`${condition ? 'PASS' : 'FAIL'} ${name}`);
  assert.ok(condition, name);
}

const browser = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1672, height: 941 }, deviceScaleFactor: 1 });
await context.addInitScript(() => {
  window.__scriptPaint = [];
  const prototype = CanvasRenderingContext2D.prototype;
  const clear = prototype.clearRect, fill = prototype.fillText;
  prototype.clearRect = function(...args) {
    if (this.canvas.width === 1672 && args[0] === 0 && args[1] === 0) window.__scriptPaint = [];
    return clear.apply(this, args);
  };
  prototype.fillText = function(text, x, y, ...args) {
    if (this.canvas.width === 1672) {
      const measure = this.measureText(text), matrix = this.getTransform();
      const offset = this.textAlign === 'center' ? measure.width / 2 : this.textAlign === 'right' ? measure.width : 0;
      window.__scriptPaint.push({ text: String(text), left: x - offset + matrix.e,
        right: x - offset + measure.width + matrix.e, y: y + matrix.f });
    }
    return fill.call(this, text, x, y, ...args);
  };
});

async function state(page) { return page.evaluate(() => window.__NE__.snapshot()); }
async function clickLogical(page, rectangle) {
  const canvas = await page.locator('canvas').boundingBox();
  assert.ok(canvas, 'A live game canvas is required');
  await page.mouse.click(canvas.x + (rectangle.x + rectangle.w / 2) * canvas.width / 1672,
    canvas.y + (rectangle.y + rectangle.h / 2) * canvas.height / 941);
}
async function screenshot(page, name) {
  const file = `${output}/${name}.png`;
  await page.screenshot({ path: file });
  captures.push(file);
}
async function beginRecording(page) {
  await page.evaluate(() => {
    const stream = document.querySelector('canvas').captureStream(20), chunks = [];
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
    window.__scriptRecording = { recorder, result: new Promise(resolve => {
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => {
        stream.getTracks().forEach(track => track.stop());
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1]);
        reader.readAsDataURL(new Blob(chunks, { type: 'video/webm' }));
      };
    }) };
    recorder.start();
  });
}
async function finishRecording(page, name) {
  const before = await state(page);
  if (before.mode !== 'journey') await page.keyboard.press('j');
  const base64 = await page.evaluate(() => {
    window.__scriptRecording.recorder.stop();
    return window.__scriptRecording.result;
  });
  const bytes = Buffer.from(base64, 'base64'), file = `${output}/${name}.webm`;
  await fs.writeFile(file, bytes);
  assert.ok(bytes.length > 10000, 'A real runtime motion clip was recorded');
  const review = await context.newPage();
  const strip = await review.evaluate(async source => {
    const video = document.createElement('video'); video.muted = true;
    video.src = `data:video/webm;base64,${source}`;
    await new Promise((resolve, reject) => { video.onloadedmetadata = resolve; video.onerror = reject; });
    if (!Number.isFinite(video.duration)) {
      video.currentTime = 1e10;
      await new Promise(resolve => { video.onseeked = resolve; });
    }
    const canvas = document.createElement('canvas'); canvas.width = 1338; canvas.height = 800;
    const c = canvas.getContext('2d'); c.fillStyle = '#252023'; c.fillRect(0, 0, 1338, 800);
    for (const [index, fraction] of [.12, .35, .62, .88].entries()) {
      const seconds = Math.min(video.duration - .05, Math.max(.02, video.duration * fraction));
      video.currentTime = seconds;
      await new Promise(resolve => { video.onseeked = resolve; });
      const x = index % 2 * 669, y = Math.floor(index / 2) * 400;
      c.drawImage(video, x, y, 669, 376); c.font = '17px Segoe UI'; c.fillStyle = '#f8f1e7';
      c.fillText(`${seconds.toFixed(2)}s / actual master-script runtime`, x + 10, y + 394);
    }
    return canvas.toDataURL('image/png').split(',')[1];
  }, base64);
  await fs.writeFile(`${output}/${name}-filmstrip.png`, Buffer.from(strip, 'base64'));
  await review.close(); await page.bringToFront();
  if (before.mode !== 'journey') await page.keyboard.press('Escape');
  recordings.push({ file, bytes: bytes.length, filmstrip: `${output}/${name}-filmstrip.png` });
}
async function newScenePage(sceneId, fixture = {}, review = true) {
  const page = await context.newPage();
  activePage = page;
  page.on('pageerror', error => errors.push({ scene: sceneId, error: String(error) }));
  page.on('console', message => { if (message.type() === 'error') errors.push({ scene: sceneId, error: message.text(), location: message.location() }); });
  page.on('response', response => { if (response.status() >= 400) missing.push(`${response.status()} ${response.url()}`); });
  await page.addInitScript(({ sceneId, fixture }) => {
    if (sessionStorage.getItem('ne-script-fixture')) return;
    localStorage.setItem('ne.v06', JSON.stringify({
      version: 6, sceneId, visited: [sceneId], memories: [], scenes: {}, ...fixture,
    }));
    sessionStorage.setItem('ne-script-fixture', 'initialized');
  }, { sceneId, fixture });
  const url = new URL(baseURL);
  if (!review) url.searchParams.delete('review');
  await page.goto(url.href);
  await page.waitForFunction(sceneId => window.__NE__?.snapshot().scene === sceneId
    && !window.__NE__.snapshot().transitioning, sceneId);
  return page;
}

async function verifyRenamedSaveStorage() {
  // These are deliberately old-brand keys: exercise real browser adoption,
  // then prove later saves/reloads leave the original data byte-for-byte intact.
  const legacyKey = 'no-expiration-date.v06';
  const legacyV4Key = 'no-expiration-date.v04';
  const canonicalKey = 'ne.v06';
  const legacySave = {
    version: 6, sceneId: 'amsterdam-apartment',
    visited: expectedScenes.map(scene => scene.runtime_id), memories: memoryIds,
    scenes: { 'amsterdam-apartment': { completedConversation: true,
      observations: ['books'], scriptSections: ['unpack'] } },
    activityBests: { climb: 412, canoe: 875 },
  };
  const legacyRaw = JSON.stringify(legacySave, null, 2);
  const legacyV4Raw = JSON.stringify({ version: 4, sceneId: 'modena-2019',
    completedConversation: true, memories: ['modena-evenings'], observations: ['board'] });

  async function openStorageCase(canonical) {
    const isolated = await browser.newContext({ viewport: { width: 960, height: 700 } });
    const page = await isolated.newPage();
    activePage = page;
    page.on('pageerror', error => errors.push({ scene: 'save-key-adoption', error: String(error) }));
    page.on('response', response => { if (response.status() >= 400) missing.push(`${response.status()} ${response.url()}`); });
    await page.addInitScript(({ legacyKey, legacyV4Key, canonicalKey, legacyRaw, legacyV4Raw, canonical }) => {
      if (sessionStorage.getItem('ne-identity-fixture')) return;
      localStorage.setItem(legacyKey, legacyRaw);
      localStorage.setItem(legacyV4Key, legacyV4Raw);
      if (canonical) localStorage.setItem(canonicalKey, JSON.stringify(canonical));
      sessionStorage.setItem('ne-identity-fixture', 'initialized');
    }, { legacyKey, legacyV4Key, canonicalKey, legacyRaw, legacyV4Raw, canonical });
    await page.goto(baseURL.href);
    await page.waitForFunction(() => !!window.__NE__?.snapshot().script);
    return { isolated, page };
  }
  async function storedValues(page) {
    return page.evaluate(({ legacyKey, legacyV4Key, canonicalKey }) => ({
      legacy: localStorage.getItem(legacyKey), legacyV4: localStorage.getItem(legacyV4Key),
      canonical: JSON.parse(localStorage.getItem(canonicalKey)),
    }), { legacyKey, legacyV4Key, canonicalKey });
  }

  const adopted = await openStorageCase();
  const initial = await state(adopted.page), stored = await storedValues(adopted.page);
  check('Old-brand schema6 save adopts NE storage without losing memories, visits or Bests',
    initial.scene === legacySave.sceneId && initial.memories.length === 18 && initial.visited.length === 17
    && stored.canonical?.version === 6 && stored.canonical.sceneId === legacySave.sceneId
    && stored.canonical.scenes['amsterdam-apartment'].scriptSections.includes('unpack')
    && stored.canonical.activityBests.climb === 412 && stored.canonical.activityBests.canoe === 875);
  await adopted.page.keyboard.press('j');
  await adopted.page.keyboard.press('Escape');
  await adopted.page.reload();
  await adopted.page.waitForFunction(() => !!window.__NE__?.snapshot().script);
  const reloaded = await storedValues(adopted.page);
  check('NE autosave/reload leaves both old-brand source values untouched',
    reloaded.legacy === legacyRaw && reloaded.legacyV4 === legacyV4Raw
    && (await state(adopted.page)).memories.length === 18);
  await adopted.isolated.close();

  const fresh = { version: 6, sceneId: 'turin-square', visited: ['turin-square'], memories: [],
    scenes: {}, activityBests: { surf: 290 } };
  const preferred = await openStorageCase(fresh);
  const preferredState = await state(preferred.page), preferredStorage = await storedValues(preferred.page);
  check('A valid NE save takes precedence over both old-brand saves without importing rewards',
    preferredState.scene === fresh.sceneId && preferredState.memories.length === 0
    && preferredStorage.canonical.activityBests.surf === 290
    && preferredStorage.canonical.activityBests.climb === undefined
    && preferredStorage.legacy === legacyRaw && preferredStorage.legacyV4 === legacyV4Raw);
  await preferred.isolated.close();
}

const sameLine = (snapshot, sectionId, beatIndex) => snapshot.script?.currentSectionId === sectionId
  && snapshot.script.currentBeatIndex === beatIndex && !!snapshot.script.currentLine;
const normalized = text => text.replace(/\s+/gu, ' ').trim();

async function runSection(page, scene, section, { collect = true, capture = false, assertBounds = false,
  onRevealed, revealDelayMs = 0 } = {}) {
  const before = await state(page), metadata = before.script?.sections.find(item => item.id === section.id);
  assert.ok(metadata?.enabled, `${scene.runtime_id}/${section.id}: authored section is available`);
  assert.equal(metadata.title, section.title);
  assert.equal(metadata.optional, section.optional);
  const entry = before.script.interactions.find(item => item.sectionId === section.id && item.enabled);
  assert.ok(entry && section.interactions.includes(entry.id), `${scene.runtime_id}/${section.id}: real mapped entry exists`);
  const expected = section.beats.flatMap((beat, index) => beat.type === 'dialogue' ? [{ ...beat, index }] : []);
  const spoken = [], observed = new Set();
  // The visible white ring is the user's intended target. A broad hit rectangle
  // can overlap a nearby travel rectangle, whose own marker is closer to its
  // centre; clicking that arbitrary centre would test a different control.
  const marker = entry.marker && { ...entry.marker };
  if (marker && ['osaka-sushi', 'toya-lake'].includes(scene.runtime_id)) marker.y -= 28;
  await clickLogical(page, marker ? { ...marker, w: 0, h: 0 } : entry.hit);
  await page.waitForFunction(({ sectionId, sceneId }) => {
    const snapshot = window.__NE__?.snapshot();
    return snapshot && (snapshot.script?.currentSectionId === sectionId || snapshot.scene !== sceneId);
  }, { sectionId: section.id, sceneId: scene.runtime_id }, { timeout: 18000 });
  assert.equal((await state(page)).scene, scene.runtime_id, `${section.id}: pointer selects the authored script entry`);
  const deadline = Date.now() + 50000;
  let captured = false;
  while (Date.now() < deadline) {
    const snapshot = await state(page), script = snapshot.script;
    if (script.currentSectionId !== section.id && script.completedSectionIds.includes(section.id)) break;
    if (script.currentSectionId === section.id && script.currentLine) {
      const index = script.currentBeatIndex, key = `${section.id}/${index}`;
      if (!observed.has(key)) {
        const next = expected[spoken.length];
        assert.ok(next, `${scene.runtime_id}/${section.id}: no invented extra speech`);
        assert.equal(index, next.index, `${scene.runtime_id}/${section.id}: ordered timeline beat`);
        assert.deepEqual({ speaker: script.currentLine.speaker, text: script.currentLine.text,
          ...(script.currentLine.delivery === undefined ? {} : { delivery: script.currentLine.delivery }) }, {
          speaker: next.speaker, text: next.text,
          ...(next.delivery === undefined ? {} : { delivery: next.delivery }),
        }, `${scene.runtime_id}/${section.id}: exact text, speaker and delivery`);
        assert.ok(section.beats[index].type === 'dialogue', 'A direction never becomes a spoken line');
        spoken.push({ sceneId: scene.runtime_id, sectionId: section.id, beatIndex: index, ...script.currentLine });
        observed.add(key);
      }
      await page.keyboard.press('e');
      const afterReveal = await state(page);
      if (sameLine(afterReveal, section.id, index)) {
        await page.waitForTimeout(40);
        const paint = await page.evaluate(() => window.__scriptPaint);
        const body = normalized(script.currentLine.text);
        assert.ok(normalized(paint.map(item => item.text).join(' ')).includes(body),
          `${scene.runtime_id}/${section.id}: actual canvas paints the complete source wording`);
        if (assertBounds) assert.ok(paint.every(item => item.left >= -2 && item.right <= 1674 && item.y >= -2 && item.y <= 943),
          `${scene.runtime_id}/${section.id}: text remains inside the smaller game viewport`);
        const captureThisLine = typeof capture === 'string' && capture.includes('english-translator')
          ? script.currentLine.delivery === 'via translator' : body.length > 8;
        if (capture && !captured && captureThisLine) {
          const suffix = typeof capture === 'string' ? `-${capture}` : '';
          await screenshot(page, `${String(scene.number).padStart(2, '0')}-${scene.runtime_id}${suffix}`);
          captured = true;
        }
        if (onRevealed) await onRevealed(page, script.currentLine, index);
        if (revealDelayMs) await page.waitForTimeout(revealDelayMs);
        await page.keyboard.press('e');
      }
    } else if (script.pendingAction) {
      // Real input enacts an authored place/unpack continuation; no script
      // cursor or actor state is mutated by the review runner.
      await page.keyboard.press('e');
    } else if (snapshot.mode === 'journey') {
      await page.keyboard.press('Escape');
    } else {
      await page.waitForTimeout(40);
    }
  }
  const finished = await state(page), script = finished.script;
  assert.ok(script.completedSectionIds.includes(section.id), `${scene.runtime_id}/${section.id}: section completes`);
  assert.equal(spoken.length, expected.length, `${scene.runtime_id}/${section.id}: every source utterance played`);
  const directions = script.directionLedger.filter(item => item.sectionId === section.id);
  const expectedDirections = section.beats.flatMap((beat, index) => beat.type === 'direction' ? [{ text: beat.text, index }] : []);
  assert.deepEqual(directions.map(item => ({ text: item.text, index: item.beatIndex })), expectedDirections,
    `${scene.runtime_id}/${section.id}: all ordered source directions accounted for`);
  assert.ok(directions.every(item => ['enacted', 'preserved-gap'].includes(item.status)),
    'A staging limitation is explicit rather than silently rewritten');
  gaps.push(...directions.filter(item => item.status === 'preserved-gap').map(item => ({ sceneId: scene.runtime_id, ...item })));
  if (capture && directions.some(item => item.action === 'sit-beers')) {
    await page.waitForTimeout(40);
    await screenshot(page, `${String(scene.number).padStart(2, '0')}-${scene.runtime_id}-seated-stage`);
  }
  if (collect) { transcripts.push(...spoken); directionResults.push(...directions.map(item => ({ sceneId: scene.runtime_id, ...item }))); }
  sectionResults.push({ sceneId: scene.runtime_id, sectionId: section.id, optional: section.optional,
    scope: collect ? 'all17' : 'focused-extra', speech: spoken.length, directions: directions.length, pass: true });
  if (finished.mode === 'journey') await page.keyboard.press('Escape');
}

try {
  if (portable) {
    assert.equal(baseURL.protocol, 'file:', 'Portable review must open the exact local export');
    const fileURL = new URL(baseURL); fileURL.search = ''; fileURL.hash = '';
    const html = await fs.readFile(fileURLToPath(fileURL), 'utf8');
    check('Exact portable export contains the current master fingerprint', html.includes(sourceHash));
    portableArtifact = { bytes: Buffer.byteLength(html), sha256: hash(html) };
  }
  if (focused) {
    const osaka = expectedScenes.find(scene => scene.runtime_id === 'osaka-sushi');
    for (const width of [960, 640]) {
      const meal = await newScenePage(osaka.runtime_id);
      await meal.setViewportSize({ width, height: Math.round(width * 941 / 1672) });
      let capturedPhone = false;
      await runSection(meal, osaka, osaka.sections[0], { assertBounds: true,
        onRevealed: async (page, line) => {
          if (line.delivery !== 'via translator') return;
          assert.equal(line.speaker, 'Natsumi');
          await screenshot(page, `12-osaka-sushi-${width}-via-translator-phone`);
          capturedPhone = true;
        },
      });
      check(`${width}px: actual Natsumi via-translator line and phone panel captured`, capturedPhone);
      await meal.close();
    }
    const toya = expectedScenes.find(scene => scene.runtime_id === 'toya-lake');
    const canoe = await newScenePage(toya.runtime_id);
    await beginRecording(canoe);
    const positions = [];
    await runSection(canoe, toya, toya.sections[0], { revealDelayMs: 1100,
      onRevealed: async (page, line, index) => {
        positions.push({ beatIndex: index, snapshot: await state(page) });
        if (line.text === 'VESPA!') await screenshot(page, '13-toya-lake-source-wasp');
      },
    });
    positions.push({ phase: 'after-acceleration', snapshot: await state(canoe) });
    await screenshot(canoe, '13-toya-lake-after-source-acceleration');
    await finishRecording(canoe, '13-toya-lake-source-paddling-wasp-accelerate');
    await fs.writeFile(`${output}/toya-source-motion.json`, JSON.stringify(positions, null, 2));
    check('Source canoe, wasp and acceleration directions enacted in recorded order',
      directionResults.filter(item => item.sceneId === toya.runtime_id).map(item => item.action).join(',') === 'canoe,wasp,accelerate'
      && directionResults.filter(item => item.sceneId === toya.runtime_id).every(item => item.status === 'enacted'));
    await canoe.close();
  } else {
  check('One master describes the existing 17 runtime settings', expectedScenes.length === 17
    && new Set(expectedScenes.map(scene => scene.runtime_id)).size === 17);
  check('Stable memory roster remains bound by the master', memoryIds.length === 18);
  for (const [sceneIndex, scene] of expectedScenes.entries()) {
    const page = await newScenePage(scene.runtime_id);
    const recordScene = ['modena-2019', 'amsterdam-apartment'].includes(scene.runtime_id);
    if (recordScene) await beginRecording(page);
    const initial = await state(page);
    check(`${scene.runtime_id}: current master is loaded by the real host`,
      initial.script?.sourceHash === sourceHash && initial.script.sceneId === scene.runtime_id
      && initial.script.sourceSceneId === scene.id);
    if (sceneIndex === 0) {
      check('One game canvas and expected host', await page.locator('canvas').count() === 1
        && (await page.evaluate(() => window.__NE__.version)).includes(portable ? '0.9.0' : 'phaser'));
      check('NE is the exact page title and only canonical runtime globals are exposed',
        await page.title() === 'NE' && await page.evaluate(() => typeof window.__NE__.snapshot === 'function'
          && !('__NED__' in window) && !('__NED_SCALE_REVIEW__' in window) && !('NED_ASSETS' in window)
          && (!location.protocol.startsWith('file') || !!window.NE_ASSETS)));
      const downloadPending = page.waitForEvent('download');
      await page.keyboard.press('p');
      const download = await downloadPending;
      check('The live screenshot control downloads the exact NE filename', download.suggestedFilename() === 'NE.png');
      await download.saveAs(`${output}/NE.png`);
    }
    assert.deepEqual(initial.script.sections.map(section => ({ id: section.id, title: section.title, optional: section.optional })),
      scene.sections.map(section => ({ id: section.id, title: section.title, optional: section.optional })),
      `${scene.runtime_id}: exact source sections and authored order`);
    const required = scene.sections.filter(section => !section.optional);
    check(`${scene.runtime_id}: later required sections wait for their authored predecessor`,
      required.slice(1).every(section => !initial.script.sections.find(item => item.id === section.id).enabled));
    for (const [index, section] of scene.sections.entries()) {
      if (section.optional) {
        const before = await state(page);
        assert.notEqual(before.script.currentSectionId, section.id);
        assert.ok(!before.script.completedSectionIds.includes(section.id));
      }
      await runSection(page, scene, section, { capture: index === 0 });
      check(`${scene.runtime_id}/${section.id}: exact ordered speech and nonspoken directions`, true);
    }
    const final = await state(page);
    check(`${scene.runtime_id}: all source sections complete without invented memory IDs`,
      scene.sections.every(section => final.script.completedSectionIds.includes(section.id))
      && final.memories.every(id => memoryIds.includes(id))
      && scene.sections.flatMap(section => section.memory_ids).every(id => final.memories.includes(id)));
    if (scene.runtime_id === 'tenerife-coast') {
      const beforeMemories = [...final.memories].sort();
      await clickLogical(page, { x: 832, y: 888, w: 130, h: 38 });
      await page.waitForFunction(() => window.__NE__?.snapshot().timing?.phase === 'complete');
      await clickLogical(page, { x: 548, y: 888, w: 130, h: 38 });
      const remembered = await state(page);
      check('Tenerife Remember opens the existing source-earned memory without replay rewards',
        remembered.mode === 'journey' && remembered.journey.selectedSceneId === 'tenerife-coast'
        && JSON.stringify([...remembered.memories].sort()) === JSON.stringify(beforeMemories));
      await screenshot(page, '15-tenerife-existing-memory');
      await page.keyboard.press('Escape');
    }
    scenesSeen.push({ runtimeId: scene.runtime_id, sourceId: scene.id, sections: scene.sections.length,
      memories: [...final.memories] });
    if (scene.runtime_id === 'amsterdam-apartment') {
      await page.waitForTimeout(40);
      await screenshot(page, '17-amsterdam-apartment-placed-keepsakes');
    }
    if (recordScene) await finishRecording(page, `${String(scene.number).padStart(2, '0')}-${scene.runtime_id}-script`);
    if (['modena-2019', 'windsor-town', 'osaka-sushi', 'amsterdam-apartment'].includes(scene.runtime_id)) {
      await page.reload();
      await page.waitForFunction(() => !!window.__NE__?.snapshot().script);
      const restored = await state(page);
      check(`${scene.runtime_id}: reload preserves section, visit and memory progress`,
        restored.scene === scene.runtime_id && restored.visited.includes(scene.runtime_id)
        && scene.sections.every(section => restored.script.completedSectionIds.includes(section.id))
        && JSON.stringify([...restored.memories].sort()) === JSON.stringify([...final.memories].sort()));
    }
    await page.close();
  }

  check('Every master utterance and direction played in the all17 pass',
    transcripts.length === expectedScenes.flatMap(scene => scene.sections.flatMap(section => section.beats.filter(beat => beat.type === 'dialogue'))).length
    && directionResults.length === expectedScenes.flatMap(scene => scene.sections.flatMap(section => section.beats.filter(beat => beat.type === 'direction'))).length,
    { speech: transcripts.length, directions: directionResults.length });

  for (const width of [960, 640]) {
    const small = await newScenePage('windsor-town');
    await small.setViewportSize({ width, height: Math.round(width * 941 / 1672) });
    const windsor = expectedScenes.find(scene => scene.runtime_id === 'windsor-town');
    for (const section of windsor.sections.filter(section => !section.optional)) {
      await runSection(small, windsor, section, { collect: false, capture: `${width}-${section.id}`, assertBounds: true });
    }
    check(`${width}px: Italian, thought and phone text remain complete and unclipped`, true);
    await small.close();
    const meal = await newScenePage('osaka-sushi');
    await meal.setViewportSize({ width, height: Math.round(width * 941 / 1672) });
    const osaka = expectedScenes.find(scene => scene.runtime_id === 'osaka-sushi');
    await runSection(meal, osaka, osaka.sections[0], { collect: false, capture: `${width}-english-translator`, assertBounds: true });
    check(`${width}px: English cast and translator delivery remain complete and unclipped`, true);
    await meal.close();
  }

  // Optional scenes are also skipped in ordinary play, proving they do not
  // become a hidden gate to the existing next setting.
  const modena = expectedScenes.find(scene => scene.runtime_id === 'modena-2019');
  const ordinary = await newScenePage(modena.runtime_id, {}, false);
  for (const section of modena.sections.filter(section => !section.optional)) {
    await runSection(ordinary, modena, section, { collect: false });
  }
  const skipped = await state(ordinary);
  check('Ordinary completion does not force optional Modena conversation', !skipped.reviewMode
    && modena.sections.filter(section => section.optional).every(section => !skipped.script.completedSectionIds.includes(section.id)));
  if (skipped.mode === 'ending') await ordinary.keyboard.press('e');
  else {
    if (skipped.mode !== 'journey') await ordinary.keyboard.press('j');
    await ordinary.keyboard.press('Home');
    await ordinary.keyboard.press('ArrowDown');
    await ordinary.keyboard.press('Enter');
  }
  await ordinary.waitForFunction(() => window.__NE__?.snapshot().scene === 'windsor-town'
    && !window.__NE__.snapshot().transitioning);
  check('Normal navigation reaches Windsor after required script only', (await state(ordinary)).scene === 'windsor-town');
  await ordinary.close();

  const legacy = await newScenePage('amsterdam-apartment', {
    visited: expectedScenes.map(scene => scene.runtime_id), memories: memoryIds,
    scenes: Object.fromEntries(expectedScenes.map(scene => [scene.runtime_id, { completedConversation: true, observations: [] }])),
  });
  check('Old schema6 memories and all visits survive new-script loading',
    (await state(legacy)).memories.length === 18 && (await state(legacy)).visited.length === 17);
  await legacy.reload(); await legacy.waitForFunction(() => !!window.__NE__?.snapshot().script);
  check('Legacy save reload preserves all18 memory identifiers',
    JSON.stringify([...(await state(legacy)).memories].sort()) === JSON.stringify([...memoryIds].sort()));
  await legacy.close();

  await verifyRenamedSaveStorage();

  if (!portable) {
    const hot = await newScenePage('amsterdam-canal');
    await hot.evaluate(() => { window.__scriptSessionBefore = window.__NE__; });
    const stat = await fs.stat(MASTER_SCRIPT_PATH);
    await fs.utimes(MASTER_SCRIPT_PATH, stat.atime, new Date());
    await hot.waitForFunction(() => window.__NE__ && window.__NE__ !== window.__scriptSessionBefore,
      null, { timeout: 12000 });
    check('Touching the master refreshes the real developer host with one canvas',
      (await state(hot)).script.sourceHash === sourceHash && await hot.locator('canvas').count() === 1);
    await hot.keyboard.press('j');
    check('Master refresh leaves one Journey input listener', (await state(hot)).mode === 'journey');
    await hot.close();
  }
  }
  check('No browser exceptions or missing resources', errors.length === 0 && missing.length === 0);
  const report = { method: focused ? 'Focused actual translator delivery/phone and source canoe-wasp-acceleration staging evidence.'
    : 'All17 master scenes through real keyboard/pointer input; exact source speech/directions, optional skip, NE branding/globals/download, real old-key adoption/new-key precedence, reload and current-source fingerprint.',
    url: baseURL.href, sourceHash, portableArtifact, total: checks.length, passed: checks.filter(check => check.pass).length,
    checks, errors, missing, captures, recordings, scenesSeen, sectionResults,
    spokenBeatCount: transcripts.length, directionBeatCount: directionResults.length,
    transcripts, directionResults, stagingGaps: [...new Map(gaps.map(item => [`${item.sceneId}/${item.sectionId}/${item.beatIndex}`, item])).values()] };
  await fs.writeFile(`${output}/report.json`, JSON.stringify(report, null, 2));
  console.log(`Master-script browser acceptance: ${report.passed}/${report.total}`);
} catch (error) {
  let currentState;
  if (activePage && !activePage.isClosed()) {
    currentState = await activePage.evaluate(() => window.__NE__?.snapshot()).catch(() => undefined);
    await activePage.screenshot({ path: `${output}/FAILURE.png` }).catch(() => {});
  }
  const report = { method: 'Real browser master-script acceptance', url: baseURL.href, sourceHash,
    total: checks.length, passed: checks.filter(check => check.pass).length,
    checks, errors, missing, captures, recordings, scenesSeen, sectionResults, transcripts, directionResults, stagingGaps: gaps, currentState, fatal: String(error) };
  await fs.writeFile(`${output}/report.json`, JSON.stringify(report, null, 2));
  throw error;
} finally {
  await browser.close();
}
