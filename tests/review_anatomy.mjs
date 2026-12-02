/** Real walking/seating review. Atlas crops are explicitly inspection evidence,
 * while the motion clips contain the actual Vite/portable game canvas. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { launchBrowser } from '../scripts/browser-tool.mjs';
import { finishScript } from './story-driver.mjs';
import { bundle } from '../scripts/build-portable.mjs';

const portable = process.env.NE_HOST_KIND === 'portable';
const phase = process.env.NE_ANATOMY_PHASE ?? (portable ? 'portable' : 'developer');
const output = process.env.NE_ANATOMY_OUTPUT ?? `tests/results/anatomy-review/${phase}`;
const url = new URL(process.env.NE_URL ?? 'http://127.0.0.1:5173/');
url.searchParams.set('review', '1');
await fs.mkdir(output, { recursive: true });
const {assets}=vm.runInNewContext(bundle('src/content/scenes.ts'));
const {journeyStops}=vm.runInNewContext(bundle('src/content/journey.ts'));
const assetNames = ['nur','enrico'].flatMap(who => [who, `${who}-city`, `${who}-active`]);
async function assetFingerprints() {
  return Object.fromEntries(await Promise.all(assetNames.map(async name => [name,
    createHash('sha256').update(await fs.readFile(`public/${assets[name]}`)).digest('hex')])));
}
const assetSha256 = await assetFingerprints();
let portableAssetSha256;
if (portable) {
  const document = await fs.readFile(fileURLToPath(url), 'utf8');
  const start = document.indexOf('window.NE_ASSETS=') + 'window.NE_ASSETS='.length;
  // Image data URLs contain their own semicolon before base64. The builder's flat
  // string map ends at the closing brace followed by the script separator.
  const embeddedAssets = JSON.parse(document.slice(start, document.indexOf('};', start) + 1));
  portableAssetSha256 = Object.fromEntries(assetNames.map(name => [name,
    createHash('sha256').update(Buffer.from(embeddedAssets[name].split(',')[1], 'base64')).digest('hex')]));
  assert.deepEqual(portableAssetSha256, assetSha256, 'Exact portable embeds the final public sprites');
}
const browser = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1672, height: 941 }, deviceScaleFactor: 1 });
await context.routeWebSocket('**',socket=>{socket.onMessage(()=>{});});
const page = await context.newPage();
const errors = [], missing = [], checks = [], captures = [];
page.on('pageerror', error => errors.push(String(error)));
page.on('response', response => { if (response.status() >= 400) missing.push(`${response.status()} ${response.url()}`); });
await page.addInitScript(paths => {
  localStorage.setItem('ne.v06', JSON.stringify({ version: 6, sceneId: 'castle-garden', visited: ['castle-garden'], memories: [], scenes: {} }));
  window.__spriteHistory = [];
  window.__spriteAssets = {};
  const clear=CanvasRenderingContext2D.prototype.clearRect;
  CanvasRenderingContext2D.prototype.clearRect=function(...args){
    if(this.canvas.width===1672&&this.canvas.height===941)window.__anatomySurface=this.canvas;
    return clear.apply(this,args);
  };
  const draw = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function(image, ...args) {
    if (this.canvas.width === 1672 && args.length === 8 && typeof image.src === 'string') {
      const name = Object.keys(paths).find(key => image.src.endsWith('/'+paths[key]) || image.src === window.NE_ASSETS?.[key]);
      if (name) {
        window.__spriteAssets[name] = image;
        if (window.__spriteHistory.length < 12000) {
          const { a, b, c, d, e, f } = this.getTransform();
          window.__spriteHistory.push({ name, args, a, b, c, d, e, f, at: performance.now() });
        }
      }
    }
    return draw.call(this, image, ...args);
  };
},Object.fromEntries(assetNames.map(name=>[name,assets[name]])));
const state = () => page.evaluate(() => window.__NE__.snapshot());
function check(name, value) { checks.push({ name, pass: !!value }); assert.ok(value, name); }
async function capture(name) {
  const file = `${output}/${name}.png`;
  await page.screenshot({ path: file }); captures.push({ file, state: await state() });
}
async function startRecording() {
  await page.evaluate(() => {
    const chunks = [], recorder = new MediaRecorder(window.__anatomySurface.captureStream(30), { mimeType: 'video/webm' });
    window.__anatomyRecording = { recorder, done: new Promise(resolve => {
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => {
        const reader = new FileReader(); reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.readAsDataURL(new Blob(chunks, { type: 'video/webm' }));
      };
    }) };
    recorder.start();
  });
}
async function stopRecording(name) {
  const encoded = await page.evaluate(() => { window.__anatomyRecording.recorder.stop(); return window.__anatomyRecording.done; });
  const bytes = Buffer.from(encoded, 'base64');
  await fs.writeFile(`${output}/${name}.webm`, bytes);
  const review = await context.newPage();
  const encodedStrip = await review.evaluate(async base64 => {
    const video = document.createElement('video'); video.muted = true;
    video.src = `data:video/webm;base64,${base64}`;
    await new Promise((resolve, reject) => { video.onloadedmetadata = resolve; video.onerror = reject; });
    if (!Number.isFinite(video.duration)) { video.currentTime = 1e10; await new Promise(resolve => video.onseeked = resolve); }
    const canvas = document.createElement('canvas'); canvas.width = 1338; canvas.height = 800;
    const c = canvas.getContext('2d'); c.fillStyle = '#252023'; c.fillRect(0, 0, canvas.width, canvas.height);
    for (const [index, fraction] of [.12, .36, .62, .88].entries()) {
      const time = Math.min(video.duration - .05, Math.max(.02, video.duration * fraction));
      video.currentTime = time; await new Promise(resolve => video.onseeked = resolve);
      const x = index % 2 * 669, y = Math.floor(index / 2) * 400;
      c.drawImage(video, x, y, 669, 376);
      c.font = '17px Segoe UI'; c.fillStyle = '#f8f1e7';
      c.fillText(`${time.toFixed(2)}s / actual runtime recording`, x + 12, y + 394);
    }
    return {png:canvas.toDataURL('image/png').split(',')[1],duration:video.duration,width:video.videoWidth,height:video.videoHeight};
  }, encoded);
  check(`${name}: real painted canvas motion recorded`,bytes.length>0&&encodedStrip.width===1672&&encodedStrip.height===941&&Number.isFinite(encodedStrip.duration)&&encodedStrip.duration>0);
  await fs.writeFile(`${output}/${name}-filmstrip.png`, Buffer.from(encodedStrip.png, 'base64'));
  await review.close(); await page.bringToFront();
}
async function atlasEvidence() {
  const files = await page.evaluate(() => Object.entries(window.__spriteAssets).map(([name, image]) => {
    const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height;
    canvas.getContext('2d').drawImage(image, 0, 0);
    return { name, encoded: canvas.toDataURL('image/png').split(',')[1] };
  }));
  for (const file of files) await fs.writeFile(`${output}/${file.name}-atlas.png`, Buffer.from(file.encoded, 'base64'));
}

let fatal;
try {
  await page.goto(url.href);
  await page.waitForFunction(() => window.__NE__?.snapshot().scene === 'castle-garden' && !window.__NE__.snapshot().transitioning);
  check('Actual expected host starts', (await page.evaluate(() => window.__NE__.version)).includes(portable ? '0.9.0' : 'phaser'));
  check('One game canvas', await page.locator('canvas').count() === 1);
  const initial = await state();
  check('Castle uses Nur and distinct Enrico companion', initial.player.id === 'nur' && initial.companion.id === 'enrico');
  await capture('active-idle');
  await startRecording();
  for (const [direction, milliseconds] of [['d', 900], ['a', 1300], ['d', 900]]) {
    await page.keyboard.down(direction); await page.waitForTimeout(milliseconds);
    await capture(`active-${direction}-${milliseconds}`); await page.keyboard.up(direction);
  }
  await page.waitForTimeout(150);
  await stopRecording('active-walking-both-directions');
  const after = await state();
  check('Walking advances actual distance gait', after.walkDistance > initial.walkDistance + 50);
  check('Walking retains distinct actors and no memory rewards', after.player.id === initial.player.id && after.companion.id === initial.companion.id && JSON.stringify(after.memories) === JSON.stringify(initial.memories));
  const history = await page.evaluate(() => window.__spriteHistory);
  for (const who of ['nur', 'enrico']) {
    const samples = history.filter(sample => sample.name === `${who}-active`);
    check(`${who}: sports body rendered as one uniform atlas frame`, samples.length > 10 && samples.every(sample => sample.b === 0 && sample.c === 0 && Math.abs(Math.abs(sample.a) - sample.d) < 1e-8 && sample.args[2] === 352 && sample.args[3] === 512));
    check(`${who}: both horizontal facings keep the same complete sprite cell`, samples.some(sample => sample.a < 0) && samples.some(sample => sample.a > 0));
    check(`${who}: all five unique gait poses actually painted`, new Set(samples.filter(sample => sample.args[0] < 352 * 5).map(sample => sample.args[0] / 352)).size === 5);
  }
  await atlasEvidence();
  if (phase !== 'before') {
    async function visit(sceneId) {
      const index=journeyStops.findIndex(stop=>stop.sceneId===sceneId);
      await page.keyboard.press('j'); await page.keyboard.press('Home');
      for (let step = 0; step < index; step++) await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await page.waitForFunction(id => window.__NE__.snapshot().scene === id && !window.__NE__.snapshot().transitioning, sceneId);
    }
    await visit('windsor-town');
    const cityStart = await state();
    check('Normal city scene selects Enrico without an identity override', cityStart.player.id === 'enrico');
    await startRecording();
    for (const key of ['d', 'a', 'd']) {
      await page.keyboard.down(key); await page.waitForTimeout(900); await page.keyboard.up(key);
    }
    await capture('city-walking'); await stopRecording('city-walking-both-directions');
    check('City walking preserves Enrico and companion identity', (await state()).player.id === 'enrico' && (await state()).companion.id === 'nur');
    const cityPaint = await page.evaluate(() => window.__spriteHistory.filter(sample => sample.name.endsWith('-city')));
    check('City draws exactly its configured solo cast without extra bodies', new Set(cityPaint.map(sample => sample.name)).size === (await state()).actorCount);
    check('Rendered city garment moves as uniformly scaled complete registered frames', cityPaint.length > 10 && cityPaint.every(sample => sample.b === 0 && sample.c === 0 && Math.abs(Math.abs(sample.a) - sample.d) < 1e-8));
    await visit('turin-square');
    await startRecording();
    for (const key of ['d', 'a', 'd']) {
      await page.keyboard.down(key); await page.waitForTimeout(900); await page.keyboard.up(key);
    }
    await capture('nur-city-walking'); await stopRecording('nur-city-walking-both-directions');
    const nurCity=await page.evaluate(()=>window.__spriteHistory.filter(sample=>sample.name==='nur-city'));
    check('Nur city walking uses all five unique complete gait drawings',new Set(nurCity.filter(sample=>sample.args[0]<352*5).map(sample=>sample.args[0]/352)).size===5);
    await atlasEvidence();
    await visit('modena-2019');
    check('Normal Modena revisit keeps Nur protagonist', (await state()).player.id === 'nur');
    await startRecording();
    for (const key of ['d','a','d']) {
      await page.keyboard.down(key); await page.waitForTimeout(900); await page.keyboard.up(key);
    }
    const greeting = (await state()).interactions.find(item => item.sequence === 'greet');
    assert.ok(greeting, 'The master greeting has an available real interaction');
    const point = greeting.marker;
    const bounds = await page.locator('canvas').boundingBox();
    await page.mouse.click(bounds.x + point.x / 1672 * bounds.width, bounds.y + point.y / 941 * bounds.height);
    await page.waitForFunction(() => window.__NE__.snapshot().script.currentSectionId === 'greet', null, { timeout: 15000 });
    await finishScript(page);
    const seated = await state();
    check('The master greeting enacts seating without a second legacy table sequence', seated.script.completedSectionIds.includes('greet') && seated.sequence === '' && seated.mode === 'world');
    check('Normal table approach seats both intact actors', seated.player.pose === 'sit' && seated.companion.pose === 'sit' && seated.player.id === 'nur' && seated.companion.id === 'enrico');
    await capture('normal-seated-table'); await page.waitForTimeout(500);
    await stopRecording('normal-walking-and-seating');
    const seatedDraws = await page.evaluate(() => window.__spriteHistory.filter(sample => sample.args[0] === 5 * 352));
    for (const who of ['nur','enrico']) check(`${who}: seated cell paints through the normal story`, seatedDraws.some(sample => sample.name === who));
    await atlasEvidence();
  }
  await page.setViewportSize({ width: 960, height: 700 }); await page.waitForTimeout(80); await capture('active-960');
  check('No browser exceptions', errors.length === 0);
  check('No missing assets', missing.length === 0);
  assert.deepEqual(await assetFingerprints(), assetSha256, 'Runtime sprites stayed frozen throughout capture');
} catch (error) { fatal = String(error); process.exitCode = 1; await capture('FAILURE').catch(() => {}); }
finally {
  const report = { phase, host: portable ? 'exact portable file' : 'actual Vite/Phaser localhost', url: url.href,
    method: 'Real keyboard movement and canvas recordings. Atlas copies are unmodified inspection evidence, not gameplay animation.',
    total: checks.length, passed: checks.filter(item => item.pass).length, checks, errors, missing, fatal, assetSha256, portableAssetSha256, captures };
  await fs.writeFile(`${output}/report.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ passed: report.passed, total: report.total, errors, missing, fatal, output }));
  await context.close(); await browser.close();
}
