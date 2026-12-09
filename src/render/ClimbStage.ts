import { inRect, type Assets, type Point } from '../core/types';
import type { Game } from '../core/Game';
import type { GameplaySnapshot } from '../activities/GameplayController';
import { CLIMB_FINISH_HOLDS, CLIMB_HOLDS } from '../activities/climbingHolds';
import { activityContactScale } from '../content/scaleProfiles';
import { CHARACTERS } from '../actors/CharacterAppearance';
import { climbWallPoint, climbingRenderBody, CLIMB_PLANE, paintContactClimber, topRopeCatch,
  type ClimbingBody } from '../actors/ContactClimber';
import { enricoBelayArt } from '../actors/supportingArt';
import { chromeGap, uiButton, uiSurface } from '../ui/chrome';
import { interfaceTokens as theme, uiText } from '../ui/tokens';

export { climbWallPoint } from '../actors/ContactClimber';
/** The activity and room sample the same painting and world contacts. */
export const CLIMB_WALL = { asset: 'castleHall', x: 411, y: 330, width: 880, height: 495 } as const;
export const CLIMB_VIEW = { zoom: 1.9, centerX: 836, centerY: 470.5 } as const;
const wallCenter = { x: CLIMB_WALL.x + CLIMB_WALL.width / 2, y: CLIMB_WALL.y + CLIMB_WALL.height / 2 };

const stanceCard = { x: 132, y: 277, w: 468, h: 204 };
const contacts = ['Left hand', 'Right hand', 'Left foot', 'Right foot'].map((label, index) => {
  const w = (stanceCard.w - chromeGap * 3) / 2;
  return { label: `${index + 1} · ${label}`, rect: {
    x: stanceCard.x + chromeGap + index % 2 * (w + chromeGap),
    y: stanceCard.y + 52 + Math.floor(index / 2) * 55, w, h: 47,
  } };
});
type ClimbState = NonNullable<GameplaySnapshot['climb']>;

function climbTiming(game: Game) {
  const timing = game.timing;
  return game.state.mode === 'world' && timing?.settings.kind === 'climb' ? timing : null;
}

function wallContactAt(point: Point): Point | null {
  const x = ((point.x - CLIMB_VIEW.centerX) / CLIMB_VIEW.zoom + wallCenter.x - CLIMB_PLANE.x) / CLIMB_PLANE.width;
  const y = ((point.y - CLIMB_VIEW.centerY) / CLIMB_VIEW.zoom + wallCenter.y - CLIMB_PLANE.y) / CLIMB_PLANE.height;
  return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { x, y } : null;
}

export function climbPointerCursor(game: Game, point: Point): 'pointer' | 'crosshair' | 'default' {
  const timing = climbTiming(game);
  if (!timing || timing.failed || timing.phase === 'complete' || timing.paused) return 'default';
  if (contacts.some(({ rect }) => inRect(point, rect))) return 'pointer';
  return wallContactAt(point) ? 'crosshair' : 'default';
}

export function activityPointer(game: Game, point: Point): boolean {
  const timing = climbTiming(game);
  if (!timing) return false;
  const limb = contacts.findIndex(({ rect }) => inRect(point, rect));
  if (limb >= 0) timing.selectClimbLimb(limb);
  else {
    const target = wallContactAt(point);
    if (target) timing.pointer(target, game.currentTimeMs);
  }
  return true;
}

export class ClimbStage {
  private surface: HTMLCanvasElement | null = null;
  private reachPreview: { key: string; holds: number[] } | null = null;

  constructor(private c: CanvasRenderingContext2D, private assets: Assets, private game: Game) {}
  get active(): boolean { return climbTiming(this.game) !== null; }

  applyCamera(): void {
    this.c.translate(CLIMB_VIEW.centerX, CLIMB_VIEW.centerY);
    this.c.scale(CLIMB_VIEW.zoom, CLIMB_VIEW.zoom);
    this.c.translate(-wallCenter.x, -wallCenter.y);
  }

  background(): boolean {
    const image = this.assets[CLIMB_WALL.asset];
    if (!this.active || !image) return false;
    const { x, y, width, height } = CLIMB_WALL;
    this.c.drawImage(image, x, y, width, height, x, y, width, height);
    this.c.fillStyle = 'rgba(25,33,38,.22)';
    this.c.fillRect(x, y, width, height);
    return true;
  }

  scenery(): void {
    if (this.game.location.id === 'castle-top-rope' && !this.active) this.drawHolds(CLIMB_HOLDS);
  }

