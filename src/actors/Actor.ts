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
  return { id, x: point.x, y: point.y, direction: 'right', pose: 'idle', path: [], walkDistance: 0,
    moving: false, speed: 154, pace: 0, settleTime: 0 };
}

export function face(actor: Actor, target: Point): void {
  const dx = target.x - actor.x, dy = target.y - actor.y;
  if (Math.abs(dx) > Math.max(.5, Math.abs(dy) * .25)) actor.direction = dx < 0 ? 'left' : 'right';
}

export function spriteFrame(actor: Pick<Actor, 'pose' | 'moving' | 'walkDistance'> & { settleTime?: number }): { col: number; row: number } {
  const phase = Math.floor(actor.walkDistance / CHARACTER_ART.distancePerFrame) % CHARACTER_ART.walkFrames;
  const col = actor.pose === 'sit' ? CHARACTER_ART.seated
    : actor.moving ? CHARACTER_ART.firstWalk + phase
    : actor.settleTime && phase % 4 !== 0 ? CHARACTER_ART.firstWalk + (phase < 4 ? 1 : 5)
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
function recordTravel(actor: Actor, previous: Point): void {
  const travelled = distance(previous, actor);
  actor.moving = travelled > .01;
  if (actor.moving) {
    actor.walkDistance += travelled / perspective((previous.y + actor.y) / 2, actor.calibration);
    actor.settleTime = 0;
  }
}

type Slide = (point: Point, dx: number, dy: number) => Point;
const START_TIME = .12;
const BRAKE_TIME = .16;

/** Integrate the short push-off in body lengths so all floor depths feel alike. */
function stepBudget(actor: Actor, dt: number, targetPace: number): number {
  const start = actor.moving ? actor.pace : 0;
  const acceleration = actor.speed / (targetPace < start ? BRAKE_TIME : START_TIME);
  const ramp = Math.min(dt, Math.abs(targetPace - start) / acceleration);
  actor.pace = start + Math.sign(targetPace - start) * acceleration * ramp;
  return ((start + actor.pace) * .5 * ramp + actor.pace * (dt - ramp)) * actorScale(actor);
}

function step(actor: Actor, dx: number, dy: number, slide?: Slide): void {
  const before = { x: actor.x, y: actor.y };
  const next = slide ? slide(actor, dx, dy) : { x: actor.x + dx, y: actor.y + dy };
  actor.x = next.x;
  actor.y = next.y;
  recordTravel(actor, before);
  if (actor.moving) actor.pose = 'walk';
  else if (actor.pose !== 'sit') actor.pose = 'idle';
}

function rest(actor: Actor): void {
  // Pass through the existing half-stride drawing as the feet come together.
  // The footprint stays exactly at the keyboard release or path endpoint.
  if (actor.moving) actor.settleTime = .07;
  actor.moving = false;
  actor.pace = 0;
  if (actor.pose !== 'sit') actor.pose = 'idle';
}

export function walkDirection(actor: Actor, dx: number, dy: number, dt: number, slide: Slide): void {
  const facing = actor.direction;
  face(actor, { x: actor.x + dx, y: actor.y + dy });
  if (actor.direction !== facing) actor.pace = 0;
  const length = stepBudget(actor, dt, actor.speed) / Math.hypot(dx, dy);
  step(actor, dx * length, dy * length, slide);
}

export function followPath(actor: Actor, dt: number, slide?: Slide): boolean {
  if (!actor.path.length) { rest(actor); return true; }
  const remaining = distance(actor, actor.path[0]);
  // Limit speed only on the last approach. Carry the unused portion of the
  // frame through intermediate corners instead of flashing an idle drawing.
  const targetPace = actor.path.length === 1
    ? Math.min(actor.speed, Math.sqrt(2 * actor.speed / BRAKE_TIME * remaining / actorScale(actor)))
    : actor.speed;
  let budget = stepBudget(actor, dt, targetPace);
  while (actor.path.length) {
    const target = actor.path[0], gap = distance(actor, target);
    if (gap <= .01) { actor.path.shift(); continue; }
    if (budget <= 0) break;
    face(actor, target);
    const fraction = Math.min(1, budget / gap);
    step(actor, (target.x - actor.x) * fraction, (target.y - actor.y) * fraction, slide);
    if (fraction < 1 || distance(actor, target) > .01) break;
    actor.path.shift();
    budget -= gap;
  }
  if (!actor.path.length) rest(actor);
  return !actor.path.length;
}
