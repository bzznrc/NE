import fs from 'node:fs/promises';
import { launchBrowser, openGame } from '../scripts/browser-tool.mjs';

const label = process.env.NE_PROFILE_LABEL ?? 'before';
const output = `tests/results/minimal/${label}`;
const url = process.env.NE_URL ?? 'http://127.0.0.1:5173/?review=1';
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1672, height: 941 } });
const errors = [];
page.on('pageerror', error => errors.push(String(error)));
try {
  await page.addInitScript(() => localStorage.setItem('ne.v06', JSON.stringify({
    version: 6, sceneId: 'amsterdam-apartment', visited: ['amsterdam-apartment'], memories: [], scenes: {},
  })));
  await openGame(page, url);
  await page.waitForFunction(() => window.__NE__?.snapshot().scene === 'amsterdam-apartment');
  await page.screenshot({ path: `${output}/apartment.png` });
  await page.evaluate(() => {
    window.__renderCounts = { images: 0, text: 0, uploads: 0 };
    for (const [name, counter] of [['drawImage', 'images'], ['fillText', 'text']]) {
      const original = CanvasRenderingContext2D.prototype[name];
      CanvasRenderingContext2D.prototype[name] = function (...args) { window.__renderCounts[counter]++; return original.apply(this, args); };
    }
    for (const type of [window.WebGLRenderingContext, window.WebGL2RenderingContext].filter(Boolean)) {
      for (const name of ['texImage2D', 'texSubImage2D']) {
        const original = type.prototype[name];
        type.prototype[name] = function (...args) { window.__renderCounts.uploads++; return original.apply(this, args); };
      }
    }
  });
  const session = await page.context().newCDPSession(page);
  await session.send('Performance.enable');
  async function sample(name) {
    await page.evaluate(() => { for (const key in window.__renderCounts) window.__renderCounts[key] = 0; });
    const before = await session.send('Performance.getMetrics');
    await page.waitForTimeout(2200);
    const after = await session.send('Performance.getMetrics');
    const metrics = data => Object.fromEntries(data.metrics.map(item => [item.name, item.value]));
    const a = metrics(before), b = metrics(after);
    return { name, seconds: b.Timestamp - a.Timestamp, counts: await page.evaluate(() => window.__renderCounts), taskMs: (b.TaskDuration - a.TaskDuration) * 1000, scriptMs: (b.ScriptDuration - a.ScriptDuration) * 1000 };
  }
  // Let the initial notice expire before measuring the stationary scene.
  await page.waitForTimeout(6200);
  const world = await sample('idle world');
  await page.keyboard.press('j'); await page.waitForTimeout(150);
  await page.screenshot({ path: `${output}/journey.png` });
  const menu = await sample('idle Journey');
  await page.setViewportSize({ width: 960, height: 700 }); await page.waitForTimeout(120);
  await page.screenshot({ path: `${output}/journey-small.png` });
  await fs.writeFile(`${output}/render-profile.json`, JSON.stringify({ label, url, method: 'Actual Phaser/Vite Edge. Same 2.2s instrumented idle intervals; canvas draw calls, GPU upload calls and Chrome Performance CPU metrics. Counts describe this machine/session, not universal FPS.', samples: [world, menu], errors }, null, 2));
  if (errors.length) throw Error(errors.join('\n'));
  console.log(JSON.stringify({ label, world, menu, errors }));
} finally { await browser.close(); }
