/** Minimal interface acceptance, real keys and pointer, no game state injection. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { launchBrowser } from '../scripts/browser-tool.mjs';
import { finishScript } from './story-driver.mjs';

const baseUrl = new URL(process.env.NE_BASE_URL ?? 'http://127.0.0.1:5173/');
baseUrl.searchParams.set('review', '1');
const output = process.env.NE_UI_OUTPUT ?? 'tests/results/models/ui';
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1672, height: 941 } });
await context.addInitScript(() => {
  window.__NE_UI_DRAW__ = { markers: [], dots: [], texts: [] };
  const clear = CanvasRenderingContext2D.prototype.clearRect;
  CanvasRenderingContext2D.prototype.clearRect = function(...args) {
    if (this.canvas.width === 1672 && args[0] === 0 && args[1] === 0) window.__NE_UI_DRAW__ = { markers: [], dots: [], texts: [] };
    return clear.apply(this, args);
  };
  const arc = CanvasRenderingContext2D.prototype.arc;
  CanvasRenderingContext2D.prototype.arc = function(x, y, radius, ...rest) {
    if (this.canvas.width === 1672 && this.strokeStyle === '#ffffff' && this.lineWidth === 2 && radius >= 10 && radius <= 12) window.__NE_UI_DRAW__.markers.push({ x, y, radius });
    if (this.canvas.width === 1672 && this.strokeStyle === '#ffffff' && this.lineWidth === 2 && radius === 3.5) window.__NE_UI_DRAW__.dots.push({ x, y });
    return arc.call(this, x, y, radius, ...rest);
  };
  const fill = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function(text, x, y, ...rest) {
    if (this.canvas.width === 1672) {
      const measure = this.measureText(text), matrix = this.getTransform();
      const width = measure.width, left = x - (this.textAlign === 'center' ? width / 2 : this.textAlign === 'right' ? width : 0);
      window.__NE_UI_DRAW__.texts.push({ text, x: left + matrix.e, y: y + matrix.f, width, size: parseFloat(this.font) });
    }
    return fill.call(this, text, x, y, ...rest);
  };
});
const page = await context.newPage();
const checks = [], errors = [], missing = [];
page.on('pageerror', error => errors.push(String(error)));
page.on('response', response => { if (response.status() >= 400) missing.push(`${response.status()} ${response.url()}`); });
const state = () => page.evaluate(() => window.__NE__.snapshot());
async function check(name, action) { await action(); checks.push({ name, pass: true }); console.log('PASS', name); }
async function click(x, y) {
  const rect = await page.locator('canvas').boundingBox();
  await page.mouse.click(rect.x + x * rect.width / 1672, rect.y + y * rect.height / 941);
}
async function shot(name) { await page.screenshot({ path: `${output}/${name}.png` }); }
async function clickSection(id) {
  const interaction = (await state()).interactions.find(item => item.sequence === id);
  assert.ok(interaction, `Visible entry for ${id}`);
  await click(interaction.marker.x, interaction.marker.y);
}
async function visit(index, id) {
  const before = await state();
  if (before.script.currentSectionId && before.mode !== 'journey') await finishScript(page);
  if ((await state()).mode !== 'journey') await page.keyboard.press('j');
  await page.keyboard.press('Home');
  for (let i = 0; i < index; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForFunction(id => window.__NE__.snapshot().scene === id && !window.__NE__.snapshot().transitioning, id);
}
try {
  await page.goto(baseUrl.href); await page.waitForFunction(() => window.__NE__);
  await visit(15, 'amsterdam-apartment'); await shot('01-apartment-world');
  await check('Apartment loads with one canvas for clean-title visual review', async () => {
    const s = await state(); assert.equal(s.scene, 'amsterdam-apartment'); assert.equal(s.mode, 'world');
    assert.equal(await page.locator('canvas').count(), 1);
  });
  await check('Apartment observations have larger open rings, travel uses <, and markers remain clickable', async () => {
    const markers = await page.evaluate(() => window.__NE_UI_DRAW__.markers);
    assert.equal(markers.length, 1, 'unpack is the only source section available before it completes');
    const labels = await page.evaluate(() => window.__NE_UI_DRAW__.texts.map(text => text.text));
    assert.ok(labels.includes('<'));
    assert.ok(markers.every(marker => marker.radius >= 10));
    const kitchen = markers.find(point => point.x === 1270); assert.ok(kitchen);
    await click(kitchen.x, kitchen.y);
    await page.waitForFunction(() => window.__NE__.snapshot().sequence === 'unpack');
    await finishScript(page);
    assert.ok((await state()).script.completedSectionIds.includes('unpack'));
    assert.equal((await state()).memories.length, 0, 'unpacking alone does not reward the final photograph memory');
  });
  await check('Escape and J open and close the same Journey with canvas focus', async () => {
    await page.keyboard.press('Escape'); assert.equal((await state()).mode, 'journey');
    await page.keyboard.press('j'); assert.equal((await state()).mode, 'world');
    assert.equal(await page.evaluate(() => document.activeElement?.tagName), 'CANVAS');
  });
  await check('M selects the current place memories in the same menu', async () => {
    await page.keyboard.press('m'); const s = await state();
    assert.equal(s.mode, 'journey'); assert.equal(s.journey.selectedSceneId, s.scene);
  });
  await check('Full roster supports keyboard selection and scroll without paging controls', async () => {
    await page.keyboard.press('End'); await page.waitForTimeout(80);
    assert.equal((await state()).journey.selectedSceneId, 'tenerife-coast'); assert.ok((await state()).journey.scrollY > 0);
    await shot('02-journey');
    const before = (await state()).journey.scrollY;
    const rosterBounds = await page.locator('canvas').boundingBox();
    await page.mouse.move(rosterBounds.x + 450 * rosterBounds.width / 1672, rosterBounds.y + 650 * rosterBounds.height / 941);
    await page.mouse.wheel(0, -400); await page.waitForTimeout(100);
    assert.ok((await state()).journey.scrollY < before);
    await page.keyboard.press('End');
    await page.waitForFunction(scroll => window.__NE__.snapshot().journey.scrollY === scroll, before);
  });
  await check('Pointer selection and one visit action share keyboard state', async () => {
    await page.keyboard.press('Home'); await page.waitForTimeout(80);
    await click(450, 395); assert.equal((await state()).journey.selectedSceneId, 'windsor-town');
    await click(1219, 843);
    await page.waitForFunction(() => window.__NE__.snapshot().scene === 'windsor-town' && !window.__NE__.snapshot().transitioning);
    assert.equal((await state()).memories.length, 0);
  });
  await check('Removed settings keys do not change preferences, mode, progress or review access', async () => {
    await page.keyboard.press('j'); const before = await state();
    for (const key of ['o', 'v', 'Delete', 'Delete']) await page.keyboard.press(key);
    const after = await state();
    assert.equal(after.mode, 'journey'); assert.equal(after.scene, before.scene);
    assert.equal(after.reviewMode, before.reviewMode); assert.deepEqual(after.memories, before.memories);
    assert.equal(after.reducedMotion, undefined); assert.equal(after.confirmingReset, undefined);
  });
  await check('Found and undiscovered memories stay inside one selected place detail', async () => {
    await visit(16, 'tenerife-coast'); await clickSection('water-intro');
    await page.waitForFunction(() => window.__NE__.snapshot().sequence === 'water-intro');
    await finishScript(page);assert.equal((await state()).coast.phase, 'surf');
    await page.keyboard.press('x');await page.keyboard.press('m');
    assert.equal((await state()).mode, 'journey');
    assert.ok((await state()).memories.includes('tenerife-beach-memory'));
    assert.ok((await state()).memories.includes('tenerife-sea-memory'));
    await shot('03-memory-found');
    await page.keyboard.press('ArrowRight');
    assert.equal((await state()).journey.memoryIndex, 1);
    assert.equal((await state()).journey.selectedSceneId, 'tenerife-coast');
    await page.keyboard.press('Home');await page.waitForTimeout(80);
    assert.equal((await state()).journey.selectedSceneId, 'modena-2019');
    assert.equal((await state()).scene, 'tenerife-coast', 'memory browsing does not change the active place');
    assert.ok((await page.evaluate(() => window.__NE_UI_DRAW__.texts.map(text=>text.text))).includes('Still to discover'));
    await shot('04-memory-waiting');
    await page.keyboard.press('End');await page.keyboard.press('ArrowRight');
  });
  await check('Small-window menu has readable wrapped text, scrolling detail and contained canvas', async () => {
    for (const size of [{ width: 640, height: 720 }, { width: 800, height: 600 }, { width: 960, height: 700 }, { width: 1280, height: 720 }]) {
      await page.setViewportSize(size); await page.waitForTimeout(100);
      const bounds = await page.locator('canvas').boundingBox();
      assert.ok(bounds.x >= -1 && bounds.y >= -1 && bounds.x + bounds.width <= size.width + 1 && bounds.y + bounds.height <= size.height + 1);
      assert.ok(Math.abs(bounds.x + bounds.width / 2 - size.width / 2) < 2, 'horizontal canvas centering');
      assert.ok(Math.abs(bounds.y + bounds.height / 2 - size.height / 2) < 2, 'vertical canvas centering');
      await shot(`05-journey-${size.width}`);
      if (size.width === 640) {
        const bounds = await page.locator('canvas').boundingBox();
        await page.mouse.move(bounds.x + 1219 * bounds.width / 1672, bounds.y + 700 * bounds.height / 941);
        await page.mouse.wheel(0, 1000); await page.waitForTimeout(80);
        assert.ok((await state()).journey.memoryScrollY > 0, 'long caption scrolls without clipping away content');
        await shot('05-memory-scrolled-640');
        await page.keyboard.press('PageUp'); await page.waitForTimeout(80);
        assert.equal((await state()).journey.memoryScrollY, 0);
        await page.keyboard.press('PageDown'); await page.waitForTimeout(80);
        assert.ok((await state()).journey.memoryScrollY > 0);
      }
      await click(1552, 74); assert.equal((await state()).mode, 'world');
      assert.equal(await page.evaluate(() => document.activeElement?.tagName), 'CANVAS');
      await page.keyboard.press('j');
    }
    await page.setViewportSize({ width: 960, height: 700 }); await visit(15, 'amsterdam-apartment');
    await page.waitForFunction(() => {
      const s = window.__NE__.snapshot();
      return Math.hypot(s.player.x - s.companion.x, s.player.y - s.companion.y) >= s.player.height * .4;
    }, undefined, { timeout: 3000 });
    const revisited = await state();
    assert.ok(Math.hypot(revisited.player.x - revisited.companion.x, revisited.player.y - revisited.companion.y) >= revisited.player.height * .4, 'saved kitchen position and companion stay separated on revisit');
    const savedMemories = revisited.memories;
    await page.reload(); await page.waitForFunction(() => window.__NE__?.snapshot().scene === 'amsterdam-apartment');
    await page.waitForFunction(() => {
      const s = window.__NE__.snapshot();
      return Math.hypot(s.player.x - s.companion.x, s.player.y - s.companion.y) >= s.player.height * .4;
    }, undefined, { timeout: 3000 });
    assert.deepEqual((await state()).memories, savedMemories);
    await shot('06-apartment-small');
  });
  await check('Point actions and completed-water memory use visible marks; retired buttons do nothing', async () => {
    await page.setViewportSize({ width: 1672, height: 941 }); await visit(16, 'tenerife-coast');
    const near = await state(); assert.ok(near.nearest);
    // The old E label above the actor is no longer a control.
    await click(Math.max(210, Math.min(1462, near.player.x)), Math.max(160, near.player.y - near.player.height - 51) + 21);
    await page.waitForTimeout(100);
    assert.equal((await state()).sequence, '');
    await clickSection('water-intro');
    await page.waitForFunction(() => window.__NE__.snapshot().sequence === 'water-intro');
    await finishScript(page);
    assert.equal((await state()).timing.phase, 'practice');
    await click(897, 907);
    assert.equal((await state()).timing.phase, 'complete'); await shot('07-water-finish');
    await click(800, 840); assert.equal((await state()).coast.phase, 'surf');
    await click(500, 840); assert.equal((await state()).coast.phase, 'surf');
    const memories=(await state()).memories;
    await click(613, 907);
    assert.deepEqual((await state()).memories, memories, 'Remember cannot duplicate source rewards');
    assert.equal((await state()).sequence, '', 'Remember does not resurrect the retired sea dialogue');
    assert.equal((await state()).mode, 'journey');
    assert.equal((await state()).journey.selectedSceneId, 'tenerife-coast');
    assert.equal((await state()).journey.memoryIndex, 1);
    await page.keyboard.press('Escape');assert.equal((await state()).mode, 'world');
    await page.keyboard.press('x'); assert.equal((await state()).coast.phase, 'beach');
  });
  await check('Seated and canoe scenes have no invisible actor prompt hit areas', async () => {
    await visit(11, 'osaka-sushi'); await click(775, 532);
    assert.equal((await state()).mode, 'world'); assert.equal((await state()).sequence, '');
    await visit(12, 'toya-lake'); await click(656, 556);
    assert.equal((await state()).mode, 'world'); assert.equal((await state()).sequence, '');
  });
  await check('Test toggle unlocks all17 places without inventing memories and turns off safely', async () => {
    const normalContext = await browser.newContext(); const normal = await normalContext.newPage();
    const normalUrl = new URL(baseUrl); normalUrl.searchParams.delete('review');
    await normal.goto(normalUrl.href); await normal.waitForFunction(() => window.__NE__);
    assert.equal(await normal.evaluate(() => window.__NE__.snapshot().reviewMode), false);
    await normal.keyboard.press('j'); await normal.keyboard.press('End'); await normal.keyboard.press('Enter');
    assert.equal(await normal.evaluate(() => window.__NE__.snapshot().scene), 'modena-2019');
    const initial = await normal.evaluate(() => window.__NE__.snapshot());
    const normalBounds = await normal.locator('canvas').boundingBox();
    await normal.mouse.click(normalBounds.x + 235 * normalBounds.width / 1672, normalBounds.y + 847 * normalBounds.height / 941);
    assert.equal(await normal.evaluate(() => window.__NE__.snapshot().reviewMode), true);
    assert.deepEqual(await normal.evaluate(() => window.__NE__.snapshot().memories), initial.memories);
    const ids = ['modena-2019','windsor-town','windsor-long-walk','turin-square','turin-apartment','wembley-olympic-way','vonder-apartment','vonder-common','castle-garden','castle-top-rope','tokyo-night','osaka-sushi','toya-lake','toya-farm','amsterdam-canal','amsterdam-apartment','tenerife-coast'];
    for (let index = 0; index < ids.length; index++) {
      if (await normal.evaluate(() => window.__NE__.snapshot().mode) !== 'journey') await normal.keyboard.press('j');
      await normal.keyboard.press('Home');
      for (let i = 0; i < index; i++) await normal.keyboard.press('ArrowDown');
      await normal.keyboard.press('Enter');
      await normal.waitForFunction(id => window.__NE__.snapshot().scene === id && !window.__NE__.snapshot().transitioning, ids[index]);
    }
    await normal.keyboard.press('j'); await normal.keyboard.press('t');
    assert.equal(await normal.evaluate(() => window.__NE__.snapshot().reviewMode), false);
    assert.deepEqual(await normal.evaluate(() => window.__NE__.snapshot().memories), initial.memories);
    await normal.keyboard.press('Home'); await normal.keyboard.press('ArrowDown'); await normal.keyboard.press('Enter');
    assert.equal(await normal.evaluate(() => window.__NE__.snapshot().scene), 'tenerife-coast');
    await normalContext.close();
  });
  await check('Small dialogue and phone retain exact source-language text and delivery within the screen', async () => {
    await page.setViewportSize({ width: 640, height: 720 });
    await visit(11, 'osaka-sushi'); await clickSection('sushi');
    assert.equal((await state()).sequence, 'sushi');
    // The approved phone pass now owns a short visible animation before the
    // translator line; repeated advances must not skip or bypass that wait.
    const deliveryDeadline = Date.now() + 10000;
    while ((await state()).script.currentLine?.delivery !== 'via translator' && Date.now() < deliveryDeadline) {
      if ((await state()).script.currentLine) await page.keyboard.press('e');
      else await page.waitForTimeout(40);
    }
    const line=(await state()).script.currentLine;
    assert.equal(line?.speaker, 'Natsumi');assert.equal(line?.delivery, 'via translator');
    await page.keyboard.press('e');await page.waitForTimeout(80);
    await shot('08-dialogue-phone-640');
    const texts = await page.evaluate(() => window.__NE_UI_DRAW__.texts);
    for (const text of texts.filter(text => text.text)) {
      assert.ok(text.x >= 0 && text.x + text.width <= 1672, `horizontal text bounds: ${text.text}`);
      assert.ok(text.y - text.size >= 0 && text.y + text.size * .25 <= 941, `vertical text bounds: ${text.text}`);
    }
  });
  await check('Climbing and paddling use clickable circle-with-dot activity marks at 960px', async () => {
    await page.setViewportSize({ width: 960, height: 700 });
    for (const [index, id, kind, file] of [[9, 'castle-top-rope', 'climb', '09-climbing-marker-960'], [12, 'toya-lake', 'canoe', '10-paddle-marker-960']]) {
      await visit(index, id); await page.waitForTimeout(80);
      const draw = await page.evaluate(() => window.__NE_UI_DRAW__);
      assert.ok(draw.markers.some(marker => marker.x === 836 && marker.y === 815));
      assert.ok(draw.dots.some(dot => dot.x === 836 && dot.y === 815));
      await shot(file); await click(836, 815);
      assert.equal((await state()).timing?.kind, kind);
      assert.equal((await state()).timing?.phase, 'practice');
      await page.keyboard.press('x');
    }
  });
  await check('World travel and memory navigation use clear < and > marks', async () => {
    await visit(10, 'tokyo-night'); await page.waitForTimeout(80);
    let labels = await page.evaluate(() => window.__NE_UI_DRAW__.texts.map(text => text.text));
    assert.ok(labels.includes('<') && labels.includes('>'));
    await shot('11-travel-chevrons-960');
    await page.keyboard.press('j'); await page.keyboard.press('End'); await page.waitForTimeout(80);
    labels = await page.evaluate(() => window.__NE_UI_DRAW__.texts.map(text => text.text));
    assert.ok(labels.includes('<') && labels.includes('>'));
    assert.ok(!labels.includes('\u2039') && !labels.includes('\u203a'));
    await click(1507, 215); assert.equal((await state()).journey.memoryIndex, 1);
    await click(928, 215); assert.equal((await state()).journey.memoryIndex, 0);
    await shot('12-memory-chevrons-960');
  });
  await check('No browser exceptions or missing local assets', async () => { assert.deepEqual(errors, []); assert.deepEqual(missing, []); });
} catch (error) {
  checks.push({ name: 'Complete minimal UI route', pass: false, error: String(error) });
  await shot('FAILURE').catch(() => {}); process.exitCode = 1; console.error(error);
} finally {
  await fs.writeFile(`${output}/report.json`, JSON.stringify({ method: `Actual ${baseUrl.href}, real Edge pointer/keyboard, no game state injection; screenshots require visual review`, total: checks.length, passed: checks.filter(x => x.pass).length, checks, errors, missing }, null, 2));
  await browser.close();
}
