import type { ActivityKind } from './types';
import type { Navigation } from '../systems/Navigation';

export interface ActivitySettings { kind: ActivityKind; title: string; instruction: string }

/** One useful wave shoulder, shared by the catch rule and its painted width. */
export const surfWave = { positionScale: 260, catchRadius: 42 / 260 } as const;

/** Controls describe the actual simulation. Story wording stays in the V2 YAML. */
export const activitySettings: Record<ActivityKind, ActivitySettings> = {
  platformer: { kind: 'platformer', title: 'Together to the exit',
    instruction: 'Nur: A/D + W to jump. Enrico: ←/→ + ↑ to jump. Jump on one another; reach the switch to raise the lift. Both reach the exit.' },
  climb: { kind: 'climb', title: 'Nur / on the wall',
    instruction: '1 / 2: hands · 3 / 4: feet. Arrows or click: reach. Space: release / grip. Keep three limbs on holds; bare wall slips. Enrico belays.' },
  canoe: { kind: 'canoe', title: 'A shared paddle',
    instruction: 'Enrico: A · Nur: L. Alternate A → L to build speed. Two presses in a row wobble; three capsize. Release between strokes.' },
  surf: { kind: 'surf', title: 'Nur / finding the wave',
    instruction: '←/→ or A/D: lean. ↑/↓ or W/S: position on the wave. Stay with the crest and keep your balance.' },
  windsurf: { kind: 'windsurf', title: 'Enrico / finding the wind',
    instruction: '←/→ or A/D: steer. ↑/↓ or W/S: trim the sail. Match the wind, follow the buoy and keep the board upright.' },
};

export const activityForScene: Readonly<Record<string, ActivityKind>> = {
  'vonder-apartment': 'platformer', 'castle-top-rope': 'climb', 'toya-lake': 'canoe',
};

export const coastParking: Record<'surf' | 'windsurf', { x: number; y: number }> = {
  surf: { x: 1465, y: 515 }, windsurf: { x: 900, y: 500 },
};

/** Existing water/floor contacts remain independent of activity display space. */
export const activityRoutes = {
  platformer: [{ x: 850, y: 780 }, { x: 850, y: 780 }],
  climb: [{ x: 851, y: 735 }, { x: 851, y: 470 }],
  canoe: [{ x: 657, y: 775 }, { x: 800, y: 732 }, { x: 1000, y: 704 }, { x: 1160, y: 730 }, { x: 1100, y: 780 }],
  surf: [{ x: 1100, y: 543 }, { x: 1160, y: 548 }, { x: 1280, y: 559 }, { x: 1360, y: 580 }, { x: 1240, y: 593 }],
  windsurf: [{ x: 1370, y: 501 }, { x: 1270, y: 512 }, { x: 1150, y: 518 }, { x: 1040, y: 531 }, { x: 1120, y: 543 }],
} as const;

export function routePoint(kind: ActivityKind, progress: number): { x: number; y: number } {
  const points = activityRoutes[kind];
  const offset = Math.max(0, Math.min(1, progress)) * (points.length - 1);
  const index = Math.min(points.length - 2, Math.floor(offset));
  const t = offset - index;
  return { x: points[index].x + (points[index + 1].x - points[index].x) * t,
    y: points[index].y + (points[index + 1].y - points[index].y) * t };
}

/** Player position/steering changes the actual board contact. Shorten only the
 * lateral displacement at the authored water boundary; never move onto sand. */
export function waterContactPoint(kind: 'surf' | 'windsurf', progress: number, control: number, nav: Navigation) {
  const base = routePoint(kind, progress);
  const dx = kind === 'surf' ? (control - .5) * 60 : 0;
  const dy = kind === 'windsurf' ? control * 22 : 0;
  const at = (fraction: number) => ({ x: base.x + dx * fraction, y: base.y + dy * fraction });
  if (nav.walkable(at(1))) return at(1);
  let low = 0, high = 1;
  for (let step = 0; step < 10; step++) {
    const middle = (low + high) / 2;
    if (nav.walkable(at(middle))) low = middle; else high = middle;
  }
  return at(low);
}
