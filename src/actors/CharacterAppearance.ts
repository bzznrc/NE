import type { Assets, Direction } from '../core/types';
import { ATLAS_CELL_HEIGHT, ATLAS_CELL_WIDTH, ATLAS_FOOT_PIVOT_Y, ATLAS_PIVOT_X, ATLAS_SEAT_PIVOT_Y, characterSourceRect } from './atlasLayout';

export type Protagonist = 'nur' | 'enrico';
export type Outfit = 'everyday' | 'city' | 'active' | 'water';

/** Identity and physical dimensions are invariant across clothing and poses. */
export const CHARACTERS = {
  nur: { adultHeight: 208, hair: 'loose shoulder-length dark waves with a centre part', glasses: 'thin warm metal rounded-square rims' },
  enrico: { adultHeight: 222, hair: 'short tapered sides with a medium wavy top/front', glasses: 'dark rounded panto/tortoise rims' },
} as const;

export const OUTFITS: Record<Outfit, { label: string; description: string }> = {
  everyday: { label: 'Everyday', description: 'Nur: black tank, dark cropped trousers and sandals. Enrico: plain light-blue Oxford, brown chinos and navy shoes.' },
  city: { label: 'City', description: 'Nur: short tailored blue-grey blazer and light blouse. Enrico: navy jacket, light-blue Oxford, brown chinos and navy shoes.' },
  active: { label: 'Sports', description: 'Plain grey technical tops, dark shorts and trainers; Enrico retains his navy baseball cap.' },
  water: { label: 'Water sports', description: 'Coordinated black/charcoal shorty suits with grey panels and dark water shoes; flotation is contextual.' },
};

/** A continuous setting keeps one outfit. Tenerife only changes at water entry. */
export const SCENE_OUTFITS: Record<string, Outfit> = {
  'modena-2019': 'everyday',
  'windsor-town': 'city',
  'windsor-long-walk': 'city',
  'turin-square': 'city',
  'turin-apartment': 'everyday',
  'wembley-olympic-way': 'city',
  'vonder-apartment': 'everyday',
  'vonder-common': 'everyday',
  'castle-garden': 'active',
  'castle-top-rope': 'active',
  'tokyo-night': 'everyday',
  'osaka-sushi': 'everyday',
  'toya-lake': 'water',
  'toya-farm': 'everyday',
  'amsterdam-canal': 'city',
  'amsterdam-apartment': 'everyday',
  'tenerife-coast': 'everyday',
};

export const outfitForScene = (sceneId: string): Outfit => SCENE_OUTFITS[sceneId] ?? 'everyday';
export const outfitAsset = (who: Protagonist, outfit: Outfit): string =>
  outfit === 'everyday' ? who : `${who}-${outfit}`;

/** Pose measurements are source-art units, independent of environmental scale.
 * Water fallback metrics are standing-equivalent adults, never the sail bounds. */
export const ACTIVITY_POSES = {
 nurSurf: { asset:'nurSurf', width:156, height:125, pivotX:78, pivotY:120, adultHeight:148 },
 enricoWind: {
  asset:'enricoWind', width:75, height:113, pivotX:37.5, pivotY:112, adultHeight:148,
  // Measured hands in the logical draw box; raster density is independent.
  frontGrip:{x:6.5,y:39}, rearGrip:{x:23,y:45.5},
  boomClew:{x:-115,y:-77}, boomOuterControl:{x:-74,y:-80}, boomInnerControl:{x:-60,y:-62},
 },
} as const;

export function windBoomContacts() {
 const pose=ACTIVITY_POSES.enricoWind;
 const local=(point:{readonly x:number;readonly y:number})=>({x:point.x-pose.pivotX,y:point.y-pose.pivotY});
 return {front:local(pose.frontGrip),rear:local(pose.rearGrip),clew:pose.boomClew,outer:pose.boomOuterControl,inner:pose.boomInnerControl};
}

/** One uniformly projected craft; hand grips are in its logical draw space. */
export const CANOE_POSE = {
 width:500,pivotX:250,pivotY:160,
 grips:[{x:-62,y:-101},{x:96,y:-100}],
 paddle: { width: 28, height: 154, gripInset: 5, waterline: 12 },
} as const;

/** One complete authored capsize composition. At this common waterline both
 * people float outside the overturned hull; no seated-body rotation is used. */
export const CANOE_CAPSIZE_POSE = { asset: 'canoeCapsize', width: 500, pivotX: 250,
  pivotY: 500 * 375 / 2172, sourceWidth: 2172, sourceHeight: 724 } as const;

export const appearanceAssets: Record<string, string> = {};
appearanceAssets.nurFacepalm = 'assets/ui/nur-facepalm.png';
appearanceAssets.couchGaming = 'assets/characters/couch-gaming.png';
appearanceAssets.icecreamHolding = 'assets/characters/icecream-holding.png';
appearanceAssets.canoeCapsize = 'assets/characters/canoe-capsize.png';
appearanceAssets.enricoReading = 'assets/characters/enrico-reading.png';
for (const who of ['nur', 'enrico'] as const) {
  for (const outfit of ['city', 'active'] as const) {
    appearanceAssets[outfitAsset(who, outfit)] = `assets/characters/${who}-${outfit}.png`;
  }
}

export interface CharacterDraw {
  who: Protagonist;
  outfit: Outfit;
  frame: number;
  x: number;
  y: number;
  scale: number;
  direction: Direction;
  contact?: 'feet' | 'seat';
}

/** Atlas poses share the same cell. A fixed seat can register its pelvis. */
export function drawCharacter(c: CanvasRenderingContext2D, assets: Assets, p: CharacterDraw): void {
  const key = outfitAsset(p.who, p.outfit), image = assets[key];
  if (!image) throw new Error(`Missing registered character atlas: ${key}`);
  const source = characterSourceRect(image, p.frame);
  const pivotY = p.contact === 'seat' ? ATLAS_SEAT_PIVOT_Y : ATLAS_FOOT_PIVOT_Y;
  c.save();
  c.translate(Math.round(p.x), Math.round(p.y));
  c.scale(p.direction === 'left' ? -p.scale : p.scale, p.scale);
  // Raster density is independent of the logical cell, pivot and human scale.
  c.imageSmoothingEnabled = false;
  c.drawImage(image, source.x, source.y, source.width, source.height,
    -ATLAS_PIVOT_X, -pivotY, ATLAS_CELL_WIDTH, ATLAS_CELL_HEIGHT);
  c.restore();
}
