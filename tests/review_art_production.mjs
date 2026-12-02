/** Verify the actual production host serves the final local build. */
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import vm from 'node:vm';
import {bundle} from '../scripts/build-portable.mjs';
import { launchBrowser } from '../scripts/browser-tool.mjs';
const output = process.env.NE_PRODUCTION_OUTPUT ?? 'tests/results/art-refinement/production';
await fs.mkdir(output, { recursive: true });
const origin = 'http://127.0.0.1:4173';
const html = await fs.readFile('dist/index.html', 'utf8');
const modulePath = html.match(/<script[^>]+src="([^"]+)"/)?.[1];
assert.ok(modulePath, 'Production document has a bundled module');
const response = await fetch(new URL(modulePath, origin));
assert.ok(response.ok, 'Production module is served');
const served = Buffer.from(await response.arrayBuffer());
const local = await fs.readFile(path.join('dist', modulePath));
assert.deepEqual(served, local, 'Served production bytes match final build exactly');
const browser = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1672, height: 941 } });
const errors = [];
const {assets:runtimeAssets}=vm.runInNewContext(bundle('src/content/scenes.ts'));
page.on('pageerror', error => errors.push(String(error)));
page.on('response', result => { if (result.status() >= 400) errors.push(result.status() + ' ' + result.url()); });
try {
  await page.addInitScript(() => localStorage.setItem('ne.v06', JSON.stringify({
    version: 6, sceneId: 'castle-top-rope', visited: ['castle-top-rope'], memories: [], scenes: {},
  })));
  await page.goto(origin + '/?review=1');
  await page.waitForFunction(() => window.__NE__?.snapshot().scene === 'castle-top-rope');
  await page.waitForTimeout(300);
  const state = await page.evaluate(() => window.__NE__.snapshot());
  assert.equal(await page.locator('canvas').count(), 1);
  assert.ok(state.interactions.some(point => point.kind === '<' && point.marker.x === 64));
  const assets = await page.evaluate(async paths => {
    const inspect = path => new Promise((resolve, reject) => {
      const image = new Image(); image.onload = () => resolve({ path, width: image.width, height: image.height });
      image.onerror = reject; image.src = path;
    });
    return Promise.all(paths.map(inspect));
  },[runtimeAssets.castleHall,runtimeAssets.arrivalEnrico,runtimeAssets.nur,runtimeAssets.supportingYingruo]);
  assert.equal(assets[0].width, 1672); assert.ok(assets[0].height >= 940 && assets[0].height <= 941);
  assert.ok(assets.every(asset => asset.width > 0 && asset.height > 0));
  for (const path of [...assets.map(asset => asset.path), runtimeAssets.supportingNamrata,
    runtimeAssets.supportingFlora]) {
    const fetched = await fetch(new URL(path, origin));
    assert.ok(fetched.ok, path);
    assert.deepEqual(Buffer.from(await fetched.arrayBuffer()), await fs.readFile('public/' + path),
      path + ' serves the final local artwork bytes');
  }
  assert.deepEqual(errors, []);
  await page.screenshot({ path: output + '/castle-production.png' });
  await fs.writeFile(output + '/report.json', JSON.stringify({
    passed: true, module: modulePath, sha256: crypto.createHash('sha256').update(served).digest('hex'),
    scene: state.scene, assets, errors,
  }, null, 2));
  console.log('PASS final production bytes, canvas, visible travel and new asset routes');
} finally { await browser.close(); }
