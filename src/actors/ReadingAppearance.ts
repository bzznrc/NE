import type { Actor, Assets } from '../core/types';
import type { Game } from '../core/Game';
import { actorScale } from './Actor';
import { CHARACTERS } from './CharacterAppearance';
import { definePoseSheet } from './supportingArt';

/** Measured seat and safe approach to the existing Long Walk bench. */
export const READING_BENCH = {
  approach: { x: 330, y: 795 },
  seat: { x: 280, y: 725 },
} as const;

/** Two whole illustrations include the book and its actual finger grips. Both
 * share the compiler's single source scale and identical seat registration. */
export const READING_ART = definePoseSheet('enricoReading', 'right', 530.25, [
  { crop: [0, 0, 315, 521], pins: { pelvis: [93.75, 363.75] } },
  { crop: [315, 0, 630, 521], pins: { pelvis: [408.75, 363.75] } },
]);

/** One complete illustrated city-clothes reading body, registered to the same
 * logical seat and source density as the other seated illustrations. */
export function drawReadingCharacter(c: CanvasRenderingContext2D, assets: Assets,
  game: Game, actor: Actor): boolean {
  if (game.location.id !== 'windsor-long-walk' || !game.scriptPresentation.reading || actor.id !== 'enrico') return false;
  const image = assets.enricoReading;
  if (!image) return false;
  const scale = actorScale(actor) * CHARACTERS.enrico.adultHeight / 208;
  const phase = game.scriptPresentation.readingPhase ?? 'reading';
  const frame = READING_ART.frames[phase === 'reading' ? 1 : 0], seat = frame.pins.pelvis!;
  c.save(); c.translate(READING_BENCH.seat.x, READING_BENCH.seat.y); c.scale(scale, scale);
  c.imageSmoothingEnabled = false;
  c.drawImage(image, frame.source.x, frame.source.y, frame.source.w, frame.source.h,
    -seat.x, -seat.y, frame.width, frame.height);
  // Quiet golden motes signal the authored bliss without adding text.
  if (game.state.sequence === 'book' && phase === 'reading') {
    c.fillStyle = '#f7d99d';
    for (let i = 0; i < 4; i++) {
      const t = (game.scriptPresentation.readingElapsedMs ?? 0) / 1200 + i * 1.7;
      c.globalAlpha = .18 + Math.sin(t) ** 2 * .23;
      c.fillRect(-27 + i * 20, -150 - Math.sin(t) * 11, 3, 3);
    }
  }
  c.restore();
  return true;
}
