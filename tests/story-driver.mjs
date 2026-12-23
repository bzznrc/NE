import assert from 'node:assert/strict';
import vm from 'node:vm';
import { bundle } from '../scripts/build-portable.mjs';
import { photoGroups, PHOTO_DISSOLVE_MS } from '../src/content/storyPhotos.ts';

const { journeyStops } = vm.runInNewContext(bundle('src/content/journey.ts'));

export async function waitForMemory(page, id) {
  await page.waitForFunction(({ id, duration }) => {
    const s = window.__NE__.snapshot(), photo = s.scriptPresentation.photo;
    return !s.transitioning && photo?.id === id && photo.elapsedMs >= duration && s.rendering.dissolve === 0;
  }, { id, duration: PHOTO_DISSOLVE_MS }, { timeout: 8000 });
}

/** Play a whole illustrated direction with the regular dialogue controls.
 * The player may linger indefinitely. One held key or double click must not
 * cross two memories, even when the next one has finished fading in. */
export async function playMemories(page, beat, capture) {
  const ids = photoGroups[beat.action_options.cue];
  for (const [index, id] of ids.entries()) {
    await waitForMemory(page, id);
    // Let recordings show each settled picture. One hold exceeds the old timer.
    await page.waitForTimeout(id === 'windsor-drinks' ? 3600 : 1400);
    const s = await page.evaluate(() => window.__NE__.snapshot());
    const photo = s.scriptPresentation.photo;
    assert.equal(photo?.id, id, `Expected a player-paced hold on ${id}`);
    assert.equal(photo.index, index);
    assert.equal(photo.year, beat.action_options.captions?.[index]);
    assert.equal(s.interactions.length, 0, 'No hidden room or travel buttons during a memory');
    assert.ok(!s.script.currentLine, 'A direction cannot speak over the photograph');
    await capture(page, id, s);
    if (id === 'windsor-drinks') {
      await page.keyboard.down('e');
      await waitForMemory(page, ids[index + 1]);
      await page.keyboard.down('e'); // OS key repeat
      await page.keyboard.up('e');
    } else if (id === 'osaka-2024') {
      const box = await page.locator('canvas').boundingBox();
      await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
    } else await page.keyboard.press('e');
  }
  // An outgoing memory remains visible under the travel fade.
  await page.waitForFunction(() => {
    const s = window.__NE__.snapshot();
    return s.transitioning || !s.scriptPresentation.photo;
  }, undefined, { timeout: 5000 });
}

/** Use the same keyboard route a player uses, including the second Vonder visit. */
export async function visitJourney(page, sceneId, flowIndex) {
  const index = journeyStops.findIndex(stop => stop.sceneId === sceneId
    && (flowIndex === undefined || stop.flowIndex === flowIndex));
  if (index < 0) throw new Error(`Unknown Journey stop ${sceneId}/${flowIndex}`);
  const stop = journeyStops[index];
  await page.waitForFunction(() => !!window.__NE__);
  const current = await page.evaluate(() => window.__NE__.snapshot());
  if (current.mode === 'title') await page.getByRole('button', { name: 'Journey', exact: true }).click();
  else if (current.mode !== 'journey') {
    if (current.scene === sceneId && current.storyFlowIndex === stop.flowIndex && !current.transitioning) return;
    await page.keyboard.press('j');
  }
  await page.keyboard.press('Home');
  for (let step = 0; step < Math.floor(index / 5); step++) await page.keyboard.press('PageDown');
  for (let step = 0; step < index % 5; step++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForFunction(({ sceneId, flowIndex }) => {
    const state = window.__NE__.snapshot();
    return state.scene === sceneId && state.mode !== 'title' && state.mode !== 'journey'
      && state.storyFlowIndex === flowIndex && !state.transitioning;
  }, stop);
}

/** Drive the live ordered source through real input only. A section may pause in
 * world mode for seating or in dialogue mode for elapsed/placement directions. */
export async function finishScript(page, { timeoutMs = 30000 } = {}) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const state = await page.evaluate(() => window.__NE__?.snapshot());
    if (!state) throw Error('The game host is unavailable during source playback.');
    if (state.mode === 'journey') throw Error('Close Journey before finishing a source section.');
    const photo = state.scriptPresentation.photo;
    if (photo && !state.transitioning) {
      await waitForMemory(page, photo.id);
      await page.keyboard.press('e');
      await page.waitForFunction(id => {
        const s = window.__NE__.snapshot();
        return s.transitioning || s.scriptPresentation.photo?.id !== id;
      }, photo.id, { timeout: 5000 });
      continue;
    }
    if (!state.script?.currentSectionId && state.mode !== 'dialogue'
      && !['seating', 'leaving'].includes(state.stage)) return state;
    if (state.script?.currentLine || state.activityDialogue) await page.keyboard.press('e');
    else await page.waitForTimeout(40);
  }
  const state = await page.evaluate(() => window.__NE__?.snapshot());
  throw Error(`Source section did not settle within ${timeoutMs}ms: ${JSON.stringify(state?.script)}`);
}
