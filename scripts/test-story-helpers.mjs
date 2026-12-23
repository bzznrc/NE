import { PHOTO_DISSOLVE_MS } from '../src/content/storyPhotos.ts';

/** Unit-test playback drives the same ordered script and waits for enacted beats.
 * It never skips a direction or mutates the script cursor/completion state. */
export function finishSection(game, maxTicks = 3000) {
  for (let step = 0; step < maxTicks; step++) {
    const photo = game.scriptPresentation.photo;
    if (game.isTransitioning && photo) return;
    const active = game.snapshot().script?.currentSectionId || photo;
    if (!active && game.state.mode !== 'dialogue' && !['seating', 'leaving'].includes(game.state.stage)) return;
    if (game.state.mode === 'journey' || game.state.mode === 'ending') return;
    if (photo?.elapsedMs >= PHOTO_DISSOLVE_MS || game.state.mode === 'dialogue' && game.line) game.advance();
    game.tick(20);
  }
  throw new Error('Master-script section did not settle within the bounded test clock.');
}
