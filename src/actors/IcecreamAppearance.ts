import type { Actor, Assets } from '../core/types';
import type { Game } from '../core/Game';
import { actorScale } from './Actor';
import { CHARACTERS } from './CharacterAppearance';

/** Complete static bodies for V2's ice-cream pause. The naturally wrapped
 * fingers and each cone share their original artwork. */
export const ICECREAM_ART = {
  asset: 'icecreamHolding',
  poses: {
    nur: { x: 0, floorX: 112.5, bodyHeight: 459.5 },
    enrico: { x: 200, floorX: 105.5, bodyHeight: 476.5 },
  },
  width: 200, height: 512, floorY: 499,
} as const;

export function drawIcecreamCharacter(c: CanvasRenderingContext2D, assets: Assets,
  game: Game, actor: Actor): boolean {
  if (game.scriptPresentation.effects.icecream !== 'in-use') return false;
  const image = assets[ICECREAM_ART.asset];
  if (!image) throw new Error('Missing complete ice-cream poses.');
  const pose = ICECREAM_ART.poses[actor.id];
  const scale = actorScale(actor) * CHARACTERS[actor.id].adultHeight / pose.bodyHeight;
  c.save(); c.translate(actor.x, actor.y);
  c.scale(actor.direction === 'left' ? -scale : scale, scale);
  c.imageSmoothingEnabled = false;
  c.drawImage(image, pose.x, 0, ICECREAM_ART.width, ICECREAM_ART.height,
    -pose.floorX, -ICECREAM_ART.floorY, ICECREAM_ART.width, ICECREAM_ART.height);
  c.restore();
  return true;
}
