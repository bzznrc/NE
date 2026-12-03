import type { Actor, Assets } from '../core/types';
import type { Game } from '../core/Game';
import { actorScale } from './Actor';
import { CHARACTERS } from './CharacterAppearance';
import { definePoseSheet } from './supportingArt';
import { effectOpacity } from '../systems/SceneEffects';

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
  if (game.scriptPresentation.effects.book !== 'in-use' || actor.id !== 'enrico') return false;
  const image = assets.enricoReading;
  if (!image) return false;
  const scale = actorScale(actor) * CHARACTERS.enrico.adultHeight / 208;
  const phase = game.scriptPresentation.readingPhase;
  const frame = READING_ART.frames[phase === 'reading' ? 1 : 0], seat = frame.pins.pelvis!;
  const { x, y } = READING_BENCH.seat;
  c.save(); c.translate(x, y); c.scale(scale, scale);
  c.imageSmoothingEnabled = false;
  c.drawImage(image, frame.source.x, frame.source.y, frame.source.w, frame.source.h,
    -seat.x, -seat.y, frame.width, frame.height);
  c.restore();
  return true;
}

/** The last few motes can dissipate at the bench even if Enrico stands. */
export function drawReadingMotes(c: CanvasRenderingContext2D, game: Game): void {
  const opacity = effectOpacity(game.scriptPresentation.effects, 'motes');
  if (opacity === 0) return;
  c.save(); c.fillStyle = '#f7d99d';
  for (let i = 0; i < 4; i++) {
    const t = game.state.elapsed / 1.2 + i * 1.7;
    c.globalAlpha = opacity * (.18 + Math.sin(t) ** 2 * .23);
    c.fillRect(READING_BENCH.seat.x - 30 + i * 22, READING_BENCH.seat.y - 164 - Math.sin(t) * 12, 3, 3);
  }
  c.restore();
}
