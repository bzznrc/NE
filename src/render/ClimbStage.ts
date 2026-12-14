import type { Assets, Point } from '../core/types';
import { castleAscentPose } from '../actors/CastleAscent';
import { CHARACTERS, drawCharacter, outfitForScene } from '../actors/CharacterAppearance';
import { activityContactScale } from '../content/scaleProfiles';
import { drawContactShadow } from './SceneContacts';

const room = 'castle-top-rope';
const outfit = outfitForScene(room);
const anchor = { x: 731, y: 207 };
const belayerFeet = { x: 817, y: 797 };
const wallScale = activityContactScale(room, 'wall', 740);
const floorScale = activityContactScale(room, 'floor', belayerFeet.y) * CHARACTERS.enrico.adultHeight / CHARACTERS.nur.adultHeight;

function contact(at: Point, x: number, y: number, scale: number, angle: number): Point {
  return { x: at.x + scale * (x * Math.cos(angle) - y * Math.sin(angle)),
    y: at.y + scale * (x * Math.sin(angle) + y * Math.cos(angle)) };
}

/** Both full sports figures and their line stay in the same room as the friends. */
export function drawCastleAscent(c: CanvasRenderingContext2D, assets: Assets, elapsedMs: number): void {
  const pose = castleAscentPose(elapsedMs);
  // The three rear drawings share the same pelvis registration.
  const feet = { x: pose.x, y: pose.y };
  const lean = -.015 - .021 * pose.lift;
  const tie = contact(feet, 15, -84, wallScale, pose.lean);
  // The left-facing shared standing drawing holds the line at its two palms.
  const guide = contact(belayerFeet, -22, -83, floorScale, lean);
  const brake = contact(belayerFeet, 26, -82, floorScale, lean);

  c.save();
  drawContactShadow(c, belayerFeet.x, belayerFeet.y, 37 * floorScale, 7 * floorScale);
  c.beginPath(); c.moveTo(tie.x, tie.y);
  c.quadraticCurveTo((tie.x + anchor.x) / 2 - 3, (tie.y + anchor.y) / 2 + 5, anchor.x, anchor.y);
  c.quadraticCurveTo((guide.x + anchor.x) / 2 - 5, (guide.y + anchor.y) / 2 + 7, guide.x, guide.y);
  c.lineTo(brake.x, brake.y);
  c.quadraticCurveTo(brake.x + 11, belayerFeet.y - 20, brake.x + 20, belayerFeet.y + 2);
  c.quadraticCurveTo(brake.x + 27, belayerFeet.y + 8, brake.x + 37, belayerFeet.y + 6);
  c.strokeStyle = '#514033'; c.lineWidth = 3; c.stroke();
  c.strokeStyle = '#dfc18d'; c.lineWidth = 1.4; c.stroke();

  c.save(); c.translate(feet.x, feet.y); c.rotate(pose.lean);
  drawCharacter(c, assets, { who: 'nur', outfit, frame: pose.frame, x: 0, y: 0, scale: wallScale, direction: pose.facing });
  c.restore();
  c.translate(belayerFeet.x, belayerFeet.y); c.rotate(lean);
  drawCharacter(c, assets, { who: 'enrico', outfit, frame: 0, x: 0, y: 0, scale: floorScale, direction: 'left' });
  c.restore();
}
