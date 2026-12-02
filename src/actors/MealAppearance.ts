import type { Assets, Point, ScriptPresentation } from '../core/types';
import { activityContactScale } from '../content/scaleProfiles';
import { definePoseSheet } from './supportingArt';
import type { RawFrame } from './supportingArt';
import type { SupportingArt, SupportingFrame } from './SupportingCharacters';

type MealActor = 'nur' | 'enrico' | 'yugo' | 'family';
type Presentation = Pick<ScriptPresentation, 'meal' | 'phone' | 'sushiSteal'>;

function frames(columns: number, pelvis: readonly (readonly [number, number])[],
  tool?: { column: number; point: readonly [number, number] },
  edges?: readonly number[]): RawFrame[] {
  const width = 2172 / columns;
  return pelvis.map(([x, y], column) => ({
    crop: [edges?.[column] ?? column * width, 0, edges?.[column + 1] ?? (column + 1) * width, 724],
    pins: { pelvis: [x, y], ...(tool?.column === column ? { tool: tool.point } : {}) },
  }));
}

/** Registered whole upper-body poses, occluded naturally by the existing table.
 * Source density is normalized once; all adults use the shared chair plane. */
const art: Record<MealActor, SupportingArt> = {
  nur: definePoseSheet('mealNur', 'right', 750, frames(4,
    [[244, 570], [787, 570], [1330, 570], [1867, 570]],
    { column: 3, point: [2033, 424] }, [0, 543, 1075, 1580, 2172])),
  enrico: definePoseSheet('mealEnrico', 'right', 850, frames(3,
    [[370, 625], [1050, 625], [1772, 625]])),
  yugo: definePoseSheet('mealYugo', 'right', 1100, frames(3,
    [[350, 730], [1074, 730], [1798, 730]])),
  family: definePoseSheet('mealFamily', 'right', 800, frames(3,
    [[275, 690], [999, 690], [1723, 690]],
    { column: 1, point: [1020, 422] })),
};
const stealArt = definePoseSheet('mealFamilySteal', 'right', 800, frames(3,
  [[275, 690], [999, 690], [1723, 690]]));

function stealing(presentation: Presentation): boolean {
  const steal = presentation.sushiSteal;
  return !!steal && steal.elapsedMs < steal.durationMs;
}

export const MEAL_SEATS: Record<MealActor, Point & { adultHeight: number }> = {
  // Nur sits beside Natsumi so the authored phone pass is a short shared-table
  // gesture, rather than an object travelling across the other two adults.
  nur: { x: 1136, y: 630, adultHeight: 208 },
  enrico: { x: 968, y: 605, adultHeight: 222 },
  yugo: { x: 784, y: 605, adultHeight: 222 },
  family: { x: 1370, y: 662, adultHeight: 208 },
};

function scale(who: MealActor): number {
  const contact = MEAL_SEATS[who];
  return activityContactScale('osaka-sushi', 'chair', contact.y) * contact.adultHeight / 208;
}

function pin(who: MealActor, frame: SupportingFrame, name: 'pelvis' | 'tool'): Point {
  const origin = frame.pins.pelvis!, local = frame.pins[name] ?? origin;
  const seat = MEAL_SEATS[who], size = scale(who);
  return { x: seat.x + (local.x - origin.x) * size, y: seat.y + (local.y - origin.y) * size };
}

/** Exactly one phone: held in a complete pose at either end, one independent
 * rigid object sliding across the table during the middle of the transfer. */
export function mealPhone(presentation: Presentation) {
  const meal = presentation.meal;
  const from = pin('nur', art.nur.frames[3], 'tool');
  const to = pin('family', art.family.frames[1], 'tool');
  const passing = meal.phase === 'phone-pass';
  const progress = passing ? Math.min(1, meal.elapsedMs / Math.max(1, meal.durationMs)) : 1;
  const transfer = Math.max(0, Math.min(1, (progress - .16) / .68));
  const ease = (value: number) => {
    const t = Math.max(0, Math.min(1, value));
    return t * t * (3 - 2 * t);
  };
  // A short lower/slide/lift on the clear near edge of the existing tabletop.
  // Whole held poses and their measured endpoints retain the source timing.
  const lower = ease(transfer / .18), slide = ease((transfer - .18) / .64);
  const lift = ease((transfer - .82) / .18), tableY = 674;
  const onTable = transfer >= .18 && transfer <= .82;
  const contact = transfer < .18 ? lower : transfer > .82 ? 1 - lift : 1;
  const visible = presentation.phone;
  return { visible, passing, progress, from, to,
    heldBy: !visible ? null : passing && progress < .16 ? 'nur' : passing && progress < .84 ? null : 'natsumi',
    moving: visible && passing && progress >= .16 && progress < .84,
    onTable, contact, tableY,
    position: { x: from.x + (to.x - from.x) * slide,
      y: transfer < .18 ? from.y + (tableY - from.y) * lower
        : transfer > .82 ? tableY + (to.y - tableY) * lift : tableY },
    rotation: lift * Math.PI / 2,
  };
}

