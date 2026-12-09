import type { Actor, Point } from '../core/types';
import { distance } from '../core/types';
import { contactScale, type SceneCalibration } from '../systems/SceneScale';
import { ATLAS_CELL_HEIGHT, ATLAS_CELL_WIDTH, ATLAS_FOOT_PIVOT_Y, ATLAS_PIVOT_X } from './atlasLayout';

export const CHARACTER_ART = {
  width: ATLAS_CELL_WIDTH, height: ATLAS_CELL_HEIGHT, pivotX: ATLAS_PIVOT_X, pivotY: ATLAS_FOOT_PIVOT_Y,
  idle: 0, firstWalk: 1, walkFrames: 8, seated: 9,
  distancePerFrame: 7,
} as const;

export function createActor(id: Actor['id'], point: Point): Actor {
  return { id, x: point.x, y: point.y, direction: 'right', pose: 'idle', path: [], walkDistance: 0, moving: false, speed: 154 };
}

export function face(actor: Actor, target: Point): void {
  const dx = target.x - actor.x, dy = target.y - actor.y;
  if (Math.abs(dx) > Math.max(.5, Math.abs(dy) * .25)) actor.direction = dx < 0 ? 'left' : 'right';
}

export function spriteFrame(actor: Pick<Actor, 'pose' | 'moving' | 'walkDistance'>): { col: number; row: number } {
  const col = actor.pose === 'sit' ? CHARACTER_ART.seated
    : actor.moving ? CHARACTER_ART.firstWalk + Math.floor(actor.walkDistance / CHARACTER_ART.distancePerFrame) % CHARACTER_ART.walkFrames
    : CHARACTER_ART.idle;
  return { col, row: 0 };
}

export function perspective(y: number, calibration?: SceneCalibration): number {
  return calibration ? contactScale(y, calibration) : 1;
}

export function actorScale(actor: Actor): number {
  if (!actor.calibration) return 1;
  const plane = actor.pose === 'sit' && actor.calibration.planes?.chair ? 'chair' : 'floor';
  return contactScale(actor.y, actor.calibration, plane);
}

/** Distance in canonical sprite units drives gait, including changes of depth. */
export function recordTravel(actor: Actor, previous: Point, _dt: number): void {
  const travelled = distance(previous, actor);
  actor.moving = travelled > .01;
  if (actor.moving) actor.walkDistance += travelled / perspective((previous.y + actor.y) / 2, actor.calibration);
}

export function followPath(actor: Actor, dt: number, canMove?: (point: Point, dx: number, dy: number) => Point): boolean {
  actor.moving = false;
  if (!actor.path.length) {
    if (actor.pose !== 'sit') actor.pose = 'idle';
    return true;
  }
  const target = actor.path[0], remaining = distance(actor, target);
  if (remaining < 3) {
    actor.x = target.x;
    actor.y = target.y;
    actor.path.shift();
    if (!actor.path.length && actor.pose !== 'sit') actor.pose = 'idle';
    return !actor.path.length;
  }
  face(actor, target);
  const step = Math.min(remaining, actor.speed * perspective(actor.y, actor.calibration) * dt);
  const dx = (target.x - actor.x) / remaining * step, dy = (target.y - actor.y) / remaining * step;
  const before = { x: actor.x, y: actor.y };
  const next = canMove ? canMove(actor, dx, dy) : { x: actor.x + dx, y: actor.y + dy };
  actor.x = next.x;
  actor.y = next.y;
  recordTravel(actor, before, dt);
  actor.pose = actor.moving ? 'walk' : 'idle';
  return false;
}
