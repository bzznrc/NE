import type { ActivityKind, CueKey, TimingCue, TimingSettings } from './TimingController';

const cueCount = 40;
const directionPattern: readonly CueKey[] = ['left', 'up', 'right', 'down', 'up', 'left', 'down', 'right',
  'left', 'down', 'right', 'up', 'right', 'left', 'up', 'down'];

function fourWayCues(intervalMs: number, count = cueCount): TimingCue[] {
  return Array.from({ length: count }, (_, index) => ({
    atMs: 1700 + index * intervalMs,
    key: directionPattern[index % directionPattern.length],
  }));
}

const shared = {
  greatWindowMs: 85,
  goodWindowMs: 180,
  minimumPressGapMs: 180,
  // Includes the existing small combo bonus: a perfect run reaches its last
  // contact on the final cue rather than finishing the route halfway through.
  greatImpulse: 1 / 45.25,
  goodImpulse: .8 / 45.25,
  assistImpulse: 1 / 45.25,
  flowGain: .2,
  flowLoss: .15,
  comboProgressBonus: .035,
  wrongKeyPenalty: 150,
  missedCuePenalty: 100,
  offbeatPenalty: 60,
};

/** Short introductions, not final narrative pacing. No content is dexterity gated. */
export const activitySettings: Record<ActivityKind, TimingSettings> = {
  climb: {
    ...shared, kind: 'climb', title: 'A little further, together',
    // Every accepted cue reaches exactly one authored hold. Timing quality
    // changes reach speed and points, never a half-hold resting position.
    greatImpulse: 1 / cueCount, goodImpulse: 1 / cueCount, assistImpulse: 1 / cueCount,
    comboProgressBonus: 0,
    instruction: 'Use all four arrows or WASD as each cue meets the marker.',
    cues: fourWayCues(700),
  },
  canoe: {
    ...shared, kind: 'canoe', title: 'A shared paddle',
    instruction: 'Four directions, one shared rhythm. Each timed cue carries the canoe.',
    // A brief, still gentle quickening remembers the harmless bee interruption.
    cues: fourWayCues(720).map((cue, index) => ({ ...cue, atMs: cue.atMs - Math.max(0, Math.min(index - 16, 4)) * 50 })),
  },
  surf: {
    ...shared, kind: 'surf', title: 'Nur / finding the wave',
    instruction: 'A small weight shift with each arrow sustains the ride.',
    cues: fourWayCues(650),
  },
  windsurf: {
    ...shared, kind: 'windsurf', title: 'Enrico / finding the wind',
    instruction: 'Follow all four arrows to trim the sail and keep the rig moving.',
    cues: fourWayCues(740),
  },
};

export const activityForScene: Readonly<Record<string, ActivityKind>> = {
  'castle-top-rope': 'climb',
  'toya-lake': 'canoe',
};

/** The inactive rider waits away from the other board's authored route. These
 * are water-plane contacts, validated against the same bounded coast polygon. */
export const coastParking: Record<'surf' | 'windsurf', { x: number; y: number }> = {
  surf: { x: 1465, y: 515 },
  windsurf: { x: 900, y: 500 },
};

/** Contact paths are authored on clear planes, independent of registry order.
 * Progress advances the contact, and renderers ease toward it without stretching. */
export const activityRoutes = {
  climb: [
    { x: 851, y: 735 }, { x: 849, y: 705 }, { x: 855, y: 675 },
    { x: 849, y: 645 }, { x: 855, y: 612 }, { x: 851, y: 581 },
  ],
  canoe: [
    { x: 657, y: 775 }, { x: 800, y: 732 }, { x: 1000, y: 704 },
    { x: 1160, y: 730 }, { x: 1100, y: 780 },
  ],
  surf: [
    { x: 1100, y: 543 }, { x: 1160, y: 548 }, { x: 1280, y: 559 },
    { x: 1360, y: 580 }, { x: 1240, y: 593 },
  ],
  windsurf: [
    { x: 1370, y: 501 }, { x: 1270, y: 512 }, { x: 1150, y: 518 },
    { x: 1040, y: 531 }, { x: 1120, y: 543 },
  ],
} as const;

export function routePoint(kind: ActivityKind, progress: number): { x: number; y: number } {
  const points = activityRoutes[kind];
  const offset = Math.max(0, Math.min(1, progress)) * (points.length - 1);
  const index = Math.min(points.length - 2, Math.floor(offset));
  const t = offset - index;
  return {
    x: points[index].x + (points[index + 1].x - points[index].x) * t,
    y: points[index].y + (points[index + 1].y - points[index].y) * t,
  };
}
