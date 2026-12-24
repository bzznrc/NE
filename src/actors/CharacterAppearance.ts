import type { Assets, Direction } from '../core/types';
import type { Game } from '../core/Game';
import { ATLAS_SCALE, PROTAGONIST_HEIGHT, uprightFromHead } from './castProportions';
import { ATLAS_CELL_HEIGHT, ATLAS_CELL_WIDTH, ATLAS_FOOT_PIVOT_Y, ATLAS_PIVOT_X, ATLAS_SEAT_PIVOT_Y, characterSourceRect } from './atlasLayout';

export type Protagonist = 'nur' | 'enrico';
export type Outfit = 'everyday' | 'city' | 'active' | 'water';

/** Identity and physical dimensions are invariant across clothing and poses. */
export const CHARACTERS = {
  nur: { adultHeight: PROTAGONIST_HEIGHT.nur, hair: 'dark, softly parted bob just above the shoulders', glasses: 'wide rounded-square lenses with thin bronze rims' },
  enrico: { adultHeight: PROTAGONIST_HEIGHT.enrico, hair: 'tapered sides with a swept dark blond wave on top', glasses: 'dark brown rounded panto rims' },
} as const;

export const OUTFITS: Record<Outfit, { label: string; description: string }> = {
  everyday: { label: 'Everyday', description: 'Nur wears a black tank and dark cropped trousers. Enrico wears a white T-shirt and straight blue trousers. Both wear white tennis shoes.' },
  city: { label: 'City', description: 'Nur wears a short blue-grey blazer and dark trousers. Enrico wears a navy jacket over a light-blue Oxford and brown chinos. Both wear white tennis shoes.' },
  active: { label: 'Climbing', description: 'Both wear grey technical tops, climbing trousers and harnesses. Their lace-up climbing shoes have dark rubber toes, with light grey accents for Nur and dark grey for Enrico. He wears his navy cap.' },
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
 nurSurf: { asset:'nurSurf', width:156, height:130, pivotX:78, pivotY:125, adultHeight:uprightFromHead(36.5) },
 enricoWind: {
  asset:'enricoWind', width:83, height:113, pivotX:41.5, pivotY:112, adultHeight:uprightFromHead(34.5),
  // Measured hands in the logical draw box; raster density is independent.
  frontGrip:{x:8.5,y:39.5}, rearGrip:{x:23,y:46.5},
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
 grips:[{x:-47,y:-87},{x:108,y:-87}],
 paddle: { width: 28, height: 154, gripInset: 5, waterline: -4 },
} as const;

export const appearanceAssets: Record<string, string> = {};
appearanceAssets.enricoTurin = 'assets/characters/enrico-turin-walk.png';

export function grownInTurin(game: Game): boolean {
  return game.location.id === 'turin-apartment' && game.scriptSectionCompleted('visit');
}

appearanceAssets.nurFacepalm = 'assets/ui/nur-facepalm.png';
appearanceAssets.couchGaming = 'assets/characters/couch-gaming.png';
appearanceAssets.couchHighFive = 'assets/characters/couch-high-five.png';
appearanceAssets.quietSeats = 'assets/characters/quiet-seats.png';
appearanceAssets.icecreamHolding = 'assets/characters/icecream-holding.png';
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
  atlas?: string;
}

/** Atlas poses share the same cell. A fixed seat can register its pelvis. */
export function drawCharacter(c: CanvasRenderingContext2D, assets: Assets, p: CharacterDraw): void {
  const key = p.atlas ?? outfitAsset(p.who, p.outfit), image = assets[key];
  if (!image) throw new Error(`Missing registered character atlas: ${key}`);
  // Concon House has two complete seated cells with the same pivots as the floor atlas.
  const source = key === 'quietSeats'
    ? { x: p.who === 'nur' ? 0 : image.width / 2, y: 0, width: image.width / 2, height: image.height }
    : characterSourceRect(image, p.frame, key === 'enricoTimelapse');
  const pivotY = p.contact === 'seat' ? ATLAS_SEAT_PIVOT_Y : ATLAS_FOOT_PIVOT_Y;
  c.save();
  c.translate(Math.round(p.x), Math.round(p.y));
  const scale = p.scale * ATLAS_SCALE[p.who];
  c.scale(p.direction === 'left' ? -scale : scale, scale);
  // Raster density is independent of the logical cell, pivot and human scale.
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.drawImage(image, source.x, source.y, source.width, source.height,
    -ATLAS_PIVOT_X, -pivotY, ATLAS_CELL_WIDTH, ATLAS_CELL_HEIGHT);
  c.restore();
}
