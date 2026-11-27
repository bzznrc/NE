import type { Assets, Point } from '../core/types';
import { activityContactScale } from '../content/scaleProfiles';
import { CHARACTERS } from './CharacterAppearance';
import { definePoseSheet } from './supportingArt';

/** Complete carry/lower/release/return drawings. One source registration and
 * one calibrated floor scale apply to the body and its independent bags. */
const arrivalArt = definePoseSheet('arrivalEnrico', 'right', 638, [
  { crop: [160, 70, 410, 740], pins: { feet: [294, 724], tool: [229, 491] } },
  { crop: [600, 110, 900, 740], pins: { feet: [730, 724], tool: [725, 534] } },
  { crop: [1025, 185, 1370, 740], pins: { feet: [1170, 724], tool: [1218, 625] } },
  { crop: [1520, 70, 1780, 740], pins: { feet: [1662, 724], tool: [1599, 491] } },
]);

export const TURIN_ARRIVAL = { x: 448, y: 837, releaseAt: .8 } as const;
type ArrivalState = { arrivalVisible: boolean; bagsProgress: number };

export function arrivalPose(state: ArrivalState) {
  const progress = state.arrivalVisible ? Math.max(0, Math.min(1, state.bagsProgress)) : 1;
  const column = progress < .24 ? 0 : progress < .48 ? 1 : progress < TURIN_ARRIVAL.releaseAt ? 2 : 3;
  const frame = arrivalArt.frames[column];
  const scale = activityContactScale('turin-apartment', 'floor', TURIN_ARRIVAL.y) * CHARACTERS.enrico.adultHeight / 208;
  const worldPin = (selected: typeof frame, name: 'feet' | 'tool'): Point => {
    const origin = selected.pins.feet!, point = selected.pins[name]!;
    return { x: TURIN_ARRIVAL.x + (point.x - origin.x) * scale,
      y: TURIN_ARRIVAL.y + (point.y - origin.y) * scale };
  };
  const releaseGrip = worldPin(arrivalArt.frames[2], 'tool');
  const grip = progress < TURIN_ARRIVAL.releaseAt ? worldPin(frame, 'tool') : releaseGrip;
  return { frame, scale, progress, column, feet: { x: TURIN_ARRIVAL.x, y: TURIN_ARRIVAL.y },
    hand: worldPin(frame, 'tool'), bagGrip: grip, released: progress >= TURIN_ARRIVAL.releaseAt,
    bagHeight: TURIN_ARRIVAL.y - releaseGrip.y, floorY: TURIN_ARRIVAL.y };
}

export function drawArrivalCharacter(c: CanvasRenderingContext2D, assets: Assets, state: ArrivalState): boolean {
  const image = assets[arrivalArt.asset];
  if (!image) return false;
  const { frame, scale, feet } = arrivalPose(state), origin = frame.pins.feet!;
  c.save(); c.translate(feet.x, feet.y); c.scale(scale, scale);
  c.imageSmoothingEnabled = false;
  c.drawImage(image, frame.source.x, frame.source.y, frame.source.w, frame.source.h,
    -origin.x, -origin.y, frame.width, frame.height);
  c.restore(); return true;
}

export function arrivalSnapshot(state: ArrivalState) {
  const { column, scale, feet, hand, bagGrip, released, bagHeight, floorY } = arrivalPose(state);
  return { asset: arrivalArt.asset, frame: column, scale, feet, hand, bagGrip, released,
    bagBottom: bagGrip.y + bagHeight, floorY };
}
