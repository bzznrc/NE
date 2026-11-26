import type { ContactPin, SupportingArt, SupportingFrame, SupportingCharacterId } from './SupportingCharacters';
import { REFERENCE_BODY_HEIGHT } from '../systems/SceneScale';

export type RawFrame = {
  crop: readonly [number, number, number, number];
  facing?: 'left' | 'right';
  pins: Partial<Record<ContactPin, readonly [number, number]>>;
};

/** Whole source drawings only. Measured pixel pins are converted uniformly to
 * a208px upright-equivalent adult; scene scale and relative height apply once. */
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

export const supportingArt: Partial<Record<SupportingCharacterId, SupportingArt>> = {
  // The hanging pose has bent knees: its upright equivalent includes the
  // extended leg length, rather than treating the shorter visible box as height.
  yingruo: definePoseSheet('supportingYingruo', 'left', 800, [
    { crop: [218, 26, 575, 724], pins: { harness: [404, 427], guideHand: [389, 341], brakeHand: [459, 440], pelvis: [416, 480], head: [427, 183], feet: [302, 710] } },
    { crop: [898, 27, 1248, 722], pins: { harness: [1080, 426], guideHand: [1065, 342], brakeHand: [1135, 440], pelvis: [1093, 490], head: [1107, 182], feet: [982, 712] } },
    { crop: [1626, 18, 1906, 717], pins: { harness: [1723, 424], guideHand: [1700, 334], brakeHand: [1791, 441], pelvis: [1741, 484], head: [1742, 166], feet: [1758, 705] } },
  ]),
  namrata: definePoseSheet('supportingNamrata', 'right', 720, [
    { crop: [310, 4, 611, 722], pins: { feet: [484, 710], harness: [512, 417], guideHand: [563, 356], brakeHand: [455, 462], head: [461, 172], pelvis: [480, 474] } },
    { crop: [926, 4, 1228, 723], pins: { feet: [1106, 711], harness: [1133, 418], guideHand: [1185, 356], brakeHand: [1078, 463], head: [1082, 170], pelvis: [1103, 474] } },
    { crop: [1542, 4, 1890, 722], pins: { feet: [1723, 710], harness: [1749, 419], gestureHand: [1847, 327], brakeHand: [1696, 462], head: [1700, 172], pelvis: [1719, 476] } },
  ]),
  flora: definePoseSheet('supportingFlora', 'right', 850, [
    { crop: [168, 9, 617, 720], pins: { harness: [400, 450], pelvis: [409, 540], head: [389, 154], feet: [383, 691], leftHand: [212, 242], rightHand: [557, 110], leftFoot: [280, 684], rightFoot: [484, 691] } },
    { crop: [818, 10, 1295, 719], pins: { harness: [1081, 448], pelvis: [1089, 538], head: [1050, 174], feet: [1058, 688], leftHand: [864, 241], rightHand: [1210, 110], leftFoot: [962, 683], rightFoot: [1155, 689] } },
    { crop: [1515, 13, 2004, 719], pins: { harness: [1786, 448], pelvis: [1794, 538], head: [1758, 174], feet: [1765, 688], leftHand: [1558, 243], rightHand: [1914, 111], leftFoot: [1665, 685], rightFoot: [1866, 689] } },
  ]),
  friso: definePoseSheet('supportingFriso', 'left', 705, [
    { crop: [173, 4, 501, 721], pins: { feet: [397, 710], pelvis: [403, 504], tool: [207, 340], guideHand: [280, 359], head: [389, 161] } },
    { crop: [898, 0, 1214, 721], pins: { feet: [1083, 710], pelvis: [1083, 504], tool: [925, 357], guideHand: [953, 283], head: [1064, 164] } },
    { crop: [1593, 4, 1900, 721], facing: 'right', pins: { feet: [1783, 710], pelvis: [1787, 504], tool: [1622, 284], guideHand: [1685, 337], head: [1785, 162] } },
  ]),
};

export const supportingArtAssets: Record<string, string> = {
  supportingYingruo: 'assets/characters/supporting-yingruo.png',
  supportingNamrata: 'assets/characters/supporting-namrata.png',
  supportingFriso: 'assets/characters/supporting-friso.png',
  supportingFlora: 'assets/characters/supporting-flora.png',
};
