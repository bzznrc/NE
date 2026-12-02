import type { Assets, Point, Rect } from '../core/types';
import type { Game } from '../core/Game';
import { inRect } from '../core/types';
import type { GameplaySnapshot } from '../activities/GameplayController';
import { interfaceTokens, uiText, uiLink, uiMarker, uiFade, uiLines, uiSize } from '../ui/tokens';
import { activityContactScale } from '../content/scaleProfiles';
import { climbingRenderBody, paintContactClimber, climbWallPoint, CLIMB_PLANE, type ClimbingBody } from '../actors/ContactClimber';
export { climbWallPoint } from '../actors/ContactClimber';
import { enricoBelayArt } from '../actors/supportingArt';
import { CHARACTERS } from '../actors/CharacterAppearance';
import { CLIMB_HOLDS } from '../activities/climbingHolds';

/** Fixed native crop of the existing hall. Contacts share this world plane. */
export const CLIMB_WALL = { asset: 'castleHall', x: 411, y: 330, width: 880, height: 495 } as const;
export const CLIMB_VIEW = { zoom: 1.9, centerX: 836, centerY: 470.5 } as const;

export type ActivityAction = 'start' | 'retry' | 'assist' | 'skip' | 'exit';
export const ACTIVITY_UI = {
  start: { x: 586, y: 796, w: 500, h: 84 },
  retry: { x: 690, y: 888, w: 130, h: 38 },
  assist: { x: 548, y: 888, w: 130, h: 38 },
  skip: { x: 832, y: 888, w: 130, h: 38 },
  exit: { x: 852, y: 888, w: 160, h: 38 },
} satisfies Record<ActivityAction, Rect>;

function visibleActions(game: Game): ActivityAction[] {
  if (game.activityReturning) return [];
  if (!game.timing) return game.availableActivity ? ['start'] : [];
  return game.timing.phase === 'practice' ? ['start', 'exit'] : ['retry', 'exit'];
}

export function activityActionAt(game: Game, point: Point): ActivityAction | null {
  if (game.state.mode !== 'world') return null;
  return visibleActions(game).find(action => inRect(point, ACTIVITY_UI[action])) ?? null;
}

/** Screen hits and drawn holds use the same camera and normalization. */
export function activityPointer(game: Game, point: Point): boolean {
  if (game.state.mode !== 'world' || game.timing?.settings.kind !== 'climb') return false;
  const world = {
    x: (point.x - CLIMB_VIEW.centerX) / CLIMB_VIEW.zoom + CLIMB_WALL.x + CLIMB_WALL.width / 2,
    y: (point.y - CLIMB_VIEW.centerY) / CLIMB_VIEW.zoom + CLIMB_WALL.y + CLIMB_WALL.height / 2,
  };
  game.timing.pointer({ x: (world.x - CLIMB_PLANE.x) / CLIMB_PLANE.width,
    y: (world.y - CLIMB_PLANE.y) / CLIMB_PLANE.height }, game.currentTimeMs);
  return true;
}

const titles = {
  platformer: 'Two players, one exit', climb: 'Nur · top rope', canoe: 'A shared paddle',
  surf: 'Nur · surfing', windsurf: 'Enrico · windsurfing',
};
const controls = {
  platformer: 'Nur: A / D to move, W to jump     Enrico: ← / → to move, ↑ to jump',
  climb: '1 / 2 hands · 3 / 4 feet     Arrows: reach a hold     Space: release / grip',
  canoe: 'Enrico: A     Nur: L     Alternate strokes · three in a row capsizes',
  surf: '← / → lean     ↑ / ↓ shift along the wave     Stay in the bright section',
  windsurf: '← / → steer     ↑ / ↓ trim the sail     Follow the wind to the buoy',
};

/** Physical state drives each presentation; there is no abstract timing lane. */
export class ActivityStage {
  private climberCanvas: HTMLCanvasElement | null = null;
  constructor(private c: CanvasRenderingContext2D, private assets: Assets, private game: Game) {}

  get activeClimbing(): boolean { return this.game.state.mode === 'world' && this.game.timing?.settings.kind === 'climb'; }

