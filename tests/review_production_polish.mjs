/** Quick visual inventory on one real game session. The source route supplies
 * the stops and the ordinary Journey controls take us to each of them. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { launchBrowser, openGame } from '../scripts/browser-tool.mjs';
import { bundle } from '../scripts/build-portable.mjs';
import { captureFittedStage } from './fitted-stage.mjs';
import { visitJourney } from './story-driver.mjs';

const output = process.env.NE_POLISH_OUTPUT ?? 'tests/results/gameplay-simplification/overview';
const url = process.env.NE_URL ?? 'http://127.0.0.1:5173/';
const { journeyStops } = vm.runInNewContext(bundle('src/content/journey.ts'));
const { sceneList } = vm.runInNewContext(bundle('src/content/scenes.ts'));
const dir = path.join(output, 'settings');
await fs.mkdir(dir, { recursive: true });

const [width, height] = (process.env.NE_POLISH_VIEWPORT ?? '1672x941').split('x').map(Number);
assert.ok([width, height].every(value => Number.isInteger(value) && value >= 320));
const browser = await launchBrowser();
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  const errors = [], tiles = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  await openGame(page, url);
  const start = page.getByRole('button', { name: 'New Game', exact: true });
  await start.waitFor();
  await page.screenshot({ path: path.join(output, 'title.png') });
  await start.click();
  await page.waitForFunction(() => {
    const state = window.__NE__?.snapshot();
    return state?.mode === 'dialogue' && !state.transitioning;
  });

  for (const [index, stop] of journeyStops.entries()) {
    await visitJourney(page, stop.sceneId, stop.flowIndex);
    // Let entry dialogue paint a whole line without sending an advance input.
    await page.waitForFunction(() => {
      const state = window.__NE__.snapshot();
      const line = state.script.currentLine;
      return !state.transitioning && (!line || state.revealed >= Array.from(line.text).length);
    });
    const { title, subtitle } = sceneList.find(scene => scene.location.id === stop.sceneId).location;
    const file = `${String(index + 1).padStart(2, '0')}-${stop.sceneId}.jpg`;
    const bytes = await page.screenshot({ path: path.join(dir, file), quality: 91 });
    const label = `${title} / ${subtitle}${stop.visit ? ' (May–July 2026)' : ''}`;
    tiles.push({ label, src: bytes.toString('base64') });
  }
  for (const [id, width, height] of [
    ['windsor-long-walk', 1440, 736], ['wembley-olympic-way', 1920, 800], ['amsterdam-apartment', 1024, 840],
  ]) {
    await page.setViewportSize({width, height});
    await visitJourney(page, id);
    await captureFittedStage(page, path.join(output, `${id}-${width}x${height}.png`));
  }
  assert.equal(new Set(journeyStops.map(stop => stop.sceneId)).size, 17);
  assert.deepEqual(errors, []);

  // Compose directly from the saved frames, in a separate page so the game
  // keeps its normal viewport, drawing order and overlay positions.
  const gallery = await browser.newPage();
  const sheet = await gallery.evaluate(async tiles => {
    const width = 460, height = 259, caption = 32, gutter = 8, columns = 3;
    const canvas = document.createElement('canvas');
    canvas.width = columns * (width + gutter) + gutter;
    canvas.height = Math.ceil(tiles.length / columns) * (height + caption + gutter) + gutter;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#211d20';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = '17px Segoe UI, sans-serif';
    ctx.fillStyle = '#fbf4eb';
    for (const [index, tile] of tiles.entries()) {
      const image = new Image();
      image.src = 'data:image/jpeg;base64,' + tile.src;
      await image.decode();
      const x = gutter + (index % columns) * (width + gutter);
      const y = gutter + Math.floor(index / columns) * (height + caption + gutter);
      const scale = Math.min(width / image.width, height / image.height);
      const w = image.width * scale, h = image.height * scale;
      ctx.drawImage(image, x + (width - w) / 2, y + (height - h) / 2, w, h);
      ctx.fillText(tile.label, x + 3, y + height + 22, width - 6);
    }
    return canvas.toDataURL('image/jpeg', .94).split(',')[1];
  }, tiles);
  await fs.writeFile(path.join(output, 'all-settings.jpg'), Buffer.from(sheet, 'base64'));
  console.log(`Captured ${tiles.length} visits in the real game. Review ${output}/all-settings.jpg and the full-size settings/ images.`);
} finally {
  await browser.close();
}
