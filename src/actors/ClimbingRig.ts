import type { Assets } from '../core/types';
import { CHARACTERS, type Protagonist } from './CharacterAppearance';

/** Dedicated rear-view drawings, each containing one complete climber. Raster
 * density is separate from logical body size and the shared wall calibration. */
export const CLIMB_ATLAS = {
  columns: 4,
  rows: 2,
  frames: 8,
  width: 176,
  height: 256,
  pivotX: 88,
  pivotY: 246,
  referenceHeight: 208,
} as const;

export interface ClimberPose {
  who: Protagonist;
  x: number;
  /** The same foot-equivalent reference used by the fixed-depth wall plane. */
  y: number;
  scale: number;
  frame: number;
}

/** Draw the authored body once. Never assemble, rotate or stretch individual
 * limbs, mirror the rear view, or blend two poses into duplicated hands/feet. */
export function drawClimber(c: CanvasRenderingContext2D, assets: Assets, pose: ClimberPose): void {
  const image = assets[`${pose.who}-climb-rear`];
  if (!image) return;
  const atlas = CLIMB_ATLAS;
  const frame = Number.isFinite(pose.frame)
    ? Math.max(0, Math.min(atlas.frames - 1, Math.floor(pose.frame))) : 0;
  const sourceWidth = image.width / atlas.columns;
  const sourceHeight = image.height / atlas.rows;
  const bodyScale = pose.scale * CHARACTERS[pose.who].adultHeight / atlas.referenceHeight;

  c.save();
  c.globalAlpha = 1;
  c.translate(pose.x, pose.y);
  c.scale(bodyScale, bodyScale);
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.drawImage(image,
    frame % atlas.columns * sourceWidth, Math.floor(frame / atlas.columns) * sourceHeight,
    sourceWidth, sourceHeight,
    -atlas.pivotX, -atlas.pivotY, atlas.width, atlas.height);
  c.restore();
}