  world(state: GameplaySnapshot): void {
    const s = state.climb;
    if (!s) return;
    const c = this.c;
    const scale = activityContactScale(this.game.location.id, 'wall', 0);
    const body = climbingRenderBody(s, scale);
    const caught = s.falling ? topRopeCatch(s.fall) : null;
    const belay = this.belayGeometry(.017 * s.ropeTension + .055 * (caught?.brace ?? 0));
    c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
    this.finishMarks(s);
    this.reachMarks(s);
    this.drawHolds(s.holds, s.limbs.flatMap(limb => limb.hold === null ? [] : [limb.hold]));
    this.rope({ x: body.pelvis.x, y: body.pelvis.y - 2 * scale }, belay, caught?.tension ?? s.ropeTension);
    this.contactMark(s, state.elapsedMs);
    // The rear figure hides the wall marks and fingertips in front of it.
    this.drawBody(body);
    this.drawBelayer(belay);
    c.restore();
  }

  hud(state: GameplaySnapshot): void {
    const s = state.climb;
    if (!s || this.game.activityReturning || state.phase === 'complete') return;
    const c = this.c, left = stanceCard.x + chromeGap;
    const planted = s.limbs.filter(limb => limb.hold !== null).length;
    const unsafe = planted < 3 || s.grip < .7;
    const activeColor = unsafe ? '#ffb49a' : theme.accent;
    uiSurface(c, stanceCard, theme.overlay);
    uiText(c, s.falling ? 'Rope caught' : `${planted} of 4 on holds`, left + 6, stanceCard.y + 33, 22, activeColor);
    for (const [index, { label, rect }] of contacts.entries()) {
      const planted = s.limbs[index].contact === 'hold', moving = s.motion?.limb === index;
      const selected = index === s.selected;
      uiButton(c, rect, label, s.falling ? 'disabled' : selected ? 'primary' : 'quiet', 17);
      const w = rect.w - 24;
      uiSurface(c, { x: rect.x + 12, y: rect.y + rect.h - 4, w, h: 2 },
        planted ? theme.accent : moving ? theme.muted : theme.hairline);
    }
    const note = s.falling ? '' : planted < 3 ? 'Keep three limbs on holds'
      : s.limbs.some(limb => limb.contact === 'wall') ? 'Bare wall slips'
      : state.feedback === 'Out of reach' ? state.feedback
      : unsafe ? 'Bring your feet under you'
      : state.phase === 'practice' ? 'Preview reachable holds' : 'Grip both top holds';
    if (note) uiText(c, note, left + 6, stanceCard.y + 186, 19, theme.muted);
  }

  private finishMarks(s: ClimbState): void {
    const c = this.c;
    const top = CLIMB_FINISH_HOLDS.map(id => climbWallPoint(s.holds[id]));
    c.beginPath();
    for (const p of top) {
      c.moveTo(p.x - 6, p.y - 13); c.lineTo(p.x + 6, p.y - 13);
    }
    c.strokeStyle = '#51382c'; c.lineWidth = 3.8; c.stroke();
    c.strokeStyle = '#ffdb9a'; c.lineWidth = 1.8; c.stroke();
  }

  private reachMarks(s: ClimbState): void {
    if (s.falling || s.motion) { this.reachPreview = null; return; }
    // A one-world-pixel cache keeps stationary poses cheap. Connections and
    // input use the controller's exact geometry, including cross-body reaches.
    const key = [s.selected, ...[s.body, ...s.limbs].flatMap(p =>
      [Math.round(p.x * CLIMB_PLANE.width), Math.round(p.y * CLIMB_PLANE.height)]),
      ...s.limbs.flatMap(limb => [limb.hold, limb.contact, Math.round(limb.depth ?? 0),
        Math.round((limb.grip ?? 1) * 8), Math.round((limb.loose ?? 0) * 8)])].join(',');
    if (this.reachPreview?.key !== key) {
      this.reachPreview = { key, holds: this.game.timing?.reachableClimbHolds() ?? [] };
    }
    const c = this.c;
    c.lineWidth = 1.05; c.strokeStyle = 'rgba(255,235,201,.88)';
    for (const id of this.reachPreview.holds) {
      const p = climbWallPoint(s.holds[id]);
      c.beginPath(); c.arc(p.x, p.y, 11, Math.PI * .16, Math.PI * .84); c.stroke();
    }
  }

