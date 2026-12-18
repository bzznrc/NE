import { LOGICAL_TO_PACKED } from './atlasLayout';

const footholds = [
  [633, 741], [635, 684], [651, 648], [647, 620], [628, 579],
  [677, 528], [696, 487], [652, 432], [693, 397],
] as const;
const STEP_MS = 840;
const LEAD_MS = 280;
export const CASTLE_ASCENT_MS = LEAD_MS + STEP_MS * (footholds.length - 1) + 390;
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Plant, reach, draw up a knee, then push onto the next part of the wall.
 * Turns alternate only at the two-handed plant shared by adjacent moves. */
export function castleAscentPose(ms: number) {
  const count = footholds.length - 1;
  const progress = Math.max(0, Math.min(count, (ms - LEAD_MS) / STEP_MS));
  const index = Math.min(count - 1, Math.floor(progress));
  const t = progress - index;
  const from = footholds[index], to = footholds[index + 1];
  const push = smooth(Math.max(0, Math.min(1, (t - .27) / .62)));
  const lift = Math.sin(Math.PI * push);
  const x = from[0] + (to[0] - from[0]) * push;
  const y = from[1] + (to[1] - from[1]) * push;
  const pose = t < .17 || t >= .84 ? 0 : t < .43 ? 1 : 2;
  const facing: 'left' | 'right' = index % 2 ? 'left' : 'right';
  return { x, y, takenIn: (footholds[0][1] - y) / (footholds[0][1] - footholds[count][1]), frame: LOGICAL_TO_PACKED.length + pose, facing,
    lean: (index % 2 ? -1 : 1) * .028 * lift, lift };
}
