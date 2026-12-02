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
