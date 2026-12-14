import { CHARACTERS, type Protagonist } from '../actors/CharacterAppearance';
import type { Direction, Point } from '../core/types';
import { contactScale } from '../systems/SceneScale';

const jumpBufferMs = 90, ledgeGraceMs = 65;
const gravity = 1200, jumpSpeed = 450, runSpeed = 245, acceleration = 1800;
const liftSpeed = 76;
const ground = { x: 0, y: 500, width: 660, height: 60, kind: 'ground' } as const;
const ledge = { x: 400, y: 385, width: 230, height: 22, kind: 'ledge' } as const;
const landing = { x: 708, y: 315, width: 292, height: 245, kind: 'exit' } as const;
const lift = { x: 305, y: ground.y, width: 76, height: 18, kind: 'lift' } as const;
const switchPosition = { x: 562, y: ledge.y };
const exit = { x: 925, y: landing.y, width: 55, height: 65 };

export const vonderControls = [
  { id: 'nur', name: 'Nur', left: 'a', right: 'd', jump: 'w', moveLegend: 'A / D', jumpLegend: 'W' },
  { id: 'enrico', name: 'Enrico', left: 'arrowleft', right: 'arrowright', jump: 'arrowup', moveLegend: '← / →', jumpLegend: '↑' },
] as const;

const boardCalibration = {
  far: { feetY: landing.y, adultHeight: 42 },
  near: { feetY: ground.y, adultHeight: 42 },
  reference: 'The television level is a flat side view with fixed-height actors.',
};
export const vonderCharacterScale = contactScale(ground.y, boardCalibration);

export interface PlatformPlayer extends Point {
  id: Protagonist;
  vx: number;
  vy: number;
  width: number;
  height: number;
  grounded: boolean;
  standingOn: number | null;
  atExit: boolean;
  direction: Direction;
  walkDistance: number;
  landing?: Point & { atMs: number };
}
export interface PlatformSurface extends Point {
  width: number;
  height: number;
  kind: 'ground' | 'ledge' | 'lift' | 'exit';
}
export interface PlatformerSnapshot {
  width: number;
  height: number;
  players: readonly [PlatformPlayer, PlatformPlayer];
  platforms: readonly PlatformSurface[];
  switch: Point & { active: boolean };
  exit: typeof exit;
  lift: number;
  checkpoint: boolean;
}

const overlap = (player: PlatformPlayer, surface: PlatformSurface) =>
  player.x + 14 > surface.x && player.x - 14 < surface.x + surface.width;

function player(index: number, checkpoint: boolean): PlatformPlayer {
  const { id } = vonderControls[index];
  return {
    id, x: checkpoint ? 425 + index * 55 : 190 + index * 70, y: checkpoint ? ledge.y : ground.y,
    vx: 0, vy: 0, width: 30, height: CHARACTERS[id].adultHeight * vonderCharacterScale,
    grounded: true, standingOn: null, atExit: false, direction: 'right', walkDistance: 0,
  };
}

/** A flat local-cooperative puzzle. The level topology supplies all collision
 * surfaces and the corresponding on-screen geometry. */
export class VonderPlatformer {
  private players: [PlatformPlayer, PlatformPlayer] = [player(0, false), player(1, false)];
  private readonly jumps = vonderControls.map(() => ({ queuedUntil: -Infinity, supportedUntil: -Infinity }));
  private liftY: number = lift.y;
  private switchActive = false;
  private switchAwarded = false;
  private checkpoint = false;

  private surfaces(): readonly PlatformSurface[] {
    return [ground, ledge, { ...lift, y: this.liftY }, landing];
  }

  get progress(): number {
    const least = Math.min(this.players[0].x, this.players[1].x);
    return Math.max(0, Math.min(1, (least - 190) / (exit.x - 190)));
  }

  get liftActive(): boolean { return this.switchActive; }

  clearJumps(): void {
    for (const jump of this.jumps) { jump.queuedUntil = -Infinity; jump.supportedUntil = -Infinity; }
  }

  queueJump(index: number, now: number): void {
    this.jumps[index].queuedUntil = now + jumpBufferMs;
    this.tryJump(index, now);
  }

  private tryJump(index: number, now: number): void {
    const p = this.players[index], jump = this.jumps[index];
    if (jump.queuedUntil < now || (!p.grounded && jump.supportedUntil < now)) return;
    jump.queuedUntil = -Infinity; jump.supportedUntil = -Infinity;
    p.vy = -jumpSpeed; p.grounded = false; p.standingOn = null; p.atExit = false;
  }

