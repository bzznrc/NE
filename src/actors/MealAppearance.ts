import type { Assets, Point, ScriptPresentation } from '../core/types';
import { activityContactScale } from '../content/scaleProfiles';
import { REFERENCE_BODY_HEIGHT } from '../systems/SceneScale';
import { CHARACTER_ART } from './Actor';
import { CHARACTERS, drawCharacter, outfitAsset, outfitForScene, type Protagonist } from './CharacterAppearance';
import { definePoseSheet, drawRegisteredPose } from './supportingArt';
import type { RawFrame } from './supportingArt';
import type { SupportingArt, SupportingFrame } from './SupportingCharacters';
import { effectOpacity } from '../systems/SceneEffects';

type MealActor = 'nur' | 'enrico' | 'yugo' | 'family';
type Presentation = Pick<ScriptPresentation, 'meal' | 'effects' | 'sushiSteal'>;
const sceneId = 'osaka-sushi';
const seatingOrder = ['nur', 'enrico', 'yugo', 'family'] as const;

function familyFrames(pelvis: readonly (readonly [number, number])[],
  tool?: { column: number; point: readonly [number, number] }): RawFrame[] {
  const width = 724;
  return pelvis.map(([x, y], column) => ({
    crop: [column * width, 0, (column + 1) * width, 724],
    pins: { pelvis: [x, y], ...(tool?.column === column ? { tool: tool.point } : {}) },
  }));
}

/** Protagonists reuse the floor-atlas chair pose. These complete sheets cover
 * only distinct prop gestures and the independent guests. */
const art: Record<MealActor, SupportingArt> = {
  nur: definePoseSheet('mealNur', 'right', 750, [
    { crop: [0, 0, 532, 724], pins: { pelvis: [244, 570] } },
    { crop: [532, 0, 1124, 724], pins: { pelvis: [819, 570], tool: [985, 424] } },
  ]),
  enrico: definePoseSheet('mealEnrico', 'right', 850, [
    { crop: [0, 0, 724, 724], pins: { pelvis: [326, 625] } },
  ]),
  yugo: definePoseSheet('mealYugo', 'right', 1100, familyFrames(
    [[350, 730], [1074, 730], [1798, 730]])),
  family: definePoseSheet('mealFamily', 'right', 800, familyFrames(
    [[275, 690], [999, 690], [1723, 690]],
    { column: 1, point: [1020, 422] })),
};
const stealArt = definePoseSheet('mealFamilySteal', 'right', 800, familyFrames(
  [[275, 690], [999, 690], [1723, 690]]));

function stealFrame(presentation: Presentation): number | undefined {
  const steal = presentation.sushiSteal;
  if (steal && steal.elapsedMs < steal.durationMs) {
    return Math.floor(steal.elapsedMs / steal.durationMs * stealArt.frames.length);
  }
}

const seats: Record<MealActor, Point & { adultHeight: number }> = {
  // Nur sits beside Natsumi so the authored phone pass is a short shared-table
  // gesture, rather than an object travelling across the other two adults.
  nur: { x: 1136, y: 630, adultHeight: CHARACTERS.nur.adultHeight },
  // Whole-pose registrations put relaxed hands at the real wood edge. The
  // family uses the lower high-chair tray contact, independently of that edge.
  enrico: { x: 968, y: 625, adultHeight: CHARACTERS.enrico.adultHeight },
  yugo: { x: 784, y: 617, adultHeight: 222 },
  family: { x: 1356, y: 682, adultHeight: 208 },
};

function chairScale(who: MealActor): number {
  return activityContactScale(sceneId, 'chair', seats[who].y);
}

function scale(who: MealActor): number {
  return chairScale(who) * seats[who].adultHeight / REFERENCE_BODY_HEIGHT;
}

function pin(who: MealActor, frame: SupportingFrame, name: 'pelvis' | 'tool'): Point {
  const origin = frame.pins.pelvis!, local = frame.pins[name] ?? origin;
  const seat = seats[who], size = scale(who);
  return { x: seat.x + (local.x - origin.x) * size, y: seat.y + (local.y - origin.y) * size };
}

/** Furniture occlusion leaves the complete drawing's plate and reaching hand
 * on top of the table. These are source-space clearances, not extra body draws. */
export function mealTableClearances(presentation: Presentation): Point[][] {
  const index = stealFrame(presentation);
  if (index === undefined) return [];
  const frame = stealArt.frames[index];
  const unit = frame.width / frame.source.w, origin = frame.pins.pelvis!;
  const seat = seats.family, size = scale('family');
  const project = ([x, y]: readonly number[]): Point => ({
    x: seat.x + (x * unit - origin.x) * size,
    y: seat.y + (y * unit - origin.y) * size,
  });
  // The small plate belongs to the coordinated mother/child source. Its oval
  // boundary keeps the mother's blouse behind the table in all three poses.
  const plate = [[173, 639], [181, 626], [211, 616], [218, 607], [255, 602],
    [288, 614], [322, 623], [339, 638], [323, 652], [287, 663], [222, 664], [188, 652]];
  const clearances = [plate];
  if (index === 1) clearances.push([
    [188, 574], [208, 552], [252, 535], [309, 532], [357, 514], [392, 490],
    [432, 505], [444, 549], [406, 561], [355, 576], [299, 598], [255, 607], [214, 598],
  ]);
  return clearances.map(polygon => polygon.map(project));
}

/** Exactly one phone: held in a complete pose at either end, one independent
 * rigid object sliding across the table during the middle of the transfer. */
