import type { Actor, Assets, ScriptPresentation } from '../core/types';
import type { Game } from '../core/Game';
import { actorScale } from './Actor';
import { CHARACTERS } from './CharacterAppearance';
import { uprightFromHead } from './castProportions';
import { REFERENCE_BODY_HEIGHT } from '../systems/SceneScale';
import { definePoseSheet, drawRegisteredPose } from './supportingArt';
import { effectOpacity } from '../systems/SceneEffects';

/** Measured seat and safe approach to the existing Long Walk bench. */
export const READING_BENCH = {
  approach: { x: 330, y: 795 },
  seat: { x: 280, y: 725 },
} as const;

/** Two whole illustrations include the book and its actual finger grips. Both
 * share the compiler's single source scale and identical seat registration. */
export const READING_ART = definePoseSheet('enricoReading', 'right', uprightFromHead(155), [
  { crop: [0, 0, 315, 521], pins: { pelvis: [93.75, 363.75], leftFoot: [181, 507], rightFoot: [244, 501] } },
  { crop: [315, 0, 630, 521], pins: { pelvis: [408.75, 363.75], leftFoot: [496, 507], rightFoot: [559, 501] } },
]);

function readingPose(actor: Actor, phase: ScriptPresentation['readingPhase']) {
  return {
    frame: READING_ART.frames[phase === 'reading' ? 1 : 0],
    scale: actorScale(actor) * CHARACTERS.enrico.adultHeight / REFERENCE_BODY_HEIGHT,
  };
}

export function readingSoles(actor: Actor, phase: ScriptPresentation['readingPhase']) {
  const { frame, scale } = readingPose(actor, phase);
  const { pelvis, leftFoot, rightFoot } = frame.pins;
  return [leftFoot!, rightFoot!].map(foot => ({
    x: READING_BENCH.seat.x + (foot.x - pelvis!.x) * scale,
    y: READING_BENCH.seat.y + (foot.y - pelvis!.y) * scale,
  }));
}

/** One complete illustrated city-clothes reading body, registered to the same
 * logical seat and source density as the other seated illustrations. */
export function drawReadingCharacter(c: CanvasRenderingContext2D, assets: Assets,
  game: Game, actor: Actor): boolean {
  if (game.scriptPresentation.effects.book !== 'in-use' || actor.id !== 'enrico') return false;
  const image = assets.enricoReading;
  if (!image) return false;
  const { frame, scale } = readingPose(actor, game.scriptPresentation.readingPhase);
  drawRegisteredPose(c, image, frame, READING_BENCH.seat, frame.pins.pelvis!, scale);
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
