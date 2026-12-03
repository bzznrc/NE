import type { Assets, Point, Rect } from '../core/types';
import type { Game } from '../core/Game';
import { inRect } from '../core/types';
import type { GameplaySnapshot } from '../activities/GameplayController';
import { activityScrim, interfaceTokens as theme, uiText, uiFade, uiEllipsis, uiLines, uiSize } from '../ui/tokens';
import { chromeEdge, chromeGap, uiButton, uiSurface } from '../ui/chrome';
import { activityContactScale } from '../content/scaleProfiles';
import { climbingRenderBody, paintContactClimber, climbWallPoint, CLIMB_PLANE, type ClimbingBody } from '../actors/ContactClimber';
export { climbWallPoint } from '../actors/ContactClimber';
import { enricoBelayArt } from '../actors/supportingArt';
import { CHARACTERS } from '../actors/CharacterAppearance';
import { CLIMB_HOLDS } from '../activities/climbingHolds';

/** Fixed native crop of the existing hall. Contacts share this world plane. */
export const CLIMB_WALL = { asset: 'castleHall', x: 411, y: 330, width: 880, height: 495 } as const;
export const CLIMB_VIEW = { zoom: 1.9, centerX: 836, centerY: 470.5 } as const;

export type ActivityAction = 'start' | 'retry' | 'exit';
const actionWidth = 205;
const actionHeight = 54;
const actionY = 941 - chromeEdge - actionHeight;
const leftAction = { x: 836 - actionWidth - chromeGap / 2, y: actionY, w: actionWidth, h: actionHeight };
export const ACTIVITY_UI = {
  start: leftAction,
  retry: leftAction,
  exit: { ...leftAction, x: 836 + chromeGap / 2 },
} satisfies Record<ActivityAction, Rect>;

const progressTrack = { x: 132, y: 783, w: 1408, h: 4 };
const meter = { width: 232, height: 66, inset: 16, top: 126, right: 1672 - chromeEdge };

