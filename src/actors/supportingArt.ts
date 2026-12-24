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
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.drawImage(image, x, y, w, h, -origin.x, -origin.y, frame.width, frame.height);
  c.restore();
}

// All cells have the same upright-equivalent scale, including the three
// pairs on the sofa. Their soles share y=416, their hips sit on the cushion.
export const sofaPoses = {
  interview: { nur: 18, enrico: 21 },
  rejection: { nur: 19, enrico: 22 },
  applications: { nur: 20, enrico: 23 },
} as const;
export function storyPose(index: number) {
  const x = index % 5 * 256, y = Math.floor(index / 5) * 432;
  const seated = index >= 18 && index <= 23;
  return definePoseSheet('storyPoses', [11, 14, 15].includes(index) ? 'left' : 'right', 400, [{
    crop: [x, y, x + 256, y + 432],
    pins: { feet: [x + 128, y + 416], head: [x + 128, y + 74],
      pelvis: [x + 128, y + (seated ? 282 : 245)] },
  }]);
}

// The upright belayers share a sheet. Their grips stay fixed to the
// drawing even as perspective, mirroring or a lean changes the projection.
export const enricoBelay = definePoseSheet('supportingNamrata', 'right', 516, [{
  crop: [0, 0, 362, 543],
  pins: { feet: [170, 533], harness: [192, 303], guideHand: [287, 202],
    brakeHand: [109, 345], head: [173, 121], pelvis: [175, 340] },
}]);

export const supportingArt: Partial<Record<SupportingCharacterId, SupportingArt>> = {
  yingruo: definePoseSheet('supportingYingruo', 'left', 570, [
    { crop: [0,0,362,543], pins: { harness:[171,285], guideHand:[151,222], brakeHand:[218,298], pelvis:[188,321], head:[201,121], feet:[89,505] } },
    { crop: [362,0,724,543], pins: { harness:[530,285], guideHand:[514,222], brakeHand:[582,298], pelvis:[549,321], head:[559,121], feet:[450,505] } },
    { crop: [724,0,1086,543], pins: { harness:[882,285], guideHand:[869,222], brakeHand:[933,298], pelvis:[900,321], head:[918,121], feet:[898,505] } },
  ]),
  'yingruo-belayer': definePoseSheet('supportingNamrata', 'left', 516, [{
    crop: [362,0,724,543], pins: { feet:[550,533], harness:[564,289], guideHand:[440,205],
      brakeHand:[627,330], head:[543,117], pelvis:[550,335] },
  }]),
  namrata: definePoseSheet('supportingNamrata', 'right', 515, [
    { crop: [724,0,1086,543], pins: { feet:[911,532], harness:[936,315], guideHand:[970,272], brakeHand:[886,343], head:[899,110], pelvis:[914,350] } },
    { crop: [1086,0,1448,543], pins: { feet:[1264,532], harness:[1284,315], guideHand:[1317,272], brakeHand:[1237,343], head:[1245,110], pelvis:[1263,350] } },
    { crop: [1448,0,1810,543], pins: { feet:[1644,516], harness:[1668,297], gestureHand:[1737,229], brakeHand:[1626,325], head:[1621,96], pelvis:[1646,340] } },
  ]),
  flora: definePoseSheet('supportingFlora', 'right', 575, [
    { crop: [0,0,525,512], pins: { harness:[320,309], pelvis:[316,352], head:[303,97], feet:[310,471], leftHand:[191,154], rightHand:[420,73], leftFoot:[252,461], rightFoot:[368,462] } },
    { crop: [525,0,987,512], pins: { harness:[766,310], pelvis:[765,352], head:[733,120], feet:[751,471], leftHand:[630,161], rightHand:[858,85], leftFoot:[699,461], rightFoot:[817,462] } },
    { crop: [987,0,1536,512], pins: { harness:[1208,312], pelvis:[1207,352], head:[1177,135], feet:[1196,471], leftHand:[1063,169], rightHand:[1294,95], leftFoot:[1145,461], rightFoot:[1257,462] } },
  ]),
  friso: definePoseSheet('supportingFriso', 'left', 400, [
    { crop:[0,0,256,432], pins:{ feet:[128,416], pelvis:[128,254], tool:[56,241], guideHand:[89,248], head:[125,91] } },
    // The spoon shaft crosses the sauce at this pin. Its bowl sits inside the pan.
    { crop:[256,0,512,432], pins:{ feet:[413,416], pelvis:[413,254], tool:[303,198], guideHand:[317,174], head:[412,91] } },
    { crop:[512,0,768,432], facing:'right', pins:{ feet:[640,416], pelvis:[640,254], tool:[572,116], guideHand:[596,179], head:[628,91] } },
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
