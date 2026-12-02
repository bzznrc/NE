import type { Assets, Point } from '../core/types';
import type { Protagonist } from './CharacterAppearance';

/** Complete dedicated gaming bodies: controllers, thumbs and curled fingers
 * belong to each illustration. Fixed source registration never fits or assembles
 * individual limbs, clothing, hands or props at runtime. */
export const COUCH_GAMING_ART = {
  asset: 'couchGaming',
  sourceToLogical: .24,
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
  const scale = floorScale * COUCH_GAMING_ART.sourceToLogical;
  c.save(); c.translate(seat.x, seat.y); c.scale(scale, scale);
  c.imageSmoothingEnabled = false;
  c.drawImage(image, frame.x, frame.y, frame.w, frame.h,
    frame.x - pose.seat.x, frame.y - pose.seat.y, frame.w, frame.h);
  c.restore();
}
