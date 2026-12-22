import type { Actor, Assets, Point } from '../core/types';
import { drawCharacter, type Protagonist } from './CharacterAppearance';
import { actorScale, followPath } from './Actor';
import { ATLAS_SCALE, NUR_ATLAS_HEIGHT, uprightFromHead } from './castProportions';

/** Complete dedicated gaming bodies: controllers, thumbs and curled fingers
 * belong to each illustration. Fixed source registration never fits or assembles
 * individual limbs, clothing, hands or props at runtime. */
export const COUCH_GAMING_ART = {
  asset: 'couchGaming',
  // Both couch sheets were drawn together at the same density. Nur's
  // crown-to-chin measure registers the complete pair, including their props.
  sourceToLogical: NUR_ATLAS_HEIGHT / uprightFromHead(240),
  poses: {
    nur: { source: { x: 0, y: 0, w: 600, h: 887 }, seat: { x: 226, y: 636 } },
    enrico: { source: { x: 600, y: 0, w: 590, h: 887 }, seat: { x: 798, y: 642 } },
  },
} as const;

export function drawCouchCharacter(c: CanvasRenderingContext2D, assets: Assets,
  who: Protagonist, seat: Point, floorScale: number): void {
  const image = assets[COUCH_GAMING_ART.asset];
  if (!image) return;
  const pose = COUCH_GAMING_ART.poses[who], frame = pose.source;
  const scale = floorScale * COUCH_GAMING_ART.sourceToLogical * ATLAS_SCALE[who];
  c.save(); c.translate(seat.x, seat.y); c.scale(scale, scale);
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.drawImage(image, frame.x, frame.y, frame.w, frame.h,
    frame.x - pose.seat.x, frame.y - pose.seat.y, frame.w, frame.h);
  c.restore();
}
export const VONDER_COOP_SEATS = [
  { who: 'nur', x: 850, y: 650 },
  { who: 'enrico', x: 1070, y: 635 },
] as const;

// A short authored path skirts the front of the blue sofa. The last points
// are on the ordinary navigation floor; both actors keep their actual feet there.
const departure = {
  nur: { delay: 0, feet: { x: 850, y: 763 }, path: [{ x: 755, y: 804 }, { x: 650, y: 826 }, { x: 469, y: 840 }] },
  enrico: { delay: 180, feet: { x: 1032, y: 748 }, path: [{ x: 905, y: 768 }, { x: 752, y: 801 }, { x: 617, y: 790 }] },
} as const;
const STAND_MS = 1420;
export const startsStanding = (who: Protagonist) => STAND_MS + departure[who].delay;
function ease(n: number): number {
  const t = Math.max(0, Math.min(1, n));
  return t * t * (3 - 2 * t);
}

/** The real floor actors take over as they plant their shoes and push upright. */
export function leaveCouch(actor: Actor, beforeMs: number, nowMs: number, dt: number): boolean {
  const cue = startsStanding(actor.id), step = departure[actor.id];
  if (nowMs < cue) return false;
  if (beforeMs < cue) {
    actor.x = step.feet.x; actor.y = step.feet.y; actor.direction = 'left'; actor.pose = 'idle';
    actor.path = step.path.map(point => ({ ...point }));
    actor.walkDistance = 0;
  }
  if (nowMs < cue + 330) return false;
  return followPath(actor, dt);
}

const palms = {
  nur: { source: [0,0,494,872], palm: [486,210], seat: [147,650], away: -.19 },
  enrico: { source: [494,0,481,872], palm: [502,210], seat: [833,652], away: .19 },
} as const;

/** The two authored palm edges meet for a beat, with both bodies turning
 * around their cushion contacts. All source coordinates are on the packed sheet. */
export function drawCouchVictory(c: CanvasRenderingContext2D, assets: Assets,
  actor: Actor, seat: Point, floorScale: number, ms: number): void {
  const who = actor.id, mark = departure[who], cue = startsStanding(who);
  if (ms < 910) {
    const pose = palms[who], scale = floorScale * COUCH_GAMING_ART.sourceToLogical * ATLAS_SCALE[who];
    const [sx, sy, sw, sh] = pose.source, [px, py] = pose.palm, [cx, cy] = pose.seat;
    const gap = 1 - ease((ms - 120) / 340) + .75 * ease((ms - 710) / 200);
    c.save(); c.translate(960 - (px - cx) * scale, 477 - (py - cy) * scale);
    c.rotate(pose.away * gap); c.scale(scale, scale); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    c.drawImage(assets.couchHighFive, sx, sy, sw, sh, sx - cx, sy - cy, sw, sh);
    c.restore();
  } else if (ms < cue) {
    const push = ease((ms - 950 - mark.delay) / (STAND_MS - 950));
    c.save(); c.translate(seat.x - 16 * push, seat.y + 7 * push); c.rotate(-.08 * push);
    drawCharacter(c, assets, { who, outfit: 'everyday', frame: 9, x: 0, y: 0, scale: floorScale, direction: 'left', contact: 'seat' });
    c.restore();
  } else {
    const standing = ease((ms - cue) / 330);
    c.save(); c.translate(actor.x, actor.y); c.rotate(-.12 * (1 - standing));
    drawCharacter(c, assets, { who, outfit: 'everyday', frame: 0, x: 0, y: 0, scale: actorScale(actor), direction: 'left' });
    c.restore();
  }
}
