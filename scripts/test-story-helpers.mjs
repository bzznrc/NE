/** Unit-test playback drives the same ordered script and waits for enacted beats.
 * It never skips a direction or mutates the script cursor/completion state. */
export function finishSection(game, maxTicks = 3000) {
  for (let step = 0; step < maxTicks; step++) {
    const active = game.snapshot().script?.currentSectionId;
    if (!active && game.state.mode !== 'dialogue' && !['seating', 'leaving'].includes(game.state.stage)) return;
    if (game.state.mode === 'journey' || game.state.mode === 'ending') return;
    if (game.scriptAction) game.action();
    else if (game.state.mode === 'dialogue' && game.line) game.advance();
    game.tick(20);
  }
  throw new Error('Master-script section did not settle within the bounded test clock.');
}