function visibleActions(game: Game): ActivityAction[] {
  if (game.activityReturning) return [];
  if (!game.timing) return [];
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
  platformer: 'Nur A/D to move, W to jump · Enrico ←/→ to move, ↑ to jump',
  climb: '1/2 hands · 3/4 feet · Click or use arrows · Space to grip/release · Keep 3 on holds',
  canoe: 'Enrico A · Nur L · Alternate strokes. Three in a row capsizes.',
  surf: '←/→ lean · ↑/↓ move along the wave · Stay in the bright section',
  windsurf: '←/→ steer · ↑/↓ trim the sail · Follow the wind to the buoy',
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
    const palettes = [
      { face: '#86a82a', edge: '#405921', light: '#c4d967', shade: '#637e25' },
      { face: '#e6b126', edge: '#8b5a20', light: '#ffe476', shade: '#ba851d' },
      { face: '#388fc0', edge: '#214f6c', light: '#87c8e6', shade: '#286f98' },
      { face: '#a85c7c', edge: '#60384c', light: '#dda4ba', shade: '#844760' },
    ];
    for (const hold of holds) {
      const p = climbWallPoint(hold), occupied = occupiedHolds.includes(hold.id);
      const palette = palettes[[1, 2, 3, 0, 2, 1, 0, 3][hold.id % 8]], variant = hold.id % 3;
      // Rounded resin rocks use the same warm outlines, inset highlights and
      // grounded shadows as the illustrated decorative holds around the room.
      const rock = (dy = 0) => {
        const x = p.x, y = p.y + dy;
        c.beginPath();
        if (variant === 0) {
          c.moveTo(x - 8, y + 1); c.bezierCurveTo(x - 9, y - 4, x - 3, y - 6, x + 3, y - 6);
          c.bezierCurveTo(x + 9, y - 7, x + 10, y - 2, x + 6, y + 4);
          c.bezierCurveTo(x + 2, y + 9, x - 5, y + 6, x - 8, y + 1);
        } else if (variant === 1) {
          c.moveTo(x - 7, y + 3); c.bezierCurveTo(x - 10, y - 1, x - 5, y - 5, x + 3, y - 7);
          c.bezierCurveTo(x + 8, y - 8, x + 10, y - 2, x + 5, y + 3);
          c.bezierCurveTo(x + 1, y + 7, x - 3, y + 8, x - 7, y + 3);
        } else {
          c.moveTo(x - 8, y); c.bezierCurveTo(x - 7, y - 6, x - 2, y - 7, x + 4, y - 4);
          c.bezierCurveTo(x + 10, y - 3, x + 10, y + 3, x + 4, y + 5);
          c.bezierCurveTo(x - 1, y + 8, x - 9, y + 6, x - 8, y);
        }
        c.closePath();
      };
      rock(2); c.fillStyle = 'rgba(63,39,34,.22)'; c.fill();
      rock(); c.fillStyle = palette.face; c.strokeStyle = palette.edge; c.lineWidth = 1.3; c.fill(); c.stroke();
      c.beginPath(); c.moveTo(p.x - 5, p.y + 3);
      c.bezierCurveTo(p.x - 1, p.y + 6, p.x + 4, p.y + 5, p.x + 7, p.y + 1);
      c.strokeStyle = palette.shade; c.lineWidth = 2; c.stroke();
      c.beginPath(); c.moveTo(p.x - 4, p.y - 2);
      c.bezierCurveTo(p.x - 2, p.y - 4, p.x + 1, p.y - 4, p.x + 3, p.y - 4);
      c.strokeStyle = palette.light; c.lineWidth = 1.4; c.lineCap = 'round'; c.stroke();
      c.beginPath(); c.arc(p.x, p.y, .85, 0, Math.PI * 2); c.fillStyle = palette.edge; c.fill();
      if (occupied) { rock(); c.strokeStyle = '#f4d8a2'; c.lineWidth = 1; c.stroke(); }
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
    s.limbs.forEach((limb, index) => {
      const p = climbWallPoint(limb), selected = index === s.selected;
      if (s.falling || !selected) return;
      c.strokeStyle = theme.ink; c.lineWidth = 1.4;
      // Corner marks leave the gripping fingers and shoe sole unobscured.
      c.beginPath();
      for (const side of [-1,1]) {
        c.moveTo(p.x + side * 6,p.y - 7); c.lineTo(p.x + side * 10,p.y - 7); c.lineTo(p.x + side * 10,p.y - 3);
        c.moveTo(p.x + side * 6,p.y + 13); c.lineTo(p.x + side * 10,p.y + 13); c.lineTo(p.x + side * 10,p.y + 9);
      }
      c.stroke();
      {
        c.fillStyle = theme.panel; c.beginPath(); c.arc(p.x + 13, p.y - 11, 6, 0, Math.PI * 2); c.fill();
        c.fillStyle = theme.ink; c.font = `9px ${theme.font}`; c.textAlign = 'center'; c.fillText(String(index + 1), p.x + 13, p.y - 8);
      }
    });
    // Contact cues are on the wall as well. The rear silhouette covers them
    // along with overlapping fingertips and toes.
    this.drawContactBody(body);
    this.drawBelayer(belayer, belay.scale);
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
    c.fillStyle = theme.overlay; c.fillRect(0, 0, 1672, 941);
    uiSurface(c, { x: screen.x - chromeGap, y: screen.y - chromeGap,
      w: screen.width + 2 * chromeGap, h: screen.height + 2 * chromeGap }, theme.panel);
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
      uiText(c, 'It Takes Two', 500, 220, 40, theme.ink, 'center');
      uiText(c, 'Jump on one another to reach the switch', 500, 268, 21, theme.muted, 'center');
    }
    c.restore();
  }

  hud(): void {
    const g = this.game, timing = g.timing;
    if (g.state.mode !== 'world' || !timing) return;
    const s = timing.snapshot(), c = this.c;
    uiFade(c, activityScrim);
    if (s.phase !== 'practice') {
      uiText(c, titles[s.kind], progressTrack.x, 764, 22, theme.ink, 'left', false, true);
      const progress = s.phase === 'complete' ? 'Complete' : `${Math.round(s.progress * 100)}%`;
      uiText(c, progress, progressTrack.x + progressTrack.w, 764, 22, theme.ink, 'right', false, true);
      uiSurface(c, progressTrack, theme.hairline);
      if (s.progress > 0) uiSurface(c, { ...progressTrack, w: progressTrack.w * s.progress }, theme.accent);
    }
    if (g.activityReturning) return;
    if (s.phase !== 'complete') {
      const instructions = uiLines(c, s.failed ? s.feedback : controls[s.kind], progressTrack.w, 20);
      const leading = uiSize(20) * 1.24;
      instructions.forEach((line, index) => uiText(c, line, 836, actionY - 20 - (instructions.length - 1 - index) * leading,
        20, s.failed ? theme.ink : theme.muted, 'center', false, true));
    }
    if (s.phase === 'running' && !s.failed && s.feedback) {
      uiText(c, uiEllipsis(c, s.feedback, progressTrack.w, 23), 836, 726, 23, theme.ink, 'center', false, true);
    }
    if (s.climb && s.phase === 'running') this.balance('Support', s.climb.grip, meter.top);
    if (s.surf && s.phase === 'running') this.balance('Balance', (s.surf.balance + 1) / 2, meter.top, true);
    if (s.canoe && s.phase === 'running') {
      uiSurface(c, { x: meter.right - meter.width, y: meter.top, w: meter.width, h: 80 }, theme.overlay);
      const x = meter.right - meter.inset;
      uiText(c, `Speed ${Math.round(s.canoe.speed * 10) / 10}`, x, meter.top + 31, 20, theme.ink, 'right');
      uiText(c, s.canoe.lastPlayer === 'enrico' ? 'L · Nur' : 'A · Enrico', x, meter.top + 62, 18, theme.accent, 'right');
    }
    if (s.windsurf && s.phase === 'running') {
      this.balance('Sail trim', s.windsurf.sail, meter.top, true, s.windsurf.targetTrim);
      this.balance('Course', (s.windsurf.heading + 1) / 2, meter.top + meter.height + chromeGap,
        true, (s.windsurf.targetHeading + 1) / 2, .055);
    }
    for (const action of visibleActions(g)) {
      const label = action === 'start' ? 'Start · Enter' : action === 'retry' ? 'Again · R'
        : g.content.activity === 'coast' ? 'Ashore · X' : 'Leave · X';
      const variant = action === 'start' ? 'activity' : action === 'retry' && (s.phase === 'complete' || s.failed) ? 'primary' : 'quiet';
      uiButton(c, ACTIVITY_UI[action], label, variant, 20);
    }
  }

  private balance(label: string, value: number, top: number, centered = false, target = .5, tolerance = .13): void {
    const c = this.c, left = meter.right - meter.width;
    const track = { x: left + meter.inset, y: top + 46, w: meter.width - 2 * meter.inset, h: 4 };
    const position = Math.max(0, Math.min(1, value));
    const start = centered ? Math.max(0, target - tolerance) : 0;
    const end = centered ? Math.min(1, target + tolerance) : position;
    uiSurface(c, { x: left, y: top, w: meter.width, h: meter.height }, theme.overlay);
    uiText(c, label, meter.right - meter.inset, top + 30, 18, theme.ink, 'right');
    uiSurface(c, track, theme.hairline);
    if (end > start) uiSurface(c, { ...track, x: track.x + start * track.w, w: (end - start) * track.w }, theme.accent);
    uiSurface(c, { x: track.x + position * track.w - 2, y: track.y - 5, w: 4, h: 14 }, theme.ink);
  }
}