  applyCamera(): void {
    if (!this.activeClimbing) return;
    this.c.translate(CLIMB_VIEW.centerX, CLIMB_VIEW.centerY);
    this.c.scale(CLIMB_VIEW.zoom, CLIMB_VIEW.zoom);
    this.c.translate(-(CLIMB_WALL.x + CLIMB_WALL.width / 2), -(CLIMB_WALL.y + CLIMB_WALL.height / 2));
  }

  background(): boolean {
    if (!this.activeClimbing) return false;
    const image = this.assets[CLIMB_WALL.asset];
    if (!image) return false;
    // Both views sample one master, so wall panels, ropes and holds cannot drift
    // when the camera enters the activity. No duplicate zoom texture is loaded.
    this.c.drawImage(image, CLIMB_WALL.x, CLIMB_WALL.y, CLIMB_WALL.width, CLIMB_WALL.height,
      CLIMB_WALL.x, CLIMB_WALL.y, CLIMB_WALL.width, CLIMB_WALL.height);
    this.c.fillStyle = 'rgba(25,33,38,.22)';
    this.c.fillRect(CLIMB_WALL.x, CLIMB_WALL.y, CLIMB_WALL.width, CLIMB_WALL.height);
    return true;
  }

  world(): void {
    const state = this.game.timing?.snapshot();
    if (!state || this.game.state.mode !== 'world') return;
    if (state.platformer) this.platformer(state);
    if (state.climb) this.climbing(state);
  }

  /** Permanent wall contacts sit behind the cast in the ordinary room too. */
  scenery(): void {
    if (this.game.location.id === 'castle-top-rope' && !this.activeClimbing) this.drawHolds(CLIMB_HOLDS);
  }

  private drawHolds(holds: typeof CLIMB_HOLDS, occupiedHolds: readonly number[] = []): void {
    const c = this.c;
    c.save(); c.lineJoin = 'round';
    for (const hold of holds) {
      const p = climbWallPoint(hold), occupied = occupiedHolds.includes(hold.id);
      c.fillStyle = occupied ? '#caa875' : '#718985';
      c.strokeStyle = '#46565a'; c.lineWidth = 1.1;
      c.beginPath(); c.moveTo(p.x - 6, p.y + 2); c.lineTo(p.x - 4, p.y - 3);
      c.lineTo(p.x + 2, p.y - 5); c.lineTo(p.x + 7, p.y); c.lineTo(p.x + 4, p.y + 4); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = occupied ? '#efcf9b' : '#9eb1aa'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(p.x - 3, p.y - 2); c.lineTo(p.x + 2, p.y - 3); c.stroke();
    }
    c.restore();
  }

