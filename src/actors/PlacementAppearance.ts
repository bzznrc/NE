import type { Actor, Assets, Point, ScriptPresentation } from '../core/types';
import { actorScale } from './Actor';
import { CHARACTERS } from './CharacterAppearance';
import { definePoseSheet } from './supportingArt';

/** Complete reaching bodies; the same source scale is used for each pose pair.
 * Feet and palms are measured, never inferred from the changing visible bounds. */
const bodies = {
  nur: definePoseSheet('placementCast', 'left', 700, [
    { crop: [190, 45, 470, 695], pins: { feet: [362, 686], tool: [260, 435], head: [288, 157] } },
    { crop: [610, 90, 975, 695], pins: { feet: [862, 686], tool: [691, 465], head: [761, 207] } },
  ]),
  enrico: definePoseSheet('placementCast', 'left', 700, [
    { crop: [1170, 55, 1468, 695], pins: { feet: [1357, 686], tool: [1255, 435], head: [1275, 158] } },
    { crop: [1607, 105, 2001, 695], pins: { feet: [1888, 686], tool: [1702, 473], head: [1766, 212] } },
  ]),
};
type Placement = ScriptPresentation['placement'];

function pose(actor: Actor, placement: Placement) {
  const art = bodies[actor.id];
  const frame = art.frames[placement.elapsedMs < placement.durationMs * .5 ? 0 : 1];
  return { art, frame, scale: actorScale(actor) * CHARACTERS[actor.id].adultHeight / 208 };
}

export function placementHand(actor: Actor, placement: Placement): Point {
  const { frame, scale } = pose(actor, placement);
  const palm = frame.pins.tool!, feet = frame.pins.feet!;
  return { x: actor.x + (palm.x - feet.x) * scale, y: actor.y + (palm.y - feet.y) * scale };
}

export function drawPlacementCharacter(c: CanvasRenderingContext2D, assets: Assets,
  actor: Actor, placement: Placement): boolean {
  if (placement.phase !== 'placing' || placement.actor !== actor.id) return false;
  const { art, frame, scale } = pose(actor, placement), image = assets[art.asset];
  if (!image) return false;
  const feet = frame.pins.feet!;
  c.save(); c.translate(actor.x, actor.y); c.scale(scale, scale);
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.drawImage(image, frame.source.x, frame.source.y, frame.source.w, frame.source.h,
    -feet.x, -feet.y, frame.width, frame.height);
  c.restore(); return true;
}

export function placementPoseSnapshot(actor: Actor, placement: Placement) {
  const { frame, scale } = pose(actor, placement);
  return { active: placement.phase === 'placing' && placement.actor === actor.id,
    frame: frame.column, hand: placementHand(actor, placement), feet: { x: actor.x, y: actor.y }, scale,
    source: { ...frame.source } };
}

export const placementAssets = { placementCast: 'assets/characters/placement.png' };
