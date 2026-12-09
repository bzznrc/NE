import type { ActivityKind } from './types';
import type { Navigation } from '../systems/Navigation';

export interface ActivitySettings {
  kind: ActivityKind;
  title: string;
  goal: string;
  controls: string;
  completion: string;
}

/** One useful wave shoulder, shared by the catch rule and its painted width. */
export const surfWave = { positionScale: 260, catchRadius: 42 / 260 } as const;
export const windsurfCourse = { headingTolerance: 1 / 4.5, trimTolerance: .13 } as const;

/** Controls describe the actual simulation. Story wording stays in the V2 YAML. */
export const activitySettings: Record<ActivityKind, ActivitySettings> = {
  platformer: { kind: 'platformer', title: 'It Takes Two',
    goal: 'Boost each other to the switch, then ride the lift and reach the door together.',
    controls: 'Nur  A / D move · W jump     Enrico  ← / → move · ↑ jump', completion: 'Both through' },
  climb: { kind: 'climb', title: 'Top rope',
    goal: 'Reach the finishing holds with both hands. Keep three limbs on holds as you climb.',
    controls: '1–4 or tap to select · Click or use arrows to reach · Space to grip or release', completion: 'Top reached' },
  canoe: { kind: 'canoe', title: 'A shared paddle',
    goal: 'Take turns paddling across Lake Toya. Two strokes on one side rock the boat, and three capsize it.',
    controls: 'Enrico  A     Nur  L     Alternate strokes to build speed', completion: 'Across the lake' },
  surf: { kind: 'surf', title: 'Ride the wave',
    goal: 'Catch the bright shoulder and ride it to the end of the break.',
    controls: '← / → lean · ↑ / ↓ shift along the wave · WASD also works', completion: 'Wave ridden' },
  windsurf: { kind: 'windsurf', title: 'Sail to the buoy',
    goal: 'Match the sail to the wind and steer toward the buoy.',
    controls: '← / → steer · ↑ / ↓ trim the sail · WASD also works', completion: 'Buoy reached' },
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
  canoe: [{ x: 657, y: 775 }, { x: 800, y: 732 }, { x: 940, y: 704 }, { x: 1035, y: 730 }, { x: 1100, y: 780 }],
  surf: [{ x: 1100, y: 543 }, { x: 1160, y: 548 }, { x: 1280, y: 559 }, { x: 1340, y: 580 }, { x: 1380, y: 593 }],
  windsurf: [{ x: 1370, y: 501 }, { x: 1270, y: 512 }, { x: 1180, y: 518 }, { x: 1140, y: 531 }, { x: 1120, y: 543 }],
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