  private contactMark(s: ClimbState, elapsedMs: number): void {
    if (s.falling) return;
    const c = this.c, p = climbWallPoint(s.limbs[s.selected]);
    c.strokeStyle = theme.ink; c.lineWidth = 1.4;
    c.beginPath();
    for (const side of [-1, 1]) {
      c.moveTo(p.x + side * 6, p.y - 7); c.lineTo(p.x + side * 10, p.y - 7); c.lineTo(p.x + side * 10, p.y - 3);
      c.moveTo(p.x + side * 6, p.y + 13); c.lineTo(p.x + side * 10, p.y + 13); c.lineTo(p.x + side * 10, p.y + 9);
    }
    c.stroke();
    c.fillStyle = theme.panel; c.beginPath(); c.arc(p.x + 13, p.y - 11, 6, 0, Math.PI * 2); c.fill();
    c.fillStyle = theme.ink; c.font = `9px ${theme.font}`; c.textAlign = 'center';
    c.fillText(String(s.selected + 1), p.x + 13, p.y - 8);
    const age = (elapsedMs - (s.placedAtMs ?? -Infinity)) / 230;
    const limb = s.limbs[s.lastLimb];
    if (age >= 1 || limb.hold === null) return;
    const land = climbWallPoint(limb);
    c.save(); c.globalAlpha = (1 - age) ** 2; c.strokeStyle = '#fff0cc'; c.lineWidth = 1.5;
    for (const side of [-1, 1]) {
      c.beginPath(); c.moveTo(land.x + side * (8 + 5 * age), land.y + 3);
      c.lineTo(land.x + side * (11 + 6 * age), land.y + 5 + 2 * age); c.stroke();
    }
    c.restore();
  }

  private rope(harness: Point, belay: ReturnType<ClimbStage['belayGeometry']>, tension: number): void {
    const c = this.c, anchor = { x: 894, y: 342 };
    const sag = 1 - tension;
    c.beginPath(); c.moveTo(harness.x, harness.y);
    c.quadraticCurveTo((harness.x + anchor.x) / 2 - 12 * sag, (harness.y + anchor.y) / 2 + 11 * sag, anchor.x, anchor.y);
    c.quadraticCurveTo((anchor.x + belay.guide.x) / 2 - 20 * sag, (anchor.y + belay.guide.y) / 2 + 57 * sag,
      belay.guide.x, belay.guide.y);
    c.lineTo(belay.device.x, belay.device.y); c.lineTo(belay.brake.x, belay.brake.y);
    c.quadraticCurveTo(belay.brake.x + 4, 786, belay.brake.x + 8, 808);
    c.strokeStyle = '#292a31'; c.lineWidth = 3.8; c.stroke();
    c.strokeStyle = '#d1b987'; c.lineWidth = 1.6; c.stroke();
    c.fillStyle = '#54545b'; c.fillRect(anchor.x - 6, anchor.y - 5, 12, 9);
  }

  private drawBody(body: ClimbingBody): void {
    if (typeof document === 'undefined') { paintContactClimber(this.c, body); return; }
    const surface = this.surface ??= document.createElement('canvas');
    if (surface.width !== 450) { surface.width = 450; surface.height = 525; }
    const c = surface.getContext('2d')!;
    const left = Math.floor(body.pelvis.x - 150), top = Math.floor(body.pelvis.y - 170);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 450, 525);
    c.setTransform(1.5, 0, 0, 1.5, -left * 1.5, -top * 1.5);
    paintContactClimber(c, body);
    this.c.save(); this.c.imageSmoothingEnabled = false;
    this.c.drawImage(surface, left, top, 300, 350); this.c.restore();
  }

  private belayGeometry(lean: number) {
    const position = { x: 1152, y: 794 };
    const frame = enricoBelayArt.frames[0], origin = frame.pins.feet!;
    const scale = activityContactScale(this.game.location.id, 'floor', position.y) * CHARACTERS.enrico.adultHeight / 208;
    const sin = Math.sin(lean), cos = Math.cos(lean);
    const contact = (pin: Point) => {
      const x = -(pin.x - origin.x) * scale, y = (pin.y - origin.y) * scale;
      return { x: position.x + x * cos - y * sin, y: position.y + x * sin + y * cos };
    };
    return { position, frame, origin, scale, lean, guide: contact(frame.pins.guideHand!),
      brake: contact(frame.pins.brakeHand!), device: contact(frame.pins.harness!) };
  }

  private drawBelayer(belay: ReturnType<ClimbStage['belayGeometry']>): void {
    const c = this.c, image = this.assets[enricoBelayArt.asset];
    if (!image) return;
    const { position, scale, frame, origin, lean } = belay;
    const source = frame.source;
    c.save();
    c.fillStyle = 'rgba(37,23,36,.26)'; c.beginPath();
    c.ellipse(position.x, position.y + 1, 34 * scale, 6 * scale, 0, 0, Math.PI * 2); c.fill();
    c.translate(position.x, position.y); c.rotate(lean); c.scale(-scale, scale); c.imageSmoothingEnabled = false;
    c.drawImage(image, source.x, source.y, source.w, source.h, -origin.x, -origin.y, frame.width, frame.height);
    c.restore();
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
}
