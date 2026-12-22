import type { Assets, Point } from '../core/types';
import { castleAscentPose } from '../actors/CastleAscent';
import { drawCharacter, outfitForScene } from '../actors/CharacterAppearance';
import { drawRegisteredPose, enricoBelay } from '../actors/supportingArt';
import { ATLAS_SCALE, PROTAGONIST_HEIGHT } from '../actors/castProportions';
import { REFERENCE_BODY_HEIGHT } from '../systems/SceneScale';
import { activityContactScale } from '../content/scaleProfiles';
import { drawContactShadow } from './SceneContacts';

const room = 'castle-top-rope';
const outfit = outfitForScene(room);
const anchor = { x: 731, y: 210 };
const belayerFeet = { x: 817, y: 797 };
const wallScale = activityContactScale(room, 'wall', 740);
const floorScale = activityContactScale(room, 'floor', belayerFeet.y);
const belayScale = floorScale * PROTAGONIST_HEIGHT.enrico / REFERENCE_BODY_HEIGHT;

function contact(at: Point, x: number, y: number, scale: number, angle: number): Point {
  return { x: at.x + scale * (x * Math.cos(angle) - y * Math.sin(angle)),
    y: at.y + scale * (x * Math.sin(angle) + y * Math.cos(angle)) };
}

interface TopRope {
  anchor: Point;
  harness: Point;
  guideHand: Point | null;
  grip: Point | null;
  device: Point;
  brakeHand: Point;
  tail: Point;
  tension: number;
  colour: string;
}

function stroke(c: CanvasRenderingContext2D, colour: string) {
  c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = '#352438'; c.lineWidth = 4.5; c.stroke();
  c.strokeStyle = colour; c.lineWidth = 2.5; c.stroke();
}

/** The wall side passes behind the climber. Both strands return to one
 * painted clip. During a pointing gesture the upper line runs to the device. */
export function drawTopRope(c: CanvasRenderingContext2D, rope: TopRope) {
  const { harness, anchor, device, guideHand, colour, tension } = rope;
  const guide = guideHand ?? device, lead = rope.grip ?? harness;
  c.save();
  c.beginPath(); c.moveTo(lead.x, lead.y);
  c.quadraticCurveTo((lead.x + anchor.x) / 2 - 28 * (1 - tension),
    (lead.y + anchor.y) / 2, anchor.x, anchor.y);
  c.quadraticCurveTo((anchor.x + guide.x) / 2 + 6 + 30 * (1 - tension),
    (anchor.y + guide.y) / 2, guide.x, guide.y);
  stroke(c, colour);
  c.restore();
}

/** Only the near section crosses the waist. The free line falls from the
 * brake hand onto the mat and gathers in a wider loop as the climber rises. */
export function drawBelay(c: CanvasRenderingContext2D, rope: TopRope, takenIn = 0) {
  const { guideHand, device, brakeHand, grip, harness, tail, colour } = rope;
  c.save();
  c.beginPath();
  if (grip) {
    c.moveTo(grip.x, grip.y); c.lineTo(harness.x, harness.y);
  }
  if (guideHand) {
    c.moveTo(guideHand.x, guideHand.y); c.lineTo(device.x, device.y);
  } else c.moveTo(device.x, device.y);
  c.lineTo(brakeHand.x, brakeHand.y);
  c.quadraticCurveTo(tail.x - 12, tail.y - 5, tail.x, tail.y);
  const reach = 16 + 17 * takenIn;
  c.bezierCurveTo(tail.x + reach, tail.y + 10, tail.x + reach + 6, tail.y - 7, tail.x + 3, tail.y - 2);
  c.bezierCurveTo(tail.x - 6, tail.y + 1, tail.x + 7, tail.y + 9, tail.x + reach + 11, tail.y + 4);
  stroke(c, colour);
  c.fillStyle = '#ded8c4'; c.beginPath();
  c.ellipse(device.x, device.y, 3, 4, -.4, 0, Math.PI * 2); c.fill();
  c.restore();
}

export function drawCastleAscent(c: CanvasRenderingContext2D, assets: Assets, elapsedMs: number): void {
  const pose = castleAscentPose(elapsedMs);
  const feet = { x: pose.x, y: pose.y };
  const lean = -.015 - .021 * pose.lift;
  const belayer = enricoBelay.frames[0], origin = belayer.pins.feet!;
  const pin = (name: 'guideHand' | 'harness' | 'brakeHand') => {
    const p = belayer.pins[name]!;
    return contact(belayerFeet, origin.x - p.x, p.y - origin.y, belayScale, lean);
  };
  // The tie-in is behind the right hip at the waistband of all rear poses.
  const rope: TopRope = { anchor, harness: contact(feet, 0, -89, wallScale * ATLAS_SCALE.nur, pose.lean), grip: null,
    guideHand: pin('guideHand'), device: pin('harness'), brakeHand: pin('brakeHand'),
    tail: { x: belayerFeet.x + 45, y: belayerFeet.y + 2 }, tension: .95, colour: '#f5bc3d' };

  drawContactShadow(c, belayerFeet.x, belayerFeet.y, 37 * floorScale, 7 * floorScale);
  drawTopRope(c, rope);
  c.save(); c.translate(feet.x, feet.y); c.rotate(pose.lean);
  drawCharacter(c, assets, { who: 'nur', outfit, frame: pose.frame, x: 0, y: 0, scale: wallScale, direction: pose.facing });
  c.restore();
  c.save(); c.translate(belayerFeet.x, belayerFeet.y); c.rotate(lean);
  drawRegisteredPose(c, assets[enricoBelay.asset], belayer, { x: 0, y: 0 }, origin, belayScale, -1);
  c.restore();
  drawBelay(c, rope, pose.takenIn);
}
