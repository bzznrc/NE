import type { Actor, Assets } from '../core/types';
import type { Game } from '../core/Game';
import { actorScale } from './Actor';

/** Complete static bodies for V2's brief ice-cream pause. The illustrated
 * fingers wrap each cone; no separate cone, wrist or arm is composited. */
export const ICECREAM_ART = {
  asset: 'icecreamHolding', sourceToLogical: 208 / 464,
  poses: {
    nur: { x: 0, floorX: 115 },
    enrico: { x: 200, floorX: 104 },
  },
  width: 200, height: 512, floorY: 504.5,
} as const;

export function drawIcecreamCharacter(c: CanvasRenderingContext2D, assets: Assets,
  game: Game, actor: Actor): boolean {
  if (game.location.id !== 'toya-farm' || !game.scriptPresentation.icecream) return false;
  const image = assets[ICECREAM_ART.asset];
  if (!image) throw new Error('Missing complete ice-cream poses.');
  const pose = ICECREAM_ART.poses[actor.id];
  const scale = actorScale(actor) * ICECREAM_ART.sourceToLogical;
  c.save(); c.translate(actor.x, actor.y);
  c.scale(actor.direction === 'left' ? -scale : scale, scale);
  c.imageSmoothingEnabled = false;
  c.drawImage(image, pose.x, 0, ICECREAM_ART.width, ICECREAM_ART.height,
    -pose.floorX, -ICECREAM_ART.floorY, ICECREAM_ART.width, ICECREAM_ART.height);
  c.restore();
  return true;
}
