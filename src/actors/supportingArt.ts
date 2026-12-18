import type { Point } from '../core/types';
import type { ContactPin, SupportingArt, SupportingFrame, SupportingCharacterId } from './SupportingCharacters';
import { REFERENCE_BODY_HEIGHT } from '../systems/SceneScale';

export type RawFrame = {
  crop: readonly [number, number, number, number];
  facing?: 'left' | 'right';
  pins: Partial<Record<ContactPin, readonly [number, number]>>;
};

/** Whole source drawings only. Pixel pins are converted to the reference
 * adult's height; scene scale and relative height apply once at the contact. */
export function definePoseSheet(asset: string, facing: 'left' | 'right', adultPixels: number, raw: RawFrame[]): SupportingArt {
  const scale = REFERENCE_BODY_HEIGHT / adultPixels;
  const frames: SupportingFrame[] = raw.map(({ crop: [x, y, right, bottom], pins, facing: frameFacing }, column) => ({
    column, facing: frameFacing ?? facing, source: { x, y, w: right - x, h: bottom - y },
    width: (right - x) * scale, height: (bottom - y) * scale,
    pins: Object.fromEntries(Object.entries(pins).map(([name, point]) => [name,
      { x: (point![0] - x) * scale, y: (point![1] - y) * scale }])),
  }));
  return { asset, facing, uprightSourceHeight: adultPixels, frames };
}

/** Draw a whole pose with a measured source pin on its world contact. */
export function drawRegisteredPose(c: CanvasRenderingContext2D, image: CanvasImageSource, frame: SupportingFrame,
  contact: Point, origin: Point, scale: number, mirror = 1): void {
  const { x, y, w, h } = frame.source;
  c.save();
  c.translate(contact.x, contact.y);
  c.scale(scale * mirror, scale);
  c.imageSmoothingEnabled = false;
  c.drawImage(image, x, y, w, h, -origin.x, -origin.y, frame.width, frame.height);
  c.restore();
}

// 256 × 432 cells. Whole poses share the same standing reference. The long
// pointing gesture and seated poses have their own measured contact origins.
export function storyPose(index: number) {
  const x = index % 5 * 256, y = Math.floor(index / 5) * 432;
  const mid = x + (index === 16 ? 88 : index === 11 || index === 2 ? 110 : 128);
  return definePoseSheet('storyPoses', index === 19 ? 'left' : 'right', 400, [{
    crop: [x, y, x + 256, y + 432],
    pins: { feet: [mid, y + 416], head: [mid, y + 74],
      pelvis: [mid + (index === 18 ? -38 : index === 19 ? 37 : 0), y + (index >= 18 ? 328 : 245)] },
  }]);
}

export const supportingArt: Partial<Record<SupportingCharacterId, SupportingArt>> = {
  // The hanging pose has bent knees: its upright equivalent includes the
  // extended leg length, rather than treating the shorter visible box as height.
  yingruo: definePoseSheet('supportingYingruo', 'left', 800, [
    { crop: [217, 26, 574, 724], pins: { harness: [403, 427], guideHand: [388, 341], brakeHand: [458, 440], pelvis: [415, 480], head: [426, 183], feet: [301, 710] } },
    { crop: [894, 22, 1249, 724], pins: { harness: [1081, 426], guideHand: [1066, 342], brakeHand: [1136, 440], pelvis: [1094, 490], head: [1108, 182], feet: [983, 712] } },
    { crop: [1640, 18, 1924, 717], pins: { harness: [1741, 424], guideHand: [1718, 334], brakeHand: [1809, 441], pelvis: [1759, 484], head: [1760, 166], feet: [1776, 705] } },
  ]),
  namrata: definePoseSheet('supportingNamrata', 'right', 720, [
    { crop: [294, 4, 611, 724], pins: { feet: [484, 710], harness: [512, 417], guideHand: [563, 356], brakeHand: [455, 462], head: [461, 172], pelvis: [480, 474] } },
    { crop: [929, 4, 1241, 724], pins: { feet: [1119, 711], harness: [1146, 418], guideHand: [1198, 356], brakeHand: [1091, 463], head: [1095, 170], pelvis: [1116, 474] } },
    { crop: [1557, 4, 1924, 724], pins: { feet: [1753, 710], harness: [1779, 419], gestureHand: [1877, 327], brakeHand: [1726, 462], head: [1730, 172], pelvis: [1749, 476] } },
  ]),
  flora: definePoseSheet('supportingFlora', 'right', 850, [
    { crop: [168, 9, 617, 720], pins: { harness: [400, 450], pelvis: [409, 540], head: [389, 154], feet: [383, 691], leftHand: [212, 242], rightHand: [557, 110], leftFoot: [280, 684], rightFoot: [484, 691] } },
    { crop: [820, 10, 1297, 719], pins: { harness: [1083, 448], pelvis: [1091, 538], head: [1052, 174], feet: [1060, 688], leftHand: [866, 241], rightHand: [1212, 110], leftFoot: [964, 683], rightFoot: [1157, 689] } },
    { crop: [1522, 13, 2011, 719], pins: { harness: [1793, 448], pelvis: [1801, 538], head: [1765, 174], feet: [1772, 688], leftHand: [1565, 243], rightHand: [1921, 111], leftFoot: [1672, 685], rightFoot: [1873, 689] } },
  ]),
  friso: definePoseSheet('supportingFriso', 'left', 705, [
    // Both soles have the same silhouette in each drawing, translated by 724
    // and 1410 source pixels. Use the same mid-stance origin at the sole line.
    { crop: [173, 4, 501, 721], pins: { feet: [385, 717], pelvis: [403, 504], tool: [207, 340], guideHand: [280, 359], head: [389, 161] } },
    { crop: [898, 0, 1214, 721], pins: { feet: [1109, 717], pelvis: [1083, 504], tool: [925, 357], guideHand: [953, 283], head: [1064, 164] } },
    { crop: [1593, 4, 1900, 721], facing: 'right', pins: { feet: [1795, 717], pelvis: [1787, 504], tool: [1622, 284], guideHand: [1685, 337], head: [1785, 162] } },
  ]),
};

export const supportingArtAssets: Record<string, string> = {
  storyPoses: 'assets/characters/story-poses.png',
  cutaways: 'assets/ui/cutaways.png',
  enricoTimelapse: 'assets/characters/enrico-timelapse.png',
  supportingYingruo: 'assets/characters/supporting-yingruo.png',
  supportingNamrata: 'assets/characters/supporting-namrata.png',
  supportingFriso: 'assets/characters/supporting-friso.png',
  supportingFlora: 'assets/characters/supporting-flora.png',
};