  private climbing(state: GameplaySnapshot): void {
    const s = state.climb;
    if (!s) return;
    const c = this.c;
    const scale = activityContactScale(this.game.location.id, 'wall', 0);
    const body = climbingRenderBody(s, scale);
    const anchor = { x: 894, y: 342 }, harness = { x: body.pelvis.x, y: body.pelvis.y - 2 * scale };
    const belayer = { x: 1152, y: 794 }, belay = this.belayGeometry(belayer);
    c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
    this.drawHolds(s.holds, s.limbs.flatMap(limb => limb.hold === null ? [] : [limb.hold]));
    c.strokeStyle = '#292a31'; c.lineWidth = 3.8;
    const rope = () => {
      c.beginPath(); c.moveTo(harness.x, harness.y); c.lineTo(anchor.x, anchor.y);
      c.quadraticCurveTo(1025, 550 + (1 - s.ropeTension) * 55, belay.guide.x, belay.guide.y);
      c.lineTo(belay.device.x, belay.device.y); c.lineTo(belay.brake.x, belay.brake.y);
      c.lineTo(belay.brake.x + 8, 808); c.stroke();
    };
    rope(); c.strokeStyle = '#d1b987'; c.lineWidth = 1.6; rope();
    c.fillStyle = '#54545b'; c.fillRect(anchor.x - 6, anchor.y - 5, 12, 9);
    this.drawContactBody(body);
    this.drawBelayer(belayer, belay.scale);
    s.limbs.forEach((limb, index) => {
      const p = climbWallPoint(limb), selected = index === s.selected;
      if (s.falling || !selected) return;
      c.strokeStyle = '#fff1cf'; c.lineWidth = 1.4;
      // Corner marks leave the gripping fingers and shoe sole unobscured.
      c.beginPath();
      for (const side of [-1,1]) {
        c.moveTo(p.x + side * 6,p.y - 7); c.lineTo(p.x + side * 10,p.y - 7); c.lineTo(p.x + side * 10,p.y - 3);
        c.moveTo(p.x + side * 6,p.y + 13); c.lineTo(p.x + side * 10,p.y + 13); c.lineTo(p.x + side * 10,p.y + 9);
      }
      c.stroke();
      {
        c.fillStyle = 'rgba(26,29,34,.78)'; c.beginPath(); c.arc(p.x + 13, p.y - 11, 6, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#fff1cf'; c.font = '9px Segoe UI'; c.textAlign = 'center'; c.fillText(String(index + 1), p.x + 13, p.y - 8);
      }
    });
    c.restore();
  }

  private drawContactBody(body: ClimbingBody): void {
    // A fixed-density surface, never a per-pose fit or a rescaled body part.
    // Pure geometry stays available to non-DOM verification and both hosts.
    if (typeof document === 'undefined') { paintContactClimber(this.c, body); return; }
    this.climberCanvas ??= document.createElement('canvas');
    const surface = this.climberCanvas;
    if (surface.width !== 450) { surface.width = 450; surface.height = 525; }
    const c = surface.getContext('2d')!;
    const left = Math.floor(body.pelvis.x - 150), top = Math.floor(body.pelvis.y - 170);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 450, 525);
    c.setTransform(1.5, 0, 0, 1.5, -left * 1.5, -top * 1.5);
    paintContactClimber(c, body);
    this.c.save(); this.c.imageSmoothingEnabled = false;
    this.c.drawImage(surface, left, top, 300, 350); this.c.restore();
  }

  private belayGeometry(position: Point) {
    const frame = enricoBelayArt.frames[0], origin = frame.pins.feet!;
    const scale = activityContactScale(this.game.location.id, 'floor', position.y) * CHARACTERS.enrico.adultHeight / 208;
    const point = (pin: Point) => ({ x: position.x - (pin.x - origin.x) * scale,
      y: position.y + (pin.y - origin.y) * scale });
    return { scale, guide: point(frame.pins.guideHand!), brake: point(frame.pins.brakeHand!), device: point(frame.pins.harness!) };
  }

  private drawBelayer(position: Point, scale: number): void {
    const c = this.c, frame = enricoBelayArt.frames[0], image = this.assets[enricoBelayArt.asset];
    if (!image) return;
    const origin = frame.pins.feet!, source = frame.source;
    c.save(); c.translate(position.x, position.y); c.scale(-scale, scale); c.imageSmoothingEnabled = false;
    c.drawImage(image, source.x, source.y, source.w, source.h, -origin.x, -origin.y, frame.width, frame.height); c.restore();
  }

