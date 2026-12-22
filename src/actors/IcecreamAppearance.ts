import type { Actor, Assets } from '../core/types';
import type { Game } from '../core/Game';
import { actorScale } from './Actor';
import { CHARACTERS } from './CharacterAppearance';

/** Complete static bodies for the ice-cream pause. The naturally wrapped
 * fingers and each cone share their original artwork. */
export const ICECREAM_ART = {
  asset: 'icecreamHolding',
  poses: {
    nur: { x: 0, floorX: 104, bodyHeight: 452, soles: [[64, 499], [142, 497]] },
    enrico: { x: 200, floorX: 102, bodyHeight: 480, soles: [[61, 499], [141, 498]] },
  },
  width: 200, height: 512, floorY: 499,
} as const;

function icecreamPose(actor: Actor) {
  const pose = ICECREAM_ART.poses[actor.id];
  const scale = actorScale(actor) * CHARACTERS[actor.id].adultHeight / pose.bodyHeight;
  const scaleX = actor.direction === 'left' ? -scale : scale;
  return { pose, scale, scaleX };
}

export function icecreamSoles(actor: Actor) {
  const { pose, scale, scaleX } = icecreamPose(actor);
  return pose.soles.map(([x, y]) => ({
    x: actor.x + (x - pose.floorX) * scaleX,
    y: actor.y + (y - ICECREAM_ART.floorY) * scale,
  }));
}

export function drawIcecreamCharacter(c: CanvasRenderingContext2D, assets: Assets,
  game: Game, actor: Actor): boolean {
  if (game.scriptPresentation.effects.icecream !== 'in-use') return false;
  const image = assets[ICECREAM_ART.asset];
  if (!image) throw new Error('Missing complete ice-cream poses.');
  const { pose, scale, scaleX } = icecreamPose(actor);
  c.save(); c.translate(actor.x, actor.y);
  c.scale(scaleX, scale);
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.drawImage(image, pose.x, 0, ICECREAM_ART.width, ICECREAM_ART.height,
    -pose.floorX, -ICECREAM_ART.floorY, ICECREAM_ART.width, ICECREAM_ART.height);
  c.restore();
  return true;
}