export function mealPhone(presentation: Presentation) {
  const meal = presentation.meal;
  const from = pin('nur', art.nur.frames[1], 'tool');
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
  const inUse = presentation.effects.phone === 'in-use';
  return { visible: presentation.effects.phone !== undefined, passing, progress, from, to,
    heldBy: !inUse ? null : passing && progress < .16 ? 'nur' : passing && progress < .84 ? null : 'natsumi',
    moving: inUse && passing && progress >= .16 && progress < .84,
    onTable, contact, tableY,
    position: { x: from.x + (to.x - from.x) * slide,
      y: transfer < .18 ? from.y + (tableY - from.y) * lower
        : transfer > .82 ? tableY + (to.y - tableY) * lift : tableY },
    rotation: lift * Math.PI / 2,
  };
}

function sheetPose(sheet: SupportingArt, frame: number) {
  return { asset: sheet.asset, frame, source: sheet.frames[frame] };
}

const outfit = outfitForScene(sceneId);
function seatedPose(who: Protagonist) {
  return { who, asset: outfitAsset(who, outfit), frame: CHARACTER_ART.seated };
}

function mealPose(who: MealActor, presentation: Presentation, phone: ReturnType<typeof mealPhone>) {
  const { phase, elapsedMs, durationMs, speaker } = presentation.meal;
  const active = elapsedMs < durationMs;
  switch (who) {
    case 'family': {
      const steal = stealFrame(presentation);
      if (steal !== undefined) return sheetPose(stealArt, steal);
      return sheetPose(art.family, active && phase === 'care' ? 2 : phone.heldBy === 'natsumi' ? 1 : 0);
    }
    case 'yugo':
      if (!active || speaker !== who) return sheetPose(art.yugo, 0);
      return sheetPose(art.yugo, phase === 'drink' ? 1 : phase === 'look' ? 2 : 0);
    case 'nur':
      if (phone.heldBy === who) return sheetPose(art.nur, 1);
      return active && speaker === who && phase === 'eat' ? sheetPose(art.nur, 0) : seatedPose(who);
    case 'enrico':
      return active && speaker === who && phase === 'drink' ? sheetPose(art.enrico, 0) : seatedPose(who);
  }
}

export function drawMealCharacters(c: CanvasRenderingContext2D, assets: Assets, presentation: Presentation): void {
  const phone = mealPhone(presentation);
  for (const who of seatingOrder) {
    const pose = mealPose(who, presentation, phone), seat = seats[who];
    if ('who' in pose) {
      // The everyday atlas already includes each protagonist's relative height.
      drawCharacter(c, assets, { who: pose.who, outfit, frame: pose.frame, x: seat.x, y: seat.y,
        scale: chairScale(who), direction: 'right', contact: 'seat' });
      continue;
    }
    const image = assets[pose.asset], frame = pose.source;
    if (!image) continue;
    drawRegisteredPose(c, image, frame, seat, frame.pins.pelvis!, scale(who));
  }
}

export function drawMealPhone(c: CanvasRenderingContext2D, presentation: Presentation): void {
  const opacity = effectOpacity(presentation.effects, 'phone');
  if (opacity === 0) return;
  const phone = mealPhone(presentation);
  if (phone.heldBy) return;
  const position = phone.moving ? phone.position : { x: 1304, y: 635 };
  c.save(); c.fillStyle = 'rgba(39,25,18,.22)';
  c.globalAlpha *= opacity * (phone.moving ? phone.contact : 1);
  c.shadowColor = 'rgba(39,25,18,.22)'; c.shadowBlur = 4;
  c.beginPath(); c.ellipse(position.x, (phone.moving ? phone.tableY : position.y) + 2, 25, 4, 0, 0, Math.PI * 2); c.fill(); c.restore();
  c.save(); c.globalAlpha *= opacity; c.translate(position.x, position.y);
  if (phone.moving) c.rotate(phone.rotation); else { c.rotate(.15); c.scale(.72, .6); }
  c.fillStyle = '#292a2d'; c.strokeStyle = '#aeaaa1'; c.lineWidth = 1;
  c.beginPath(); c.roundRect(-23, -11, 46, 22, 4); c.fill(); c.stroke();
  c.fillStyle = phone.moving ? '#d8dfd8' : '#66696b'; c.fillRect(-17, -7, 34, 14); c.restore();
}

export function mealSnapshot(presentation: Presentation) {
  const phone = mealPhone(presentation);
  const actors = seatingOrder.map(who => {
    const { asset, frame } = mealPose(who, presentation, phone);
    const { x, y } = seats[who];
    return { id: who === 'family' ? 'natsumi' : who, asset, frame, pelvis: { x, y },
      scale: scale(who), uprightEquivalentHeight: REFERENCE_BODY_HEIGHT * scale(who) };
  });
  const family = actors[3];
  return { phone, actors: [...actors, {
    ...family, id: 'naru', sharesCompletePoseWith: 'natsumi',
    pelvis: { x: family.pelvis.x + 102, y: family.pelvis.y }, uprightEquivalentHeight: 94 * family.scale,
  }] };
}

export const mealAssets: Record<string, string> = {
  mealFamilySteal: 'assets/characters/meal-family-steal.png',
  mealNur: 'assets/characters/meal-nur.png', mealEnrico: 'assets/characters/meal-enrico.png',
  mealYugo: 'assets/characters/meal-yugo.png', mealFamily: 'assets/characters/meal-family.png',
};