  resetAfterFall(): void {
    this.players = [player(0, this.checkpoint), player(1, this.checkpoint)];
    this.liftY = this.checkpoint ? ledge.y : lift.y;
    this.switchActive = this.checkpoint;
    this.clearJumps();
  }

  step(dt: number, now: number, axes: readonly [number, number]): 'switch' | 'fall' | 'finish' | undefined {
    const oldLift = this.liftY;
    if (this.switchActive) {
      const aboard = this.players.some(p => p.grounded && p.y === oldLift && overlap(p, lift));
      const remaining = (aboard ? ledge.y : ground.y) - oldLift;
      this.liftY += Math.sign(remaining) * Math.min(Math.abs(remaining), liftSpeed * dt);
    }
    const surfaces = this.surfaces();
    const before = this.players.map(p => ({ x: p.x, y: p.y, grounded: p.grounded, standingOn: p.standingOn }));
    this.players.forEach((p, index) => {
      const input = axes[index];
      p.vx += Math.max(-acceleration * dt, Math.min(acceleration * dt, input * runSpeed - p.vx));
      const nextX = p.x + p.vx * dt;
      p.x = this.boundX(nextX);
      if (p.x !== nextX) p.vx = 0;
      if (Math.abs(p.vx) > 4) p.direction = p.vx < 0 ? 'left' : 'right';
    });

    // Resolve the lower player first so either role sees their partner's
    // current position. A rider inherits the supporting player's translation.
    const order = before[0].y >= before[1].y ? [0, 1] : [1, 0];
    for (const index of order) {
      const p = this.players[index], prior = before[index];
      const other = this.players[1 - index];
      const stride = Math.abs(p.x - prior.x);
      let fromY = prior.y;
      if (prior.standingOn !== null) {
        const previousBase = before[prior.standingOn];
        p.x = this.boundX(p.x + other.x - previousBase.x);
        if (Math.abs(p.x - other.x) < 27) fromY += other.y - previousBase.y;
      }
      if (prior.grounded && prior.standingOn === null && prior.y === oldLift && overlap(p, lift)) {
        fromY += this.liftY - oldLift;
      }
      p.vy += gravity * dt;
      const nextY = fromY + p.vy * dt;
      p.y = nextY; p.grounded = false; p.standingOn = null;
      if (p.vy >= 0) {
        for (const surface of surfaces) {
          if (fromY <= surface.y + 2 && p.y >= surface.y && overlap(p, surface)) {
            p.y = surface.y; p.grounded = true;
          }
        }
        const head = other.y - other.height;
        const withinReach = Math.abs(p.x - other.x) < 27;
        const onHead = fromY <= head + 2 && p.y >= head;
        const stillRiding = prior.standingOn === 1 - index && !p.grounded && Math.abs(nextY - head) < 3;
        if (withinReach && (other.grounded && onHead || stillRiding)) {
          p.y = head; p.grounded = true; p.standingOn = 1 - index;
        }
      }
      if (p.grounded) {
        if (!prior.grounded && p.standingOn === null && p.vy > 140) p.landing = { x: p.x, y: p.y, atMs: now };
        p.vy = 0;
        p.walkDistance += stride * .65;
        this.jumps[index].supportedUntil = now + ledgeGraceMs;
      }
      p.atExit = p.x >= exit.x && p.y === exit.y && p.grounded;
    }

    const switched = !this.switchActive && this.players.some(p =>
      p.grounded && p.y === switchPosition.y && Math.abs(p.x - switchPosition.x) < 34);
    if (switched) this.switchActive = true;
    if (this.switchActive && this.players.every(p => p.grounded && p.y <= ledge.y)) this.checkpoint = true;
    for (const index of order) this.tryJump(index, now);
    if (this.players.some(p => p.y > 650)) return 'fall';
    if (this.players.every(p => p.atExit)) return 'finish';
    if (switched && !this.switchAwarded) {
      this.switchAwarded = true;
      return 'switch';
    }
  }

  private boundX(x: number): number { return Math.max(15, Math.min(985, x)); }

  snapshot(): PlatformerSnapshot {
    const copy = (p: PlatformPlayer) => ({ ...p, landing: p.landing && { ...p.landing } });
    return {
      width: 1000, height: 560, players: [copy(this.players[0]), copy(this.players[1])],
      platforms: this.surfaces().map(surface => ({ ...surface })),
      switch: { ...switchPosition, active: this.switchActive }, exit: { ...exit },
      lift: this.liftY, checkpoint: this.checkpoint,
    };
  }
}
