import vm from 'node:vm';
import { bundle } from '../scripts/build-portable.mjs';

const { journeyStops } = vm.runInNewContext(bundle('src/content/journey.ts'));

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
    if (!state.script?.currentSectionId && state.mode !== 'dialogue'
      && !['seating', 'leaving'].includes(state.stage)) return state;
    if (state.script?.currentLine || state.script?.pendingAction || state.activityDialogue) await page.keyboard.press('e');
    else await page.waitForTimeout(40);
  }
  const state = await page.evaluate(() => window.__NE__?.snapshot());
  throw Error(`Source section did not settle within ${timeoutMs}ms: ${JSON.stringify(state?.script)}`);
}
