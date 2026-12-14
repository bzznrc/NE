import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { launchBrowser } from '../scripts/browser-tool.mjs';
import { finishScript, visitJourney } from './story-driver.mjs';

const output = process.env.NE_V2_VISUAL_OUTPUT ?? 'tests/results/script-v2/activity-visuals';
const url = process.env.NE_URL ?? 'http://127.0.0.1:5173/';
const choices = { platformer: 'games', climb: 'climb', canoe: 'view', surf: 'surf-marker', windsurf: 'windsurf-marker' };
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser(), results = [];
try {
  for (const [kind, sceneId, flowIndex] of [['platformer', 'vonder-apartment', 6], ['climb', 'castle-top-rope', 9],
    ['canoe', 'toya-lake', 12], ['surf', 'tenerife-coast', 15], ['windsurf', 'tenerife-coast', 15]]) {
    if (process.env.NE_V2_VISUAL_KIND && process.env.NE_V2_VISUAL_KIND !== kind) continue;
    const context = await browser.newContext({ viewport: { width: 1672, height: 941 } });
    // Keep each recording on the dev modules it actually loaded, as in the story fixture.
    await context.routeWebSocket('**', socket => socket.onMessage(() => {}));
    await context.addInitScript(({ sceneId, flowIndex }) => {
      const clear = CanvasRenderingContext2D.prototype.clearRect;
      CanvasRenderingContext2D.prototype.clearRect = function(...args) {
        if (this.canvas.width === 1672 && this.canvas.height === 941) { window.__visualSurface = this.canvas; window.__visualText = []; }
        return clear.apply(this, args);
      };
      const fill = CanvasRenderingContext2D.prototype.fillText;
      window.__handoffs = {};
      const shade = CanvasRenderingContext2D.prototype.fillRect;
      CanvasRenderingContext2D.prototype.fillRect = function(x, y, w, h) {
        const result = shade.call(this, x, y, w, h);
        if (this.canvas !== window.__visualSurface || x || y || w !== 1672 || h !== 941
            || this.globalAlpha >= .97 || this.globalAlpha <= .03) return result;
        const state = window.__NE__.snapshot();
        const remaining = state.rendering.dissolve;
        if (!remaining || Math.abs(1 - Math.abs(2 * remaining - 1) - this.globalAlpha) > .001) return result;
        const name = state.interlude ? 'call' : state.timing ? 'entry' : 'exit';
        const frames = window.__handoffs[name] ??= { opacity: [] };
        frames.opacity.push(remaining);
        if (!frames.png && remaining < .5) frames.png = this.canvas.toDataURL('image/png').split(',')[1];
        return result;
      };
      CanvasRenderingContext2D.prototype.fillText = function(label, x, y, ...args) {
        if (this.canvas.width === 1672 && this.canvas.height === 941) {
          const m = this.getTransform(), width = this.measureText(String(label)).width;
          const left = x - (this.textAlign === 'center' ? width / 2 : this.textAlign === 'right' ? width : 0);
          (window.__visualText ??= []).push({ text: String(label), left: left * m.a + m.e, right: (left + width) * m.a + m.e, y: y * m.d + m.f });
        }
        return fill.call(this, label, x, y, ...args);
      };
      localStorage.clear(); localStorage.setItem('ne.v06', JSON.stringify({ version: 6, sceneId, storyFlowIndex: flowIndex,
        visited: [sceneId], memories: [], scenes: {}, activityBests: {} }));
    }, { sceneId, flowIndex });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__NE__?.snapshot()?.scene, null, { timeout: 60000 });
    await visitJourney(page, sceneId, flowIndex);
    if (await page.evaluate(() => window.__NE__.snapshot().script.entering)) await finishScript(page);
    const choice = await page.evaluate(id => window.__NE__.snapshot().interactions.find(action => action.id === id), choices[kind]);
    assert.ok(choice?.enabled, `${kind} has a usable authored action`);
    await page.evaluate(async () => {
      const movie=document.createElement('canvas');
      movie.width=1672;movie.height=941;
      const ctx=movie.getContext('2d'),copy=()=>ctx.drawImage(window.__visualSurface,0,0);
      const stream=movie.captureStream(24);
      const chunks = [], recorder = new MediaRecorder(stream, { mimeType: 'video/webm', videoBitsPerSecond:1800000 });
      const started=new Promise(resolve=>{recorder.onstart=resolve;});
      window.__visualCapture = { recorder, timer:setInterval(copy,1000/24), finished: new Promise(resolve => {
        recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
        recorder.onstop = async () => {
          stream.getTracks().forEach(track=>track.stop());
          const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(new Blob(chunks));
        };
      }) }; recorder.start();await started;copy();
    });
    await page.mouse.click(choice.marker.x, choice.marker.y);
    if (choice.sequence) {
      await page.waitForFunction(id => window.__NE__.snapshot().script.currentSectionId === id, choice.sequence);
      await finishScript(page);
    }
    await page.waitForFunction(kind => {
      const state=window.__NE__.snapshot();
      return state.timing?.kind === kind && window.__handoffs.entry && !state.rendering.dissolve;
    }, kind);
    await page.screenshot({ path: `${output}/${kind}-ready.png` });
    await page.keyboard.press('Enter');
    if (kind === 'platformer') {
      await page.keyboard.down('d'); await page.keyboard.down('ArrowRight'); await page.waitForTimeout(380);
      await page.keyboard.up('ArrowRight'); await page.keyboard.press('w'); await page.waitForTimeout(650); await page.keyboard.up('d');
    } else if (kind === 'climb') {
      await page.keyboard.press('ArrowUp'); await page.keyboard.press('2'); await page.keyboard.press('ArrowUp');
      await page.keyboard.press('3'); await page.keyboard.press('ArrowUp'); await page.waitForTimeout(450);
    } else if (kind === 'canoe') {
      for (let n = 0; n < 8; n++) { await page.keyboard.press(n % 2 ? 'l' : 'a'); await page.waitForTimeout(120); }
    } else if (kind === 'surf') {
      await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(200); await page.keyboard.up('ArrowLeft');
      await page.waitForTimeout(650);
    } else {
      await page.keyboard.down('ArrowUp'); await page.waitForTimeout(200); await page.keyboard.up('ArrowUp');
      await page.keyboard.down('ArrowRight'); await page.waitForTimeout(250); await page.keyboard.up('ArrowRight');
      await page.waitForTimeout(500);
    }
    const state = await page.evaluate(() => window.__NE__.snapshot());
    assert.ok(state.timing.elapsedMs > 0, `${kind} advances through actual input`);
    await page.screenshot({ path: `${output}/${kind}-playing.png` });
    await page.setViewportSize({ width: 640, height: 480 }); await page.waitForTimeout(100);
    const text = await page.evaluate(() => window.__visualText ?? []);
    assert.ok(text.every(p => p.left >= -1 && p.right <= 1673), `${kind}: all HUD text fits at640px: ${JSON.stringify(text.filter(p => p.left < -1 || p.right > 1673))}`);
    await page.screenshot({ path: `${output}/${kind}-small.png` });
    await page.setViewportSize({ width: 1672, height: 941 });
    if (kind === 'canoe') {
      for (let n = 0; n < 3; n++) await page.keyboard.press('a');
      await page.screenshot({ path: `${output}/${kind}-capsize.png` });
    }
    await page.keyboard.press('x');
    await page.waitForFunction(()=>window.__handoffs.exit && !window.__NE__.snapshot().rendering.dissolve);
    if(kind==='windsurf'){
      await page.mouse.click(1608,500);
      await page.waitForFunction(()=>window.__handoffs.call && !!window.__NE__.snapshot().interlude?.display);
    }
    const handoffs=await page.evaluate(()=>window.__handoffs);
    for(const [name,frames] of Object.entries(handoffs)){
      assert.ok(frames.opacity.length>=2 && frames.opacity.at(-1)<frames.opacity[0],`${kind} ${name} progressively changes the painted frame`);
      await fs.writeFile(`${output}/${kind}-${name}-blend.png`,Buffer.from(frames.png,'base64'));
      delete frames.png;
    }
    const bytes = Buffer.from(await page.evaluate(async () => {
      const capture=window.__visualCapture;clearInterval(capture.timer);capture.recorder.stop();return await capture.finished;
    }),'base64');
    await fs.writeFile(`${output}/${kind}.webm`, bytes);
    assert.ok(bytes.length > 10000, `${kind} recorded the live canvas`);
    assert.equal(errors.length, 0, `${kind}: ${errors.join('; ')}`);
    results.push({ kind, sceneId, state, handoffs, recordingBytes: bytes.length, errors });
    await context.close();
  }
} finally {
  await browser.close(); await fs.writeFile(`${output}/report.json`, JSON.stringify(results, null, 2));
}
console.log(`Inspected actual input/motion captures for ${results.length} activities in ${output}`);
