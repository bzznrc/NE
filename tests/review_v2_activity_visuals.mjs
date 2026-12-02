import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { launchBrowser } from '../scripts/browser-tool.mjs';

const output = process.env.NE_V2_VISUAL_OUTPUT ?? 'tests/results/script-v2/activity-visuals';
const url = process.env.NE_URL ?? 'http://127.0.0.1:5173/?review=1';
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser(), results = [];
try {
  for (const [kind, sceneId, flowIndex] of [['platformer', 'vonder-apartment', 6], ['climb', 'castle-top-rope', 9],
    ['canoe', 'toya-lake', 12], ['surf', 'tenerife-coast', 15], ['windsurf', 'tenerife-coast', 15]]) {
    if (process.env.NE_V2_VISUAL_KIND && process.env.NE_V2_VISUAL_KIND !== kind) continue;
    const context = await browser.newContext({ viewport: { width: 1672, height: 941 } });
    await context.addInitScript(({ sceneId, flowIndex }) => {
      const clear = CanvasRenderingContext2D.prototype.clearRect;
      CanvasRenderingContext2D.prototype.clearRect = function(...args) {
        if (this.canvas.width === 1672 && this.canvas.height === 941) { window.__visualSurface = this.canvas; window.__visualText = []; }
        return clear.apply(this, args);
      };
      const fill = CanvasRenderingContext2D.prototype.fillText;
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
    await page.goto(url); await page.waitForFunction(() => window.__NE__?.snapshot()?.scene);
    await page.waitForFunction(() => !window.__NE__.snapshot().transitioning);
    if (kind === 'surf' || kind === 'windsurf') {
      const marker = await page.evaluate(id => window.__NE__.snapshot().script.interactions.find(p => p.id === id).marker, kind + '-marker');
      await page.mouse.click(marker.x, marker.y);
      await page.waitForFunction(kind => window.__NE__.snapshot().timing?.kind === kind, kind);
    } else await page.keyboard.press('t');
    await page.waitForFunction(kind => window.__NE__.snapshot().timing?.kind === kind, kind);
    await page.screenshot({ path: `${output}/${kind}-ready.png` });
    await page.evaluate(() => {
      const chunks = [], recorder = new MediaRecorder(window.__visualSurface.captureStream(30), { mimeType: 'video/webm' });
      window.__visualCapture = { recorder, finished: new Promise(resolve => {
        recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
        recorder.onstop = async () => resolve(Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer())));
      }) }; recorder.start();
    });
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
    const bytes = await page.evaluate(async () => { window.__visualCapture.recorder.stop(); return await window.__visualCapture.finished; });
    await fs.writeFile(`${output}/${kind}.webm`, Buffer.from(bytes));
    const replay = await context.newPage();
    await replay.setContent(`<body style="margin:0;background:#171b20"><video style="width:1672px;height:941px" src="data:video/webm;base64,${Buffer.from(bytes).toString('base64')}"></video></body>`);
    await replay.locator('video').evaluate(video => new Promise(resolve => {
      video.onloadeddata = () => resolve(); if (video.readyState >= 2) resolve();
    }));
    for (const [label, time] of [['early', .3], ['middle', .75]]) {
      await replay.locator('video').evaluate((video, time) => new Promise(resolve => {
        video.onseeked = () => resolve(); video.currentTime = time;
      }), time);
      await replay.screenshot({ path: `${output}/${kind}-motion-${label}.png` });
    }
    await replay.close();
    assert.equal(errors.length, 0, `${kind}: ${errors.join('; ')}`);
    results.push({ kind, sceneId, state, recordingBytes: bytes.length, errors });
    await context.close();
  }
} finally {
  await browser.close(); await fs.writeFile(`${output}/report.json`, JSON.stringify(results, null, 2));
}
console.log(`Inspected actual input/motion captures for ${results.length} activities in ${output}`);