  private platformer(state: GameplaySnapshot): void {
    const s = state.platformer;
    if (!s) return;
    const c = this.c, screen = { x: 236, y: 160, width: 1200, height: 672 };
    c.save();
    c.fillStyle = 'rgba(18,20,26,.86)'; c.fillRect(0, 126, 1672, 737);
    c.fillStyle = '#24272d'; c.fillRect(screen.x - 14, screen.y - 14, screen.width + 28, screen.height + 28);
    c.translate(screen.x, screen.y); c.scale(screen.width / s.width, screen.height / s.height);
    c.beginPath(); c.rect(0, 0, s.width, s.height); c.clip();
    const sky = c.createLinearGradient(0, 0, 0, s.height); sky.addColorStop(0, '#294951'); sky.addColorStop(1, '#719485');
    c.fillStyle = sky; c.fillRect(0, 0, s.width, s.height);
    c.fillStyle = '#d8ba87'; c.fillRect(770, 57, 48, 48); c.fillRect(762, 65, 64, 32);
    for (const [layer, color] of [[0, '#496d6c'], [1, '#35585b']] as const) {
      c.fillStyle = color;
      for (let x = -24; x < s.width; x += 72) {
        const height = 60 + (Math.sin(x * .011 + layer * 3) + 1) * 54;
        c.fillRect(x, 355 - height + layer * 70, 76, s.height);
        c.fillRect(x + 15, 334 - height + layer * 70, 43, 26);
      }
    }
    for (const p of s.platforms) {
      const lift = p.kind === 'lift', exit = p.kind === 'exit';
      c.fillStyle = lift ? '#b79060' : '#38483f'; c.fillRect(p.x, p.y, p.width, p.height);
      c.fillStyle = lift ? '#e5c28a' : exit ? '#abbc8b' : '#8aa181'; c.fillRect(p.x, p.y, p.width, 7);
      c.fillStyle = 'rgba(23,37,35,.3)';
      for (let x = p.x + 8; x < p.x + p.width; x += 31) c.fillRect(x, p.y + 15, 17, 4);
      if (lift) { c.strokeStyle = '#ddc496'; c.lineWidth = 2; for (const x of [p.x + 8, p.x + p.width - 8]) {
        c.beginPath(); c.moveTo(x, p.y); c.lineTo(x, 80); c.stroke();
      } }
    }
    const door = s.exit;
    c.fillStyle = s.players.every(p => p.atExit) ? '#f4d493' : '#b6cba3';
    c.fillRect(door.x, door.y - door.height, door.width, door.height);
    c.fillStyle = '#2c514a'; c.fillRect(door.x + 7, door.y - door.height + 7, door.width - 14, door.height - 7);
    c.fillStyle = '#d9d4a0'; c.fillRect(door.x + door.width - 13, door.y - door.height / 2, 4, 4);
    const button = s.switch;
    c.fillStyle = '#434b44'; c.fillRect(button.x - 16, button.y - 4, 32, 9);
    c.fillStyle = button.active ? '#c1d69b' : '#ddad70'; c.fillRect(button.x - 11, button.y - (button.active ? 6 : 12), 22, button.active ? 3 : 9);
    for (const p of s.players) {
      const x = Math.round(p.x - p.width / 2), y = Math.round(p.y - p.height), nur = p.id === 'nur';
      const step = p.grounded && Math.abs(p.vx) > 4 ? Math.sin(state.elapsedMs * .018) * 3 : 0;
      c.fillStyle = 'rgba(18,34,32,.3)'; c.fillRect(x - 2, y + p.height - 2, p.width + 4, 5);
      c.fillStyle = nur ? '#342e32' : '#6a493c'; c.fillRect(x + 4, y, 22, 18);
      c.fillStyle = '#dfba91'; c.fillRect(x + 7, y + 6, 16, 13);
      c.fillStyle = nur ? '#383039' : '#70503f'; c.fillRect(x + 4, y, 22, 7);
      if (nur) { c.fillRect(x + 3, y + 3, 5, 20); c.fillRect(x + 22, y + 3, 5, 20); }
      c.fillStyle = '#45414a'; c.fillRect(x + 8, y + 10, 5, 3); c.fillRect(x + 18, y + 10, 5, 3); c.fillRect(x + 13, y + 11, 5, 1);
      c.fillStyle = '#ecc8a1'; c.fillRect(x + 9, y + 11, 3, 2); c.fillRect(x + 19, y + 11, 3, 2);
      const gaze = p.vx < -4 ? 0 : p.vx > 4 ? 2 : 1;
      c.fillStyle = '#49382f'; c.fillRect(x + 9 + gaze, y + 11, 1, 2); c.fillRect(x + 19 + gaze, y + 11, 1, 2);
      c.fillStyle = nur ? '#dcaa79' : '#9ebdc1'; c.fillRect(x + 5, y + 20, 20, 14);
      c.fillStyle = nur ? '#343d48' : '#765947'; c.fillRect(x + 6, y + 34, 7, 8 + step); c.fillRect(x + 18, y + 34, 7, 8 - step);
      c.fillStyle = '#282f35'; c.fillRect(x + 3, y + 40 + step, 11, 4); c.fillRect(x + 18, y + 40 - step, 11, 4);
      c.fillStyle = nur ? '#eec795' : '#c7e0dd'; c.fillRect(x + 12, y - 11, 6, 4);
    }
    if (state.phase === 'practice') {
      c.fillStyle = 'rgba(20,31,34,.6)'; c.fillRect(0, 0, s.width, s.height);
      uiText(c, 'It Takes Two', 500, 220, 42, '#fff0d6', 'center', true);
      uiText(c, 'Jump on one another to reach the switch', 500, 264, 21, '#ddc9aa', 'center');
    }
    c.restore();
  }

