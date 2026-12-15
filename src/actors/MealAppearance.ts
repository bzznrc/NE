import type { Assets, Point, ScriptPresentation } from '../core/types';
import { activityContactScale } from '../content/scaleProfiles';
import { REFERENCE_BODY_HEIGHT } from '../systems/SceneScale';
import { CHARACTER_ART } from './Actor';
import { CHARACTERS, drawCharacter, outfitAsset, outfitForScene, type Protagonist } from './CharacterAppearance';
import { definePoseSheet, drawRegisteredPose } from './supportingArt';
import type { RawFrame } from './supportingArt';
import type { SupportingArt, SupportingFrame } from './SupportingCharacters';
import { effectOpacity } from '../systems/SceneEffects';
import { drawContactShadow } from '../render/SceneContacts';

type MealActor = 'nur' | 'enrico' | 'yugo' | 'family';
type Presentation = Pick<ScriptPresentation, 'meal' | 'effects' | 'sushiSteal'>;
const sceneId = 'osaka-sushi';
const seatingOrder = ['nur', 'enrico', 'yugo', 'family'] as const;

function familyFrames(seat: readonly [number, number],
  tool?: { column: number; point: readonly [number, number] }): RawFrame[] {
  const width = 860;
  return [0,1,2].map(column => ({
    crop: [column * width, 0, (column + 1) * width, 800],
    pins: { pelvis: [column * width + seat[0], seat[1]],
      ...(tool?.column === column ? { tool: [column * width + tool.point[0], tool.point[1]] as const } : {}) },
  }));
}

/** Protagonists reuse the floor-atlas chair pose. These complete sheets cover
 * only distinct prop gestures and the independent guests. */
const art: Record<MealActor, SupportingArt> = {
  nur: definePoseSheet('mealNur', 'right', 755, [
    { crop: [0, 0, 410, 724], pins: { pelvis: [175, 527] } },
    { crop: [410, 0, 865, 724], pins: { pelvis: [584, 527], tool: [814, 334] } },
  ]),
  enrico: definePoseSheet('mealEnrico', 'right', 755, [
    { crop: [0, 0, 420, 724], pins: { pelvis: [129, 527] } },
  ]),
  yugo: definePoseSheet('mealYugo', 'right', 745, familyFrames([150,494])),
  family: definePoseSheet('mealFamily', 'right', 710, familyFrames([125,486],
    { column: 1, point: [182,270] })),
};
const stealArt = definePoseSheet('mealFamilySteal', 'right', 710, familyFrames([125,486]));

function stealFrame(presentation: Presentation): number | undefined {
  const steal = presentation.sushiSteal;
  if (steal && steal.elapsedMs < steal.durationMs) {
    return Math.floor(steal.elapsedMs / steal.durationMs * stealArt.frames.length);
  }
}

const seats: Record<MealActor, Point & { adultHeight: number }> = {
  // Nur sits beside Natsumi so the authored phone pass is a short shared-table
  // gesture, rather than an object travelling across the other two adults.
  nur: { x: 1094, y: 716, adultHeight: CHARACTERS.nur.adultHeight },
  // Whole-pose registrations put relaxed hands at the real wood edge. The
  // family uses the lower high-chair tray contact, independently of that edge.
  enrico: { x: 899, y: 720, adultHeight: CHARACTERS.enrico.adultHeight },
  yugo: { x: 706, y: 749, adultHeight: 222 },
  family: { x: 1265, y: 717, adultHeight: 208 },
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
function sourcePoint(who: MealActor, frame: SupportingFrame, x: number, y: number): Point {
  const unit = frame.width / frame.source.w, origin = frame.pins.pelvis!;
  const seat = seats[who], size = scale(who);
  return { x: seat.x + (x * unit - origin.x) * size,
    y: seat.y + (y * unit - origin.y) * size };
}

export function mealTableClearances(presentation: Presentation): Point[][] {
  const holder = mealPhone(presentation).heldBy;
  if (holder === 'nur') {
    const frame = art.nur.frames[1];
    // Outline of the extended forearm and handset in the second native crop.
    const arm = [[100,258],[160,281],[176,307],[245,316],[310,300],[342,311],
      [429,309],[441,317],[440,346],[407,369],[370,369],[345,382],[312,384],
      [264,365],[151,367],[112,349],[95,311]];
    return [arm.map(([x,y]) => sourcePoint('nur', frame, x, y))];
  }
  const index = stealFrame(presentation);
  if (holder !== 'natsumi') return [];
  const frame = index === undefined ? art.family.frames[1] : stealArt.frames[index];
  // The sleeve, bent elbow and handset stay connected over the rear edge.
  const hand = index === undefined
    ? [[30,303],[38,264],[53,240],[81,232],[94,254],[85,270],[96,281],
      [98,305],[91,313],[91,329],[106,319],[126,304],[132,282],[149,268],
      [159,266],[166,237],[210,235],[212,241],[199,299],[192,303],[187,316],
      [173,327],[148,334],[138,349],[119,374],[100,390],[82,399],[67,401],
      [57,395],[49,377],[44,354],[40,306]]
    : [[32,313],[41,260],[65,231],[82,231],[98,254],[90,269],[101,283],
      [100,311],[91,323],[91,329],[114,312],[124,287],[141,269],[164,266],
      [179,272],[188,246],[228,247],[222,302],[221,329],[211,359],[195,355],
      [190,338],[179,330],[163,323],[150,324],[144,332],[133,336],[123,351],
      [105,375],[91,391],[71,400],[58,399],[47,391],[40,372],[38,349],[42,314]];
  const clearances = [hand];
  if (index !== undefined) clearances.push([[219,313],[225,283],[238,287],[247,308],
    [241,318],[244,344],[247,367],[242,383],[232,393],[217,394],[207,390],
    [197,376],[193,363],[191,340],[188,332],[172,325],[165,316],[170,308]]);
  if (index !== undefined) clearances.push([[332,391],[343,379],[361,374],[369,364],
    [394,363],[408,374],[430,379],[442,388],[439,400],[416,408],[359,409],[337,402]]);
  if (index === 1) clearances.push([[365,371],[366,354],[378,344],[395,343],[408,351],
    [422,346],[437,351],[440,364],[425,373],[401,374],[448,386],[473,386],[483,401],
    [475,429],[452,427],[410,408],[379,392]]);
  return clearances.map(polygon => polygon.map(([x,y]) => sourcePoint('family', frame, x, y)));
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
  // Stable sole contacts throughout seated gestures. Naru's feet hang above
  // the floor, supported by the high chair.
  for (const who of seatingOrder) {
    const chair = chairScale(who), seat = seats[who];
    const feet = who === 'family' ? sourcePoint(who, art.family.frames[0], 236, 685)
      : who === 'yugo' ? sourcePoint(who, art.yugo.frames[0], 319, 696)
      : { x: seat.x + (who === 'nur' ? 35 : 40) * chair, y: seat.y + 54 * chair };
    drawContactShadow(c, feet.x, feet.y, 31 * chair, 5 * chair, .35);
  }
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
    pelvis: sourcePoint('family', art.family.frames[0], 488, 545), uprightEquivalentHeight: 94 * family.scale,
  }] };
}

export const mealAssets: Record<string, string> = {
  mealFamilySteal: 'assets/characters/meal-family-steal.png',
  mealNur: 'assets/characters/meal-nur.png', mealEnrico: 'assets/characters/meal-enrico.png',
  mealYugo: 'assets/characters/meal-yugo.png', mealFamily: 'assets/characters/meal-family.png',
};