export function mealFrame(who: MealActor, presentation: Presentation): number {
  const meal = presentation.meal, phone = mealPhone(presentation);
  const active = meal.elapsedMs < meal.durationMs;
  if (who === 'family') {
    if (stealing(presentation)) return Math.min(2, Math.floor(presentation.sushiSteal!.elapsedMs / 800));
    if (meal.phase === 'care' && active) return 2;
    return phone.heldBy === 'natsumi' ? 1 : 0;
  }
  if (who === 'nur' && phone.heldBy === 'nur') return 3;
  if (!active || meal.speaker !== who) return 0;
  if (who === 'nur') return meal.phase === 'eat' ? 1 : meal.phase === 'drink' ? 2 : 0;
  if (who === 'enrico') return meal.phase === 'drink' ? 1 : meal.phase === 'eat' ? 2 : 0;
  return meal.phase === 'drink' ? 1 : meal.phase === 'look' ? 2 : 0;
}

export function drawMealCharacter(c: CanvasRenderingContext2D, assets: Assets,
  who: MealActor, presentation: Presentation): void {
  const sheet = who === 'family' && stealing(presentation) ? stealArt : art[who], image = assets[sheet.asset];
  if (!image) return;
  const frame = sheet.frames[mealFrame(who, presentation)], origin = frame.pins.pelvis!;
  const seat = MEAL_SEATS[who], size = scale(who);
  c.save(); c.translate(seat.x, seat.y); c.scale(size, size);
  c.imageSmoothingEnabled = false;
  c.drawImage(image, frame.source.x, frame.source.y, frame.source.w, frame.source.h,
    -origin.x, -origin.y, frame.width, frame.height); c.restore();
}

export function drawMealPhone(c: CanvasRenderingContext2D, presentation: Presentation): void {
  const phone = mealPhone(presentation);
  if (!phone.moving) return;
  c.save(); c.fillStyle = 'rgba(39,25,18,.22)';
  c.globalAlpha = phone.contact; c.shadowColor = 'rgba(39,25,18,.22)'; c.shadowBlur = 4;
  c.beginPath(); c.ellipse(phone.position.x, phone.tableY + 2, 25, 4, 0, 0, Math.PI * 2); c.fill(); c.restore();
  c.save(); c.translate(phone.position.x, phone.position.y); c.rotate(phone.rotation);
  c.fillStyle = '#292a2d'; c.strokeStyle = '#aeaaa1'; c.lineWidth = 1;
  c.beginPath(); c.roundRect(-23, -11, 46, 22, 4); c.fill(); c.stroke();
  c.fillStyle = '#d8dfd8'; c.fillRect(-17, -7, 34, 14); c.restore();
}

export function mealSnapshot(presentation: Presentation) {
  return { phone: mealPhone(presentation), actors: [
    ...(['nur', 'enrico', 'yugo', 'family'] as const).map(who => ({
      id: who === 'family' ? 'natsumi' : who, asset: who === 'family' && stealing(presentation) ? stealArt.asset : art[who].asset,
      frame: mealFrame(who, presentation), pelvis: { x: MEAL_SEATS[who].x, y: MEAL_SEATS[who].y },
      scale: scale(who), uprightEquivalentHeight: 208 * scale(who),
    })),
    { id: 'naru', asset: stealing(presentation) ? stealArt.asset : 'mealFamily', sharesCompletePoseWith: 'natsumi',
      frame: mealFrame('family', presentation), pelvis: { x: 1472, y: 662 },
      scale: scale('family'), uprightEquivalentHeight: 94 * scale('family') },
  ] };
}

export const mealAssets: Record<string, string> = {
  mealFamilySteal: 'assets/characters/meal-family-steal.png',
  mealNur: 'assets/characters/meal-nur.png', mealEnrico: 'assets/characters/meal-enrico.png',
  mealYugo: 'assets/characters/meal-yugo.png', mealFamily: 'assets/characters/meal-family.png',
};