  hud(): void {
    const g = this.game, timing = g.timing;
    if (g.state.mode !== 'world') return;
    if (!timing) {
      if (g.activityReturning) return;
      const kind = g.availableActivity;
      if (kind) {
        uiMarker(this.c, { x: 836, y: 815 }, 'activity');
        uiText(this.c, kind === 'climb' ? 'Climb' : kind === 'platformer' ? 'Play together' : 'Paddle', 836, 862, 25, interfaceTokens.ink, 'center', false, true);
      }
      return;
    }
    const s = timing.snapshot(), c = this.c;
    uiFade(c, { x: 0, y: 763, w: 1672, h: 178 }, 0, .74);
    uiText(c, titles[s.kind], 132, 792, 22, interfaceTokens.ink, 'left', false, true);
    const progress = s.phase === 'complete' ? 'Together.' : `${Math.round(s.progress * 100)}%`;
    uiText(c, progress, 1540, 792, 23, interfaceTokens.ink, 'right', false, true);
    c.fillStyle = 'rgba(250,238,218,.22)'; c.fillRect(132, 810, 1408, 2);
    c.fillStyle = '#e4bd8d'; c.fillRect(132, 810, 1408 * s.progress, 2);
    if (g.activityReturning) return;
    const hint = s.phase === 'practice' ? 'Enter to begin' : s.phase === 'complete' ? 'Complete · R to play again' : s.failed ? 'R to try again' : s.feedback;
    uiText(c, hint, 836, 779, 23, interfaceTokens.ink, 'center', false, true);
    const instructions = uiLines(c, controls[s.kind], 1408, 20);
    instructions.forEach((line, index) => uiText(c, line, 836, 850 + index * Math.max(29, uiSize(20) * 1.24),
      20, interfaceTokens.muted, 'center', false, true));
    if (s.climb && s.phase === 'running') this.balance('Support', s.climb.grip, 1330, 150);
    if (s.surf && s.phase === 'running') this.balance('Balance', (s.surf.balance + 1) / 2, 1330, 150, true);
    if (s.canoe && s.phase === 'running') {
      uiText(c, `Speed ${Math.round(s.canoe.speed * 10) / 10}`, 1538, 155, 22, interfaceTokens.ink, 'right', false, true);
      uiText(c, s.canoe.lastPlayer === 'enrico' ? 'L · Nur' : 'A · Enrico', 1538, 188, 21, '#f0d7b1', 'right', false, true);
    }
    if (s.windsurf && s.phase === 'running') {
      this.balance('Sail trim', s.windsurf.sail, 1330, 150, true, s.windsurf.targetTrim);
      this.balance('Course', (s.windsurf.heading + 1) / 2, 1330, 209, true, (s.windsurf.targetHeading + 1) / 2, .055);
    }
    for (const action of visibleActions(g)) {
      if (action === 'start') continue;
      uiLink(c, ACTIVITY_UI[action], action === 'retry' ? 'Again · R' : g.content.activity === 'coast' ? 'Ashore · X' : 'Leave · X', true, false, 20);
    }
  }

  private balance(label: string, value: number, x: number, y: number, centered = false, target = .5, tolerance = .13): void {
    const c = this.c, width = 208;
    uiText(c, label, x + width, y - 17, 18, interfaceTokens.muted, 'right', false, true);
    c.fillStyle = 'rgba(23,28,32,.6)'; c.fillRect(x, y, width, 6);
    if (centered) { c.fillStyle = 'rgba(182,210,177,.55)'; c.fillRect(x + (target - tolerance) * width, y, width * tolerance * 2, 6); }
    else { c.fillStyle = '#a8be9d'; c.fillRect(x, y, Math.max(0, Math.min(1, value)) * width, 6); }
    c.fillStyle = '#fff0d3'; c.fillRect(x + Math.max(0, Math.min(1, value)) * width - 2, y - 5, 4, 16);
  }
}
