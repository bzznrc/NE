import type { Assets, Direction } from '../core/types';

export type Protagonist = 'nur' | 'enrico';
export type Outfit = 'everyday' | 'city' | 'active' | 'water';

/** Identity and physical dimensions are invariant across clothing and poses. */
export const CHARACTERS = {
  nur: { adultHeight: 208, hair: 'dark brown', glasses: 'round dark rims' },
  enrico: { adultHeight: 222, hair: 'short fair/wavy', glasses: 'fine brown rims' },
} as const;

export const OUTFITS: Record<Outfit, { label: string; description: string }> = {
  everyday: { label: 'Everyday', description: 'Black tank and cropped trousers / blue checked shirt and jeans.' },
  city: { label: 'City', description: 'Long teal cardigan / camel blazer, tailored trousers and closed shoes.' },
  active: { label: 'Sports', description: 'Technical T-shirts, running shorts and trainers; Enrico wears a baseball cap.' },
  water: { label: 'Water sports', description: 'Teal / ochre shorty wetsuits and water shoes; flotation is contextual.' },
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
  'tokyo-night': 'city',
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
 grips:[{x:-48,y:-105},{x:99,y:-103}],
} as const;

export const appearanceAssets: Record<string, string> = {};
for (const who of ['nur', 'enrico'] as const) {
  for (const outfit of ['city', 'active', 'water'] as const) {
    appearanceAssets[outfitAsset(who, outfit)] = `assets/characters/${who}-${outfit}.png`;
  }
  appearanceAssets[`${who}-climb-rear`] = `assets/characters/${who}-climb-rear.png`;
}

export interface CharacterDraw {
  who: Protagonist;
  outfit: Outfit;
  frame: number;
  x: number;
  y: number;
  scale: number;
  direction: Direction;
}

/** All ordinary poses keep the same transparent cell and ground registration. */
export function drawCharacter(c: CanvasRenderingContext2D, assets: Assets, p: CharacterDraw): void {
  const image = assets[outfitAsset(p.who, p.outfit)] ?? assets[p.who];
  c.save();
  c.translate(Math.round(p.x), Math.round(p.y));
  c.scale(p.direction === 'left' ? -p.scale : p.scale, p.scale);
  // Raster density is independent of the logical cell, pivot and human scale.
  const density = image.width / (176 * 10);
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.drawImage(image, p.frame * 176 * density, 0, 176 * density, 256 * density, -88, -246, 176, 256);
  c.restore();
}
