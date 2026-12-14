import type { Assets, Point } from '../core/types';
import { activityContactScale } from '../content/scaleProfiles';
import { CHARACTERS } from '../actors/CharacterAppearance';
import { CASTLE_HOLDS, castleReachPose, paintContactClimber, type ClimbingBody } from '../actors/ContactClimber';
import { enricoBelayArt } from '../actors/supportingArt';

/** The activity and room sample the same painting and world contacts. */
export const CLIMB_WALL = { asset: 'castleHall', x: 411, y: 330, width: 880, height: 495 } as const;
export const CLIMB_VIEW = { zoom: 1.9, centerX: 836, centerY: 470.5 } as const;
const wallCenter = { x: CLIMB_WALL.x + CLIMB_WALL.width / 2, y: CLIMB_WALL.y + CLIMB_WALL.height / 2 };

export class ClimbStage {
  private surface: HTMLCanvasElement | null = null;

  constructor(private c: CanvasRenderingContext2D, private assets: Assets) {}

  applyCamera(): void {
    this.c.translate(CLIMB_VIEW.centerX, CLIMB_VIEW.centerY);
    this.c.scale(CLIMB_VIEW.zoom, CLIMB_VIEW.zoom);
    this.c.translate(-wallCenter.x, -wallCenter.y);
  }

  background(): boolean {
    const image = this.assets[CLIMB_WALL.asset];
    if (!image) return false;
    const { x, y, width, height } = CLIMB_WALL;
    this.c.drawImage(image, x, y, width, height, x, y, width, height);
    this.c.fillStyle = 'rgba(25,33,38,.1)';
    this.c.fillRect(x, y, width, height);
    return true;
  }

  scenery(): void { this.drawHolds(); }

  world(elapsedMs: number): void {
    const c = this.c;
    const scale = activityContactScale('castle-top-rope', 'wall', 0);
    const body = castleReachPose(elapsedMs, scale);
    // Take in a little slack as Nur's hips rise. The same transform moves the
    // whole belay illustration and all three pins that guide the line through it.
    const lift = (596 - body.pelvis.y) / (16 * scale);
    const belay = this.belayGeometry(.009 + .014 * lift);
    c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
    this.drawHolds();
    this.rope({ x: body.pelvis.x + 17 * scale, y: body.pelvis.y - 3 * scale }, belay, .68 + .15 * lift);
    this.drawBody(body);
    this.drawBelayer(belay);
    c.restore();
  }

  private rope(harness: Point, belay: ReturnType<ClimbStage['belayGeometry']>, tension: number): void {
    // The red clip is the free top anchor between the two friends' routes.
    const c = this.c, anchor = { x: 1082, y: 230 };
    const sag = 1 - tension;
    c.beginPath(); c.moveTo(harness.x, harness.y);
    c.quadraticCurveTo((harness.x + anchor.x) / 2 - 12 * sag, (harness.y + anchor.y) / 2 + 11 * sag, anchor.x, anchor.y);
    c.quadraticCurveTo((anchor.x + belay.guide.x) / 2 - 20 * sag, (anchor.y + belay.guide.y) / 2 + 57 * sag,
      belay.guide.x, belay.guide.y);
    c.lineTo(belay.device.x, belay.device.y); c.lineTo(belay.brake.x, belay.brake.y);
    const floor = belay.position;
    c.quadraticCurveTo(belay.brake.x + 18, floor.y - 35, floor.x + 46, floor.y + 3);
    c.quadraticCurveTo(floor.x + 50, floor.y + 12, floor.x + 66, floor.y + 7);
    c.strokeStyle = '#292a31'; c.lineWidth = 3.8; c.stroke();
    c.strokeStyle = '#d1b987'; c.lineWidth = 1.6; c.stroke();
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
    const position = { x: 1123, y: 794 };
    const frame = enricoBelayArt.frames[0], origin = frame.pins.feet!;
    const scale = activityContactScale('castle-top-rope', 'floor', position.y) * CHARACTERS.enrico.adultHeight / 208;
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

  private drawHolds(): void {
    const c = this.c;
    c.save(); c.lineJoin = 'round';
    const palettes = [
      { face: '#86a82a', edge: '#405921', light: '#c4d967', shade: '#637e25' },
      { face: '#e6b126', edge: '#8b5a20', light: '#ffe476', shade: '#ba851d' },
      { face: '#388fc0', edge: '#214f6c', light: '#87c8e6', shade: '#286f98' },
      { face: '#a85c7c', edge: '#60384c', light: '#dda4ba', shade: '#844760' },
    ];
    for (const [index, p] of CASTLE_HOLDS.entries()) {
      const palette = palettes[[1, 2, 3, 0, 2, 1, 0, 3][index % 8]], variant = index % 3;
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
    }
    c.restore();
  }
}
