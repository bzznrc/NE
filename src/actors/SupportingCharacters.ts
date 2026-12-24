import type { Direction, Point } from '../core/types';
import { activityContactScale } from '../content/scaleProfiles';
import { REFERENCE_BODY_HEIGHT, type ContactPlane } from '../systems/SceneScale';
import { effectOpacity, holdEffect, releaseEffect, updateEffects, type SceneEffects } from '../systems/SceneEffects';
import { PROTAGONIST_HEIGHT } from './castProportions';
import { supportingArt, storyPose } from './supportingArt';

export type SupportingCharacterId = 'yingruo' | 'flora' | 'namrata' | 'friso'
  | 'yingruo-belayer' | 'ale' | 'lily' | 'candice' | 'aeneias' | 'mathilde' | 'vasilis' | 'lisa' | 'alina'
  | 'shradha' | 'james' | 'alessia' | 'fede' | 'pat'
  | 'yugo' | 'natsumi' | 'naru' | 'ollie' | 'sophie' | 'jonathan' | 'paul';
export type SupportingPose = 'idle' | 'walking' | 'seated' | 'gesturing' | 'hanging' | 'squatting' | 'belaying' | 'cooking';
export type SupportingExpression = 'neutral' | 'speaking' | 'concentrating' | 'worried' | 'reassuring' | 'looking-down';
export type ContactPin = 'feet' | 'pelvis' | 'harness' | 'guideHand' | 'brakeHand' | 'gestureHand' | 'tool' | 'head'
  | 'leftHand' | 'rightHand' | 'leftFoot' | 'rightFoot';

export interface SupportingFrame {
  column: number;
  facing?: Direction;
  source: { x: number; y: number; w: number; h: number };
  width: number;
  height: number;
  pins: Partial<Record<ContactPin, Point>>;
}
export interface SupportingArt {
  asset: string;
  facing: Direction;
  uprightSourceHeight: number;
  frames: SupportingFrame[];
}
export interface SupportingCharacter {
  id: SupportingCharacterId;
  name: string;
  adultHeight: number;
  heightProvisional?: boolean;
  referenceStatus: 'provided' | 'pending' | 'description-only' | 'existing-approved-art';
  referenceNote: string;
  /** Authoring provenance, never loaded by the runtime asset loader. */
  visualSpecification?: string;
  artStatus: 'reference-draft' | 'placeholder' | 'pending';
  art?: SupportingArt;
  poses: Partial<Record<SupportingPose, readonly number[]>>;
}

const pins = (): SupportingFrame['pins'] => ({
  feet: { x: 88, y: 246 }, pelvis: { x: 88, y: 177 }, harness: { x: 88, y: 164 },
  guideHand: { x: 64, y: 137 }, brakeHand: { x: 101, y: 190 },
  gestureHand: { x: 64, y: 137 },
  tool: { x: 44, y: 123 }, head: { x: 88, y: 49 },
});
const pending = (id: SupportingCharacterId, name: string): SupportingCharacter => ({
  id, name, adultHeight: 208, heightProvisional: true,
  referenceStatus: 'pending', referenceNote: 'Reference photograph and dedicated artwork are pending.',
  artStatus: 'pending', art: supportingArt[id], poses: {},
});

// Heights are estimates at the same floor depth as Nur (196) and Enrico (222).
// The photos determine the drawings. SceneScale applies perspective once.
function guest(id: SupportingCharacterId, name: string, index: number, adultHeight: number): SupportingCharacter {
  return { id, name, adultHeight, heightProvisional: true, referenceStatus: 'provided',
    referenceNote: 'Author-identified Vonder group, December 2026. Height estimated from the group and script.',
    artStatus: 'reference-draft', art: storyPose(index),
    visualSpecification: 'art-source/characters/study/masters.json', poses: { idle: [0] } };
}

/** Appearance lives here, never inside event code. Cells contain complete bodies;
 * pose indices and measured source pins are the only art-replacement contract.
 * The reference photographs themselves are deliberately not runtime assets. */
export const supportingCharacters: Record<SupportingCharacterId, SupportingCharacter> = {
  yingruo: {
    id: 'yingruo', name: 'Yingruo', adultHeight: 232, referenceStatus: 'provided',
    referenceNote: 'Yingruo is a tall woman with black hair, as explicitly corrected by the user on 26 November 2026. No moustache or facial hair.',
    visualSpecification: 'art-source/characters/study/prompts.json',
    artStatus: 'reference-draft', art: supportingArt.yingruo,
    poses: { idle: [0], hanging: [0, 2], gesturing: [1] },
  },
  namrata: {
    id: 'namrata', name: 'Namrata', adultHeight: 208, referenceStatus: 'provided',
    referenceNote: 'User-identified Namrata in the two photographs supplied 26 November 2026.',
    visualSpecification: 'art-source/characters/study/prompts.json',
    artStatus: 'reference-draft', art: supportingArt.namrata,
    poses: { idle: [0], belaying: [0, 1], gesturing: [2] },
  },
  friso: {
    id: 'friso', name: 'Friso', adultHeight: 232, referenceStatus: 'provided',
    referenceNote: 'Author photo, striped cream sweater without the jacket.',
    visualSpecification: 'art-source/characters/study/prompts.json',
    artStatus: 'reference-draft', art: supportingArt.friso,
    poses: { idle: [0], cooking: [1], gesturing: [2] },
  },
  flora: {
    ...pending('flora', 'Flora'), referenceStatus: 'provided', artStatus: 'reference-draft',
    referenceNote: 'User identified Flora as the short blonde-haired person at top right of the star photograph and kneeling in the centre of the climbing group photograph.',
    visualSpecification: 'art-source/characters/study/prompts.json',
    art: supportingArt.flora, poses: { idle: [0], squatting: [0], gesturing: [2] },
  },
  'yingruo-belayer': {
    ...pending('yingruo-belayer', 'Alessia'), referenceStatus: 'provided', artStatus: 'reference-draft',
    referenceNote: 'Author-supplied portrait. Long chestnut ponytail, teal shirt and harness.',
    visualSpecification: 'art-source/characters/study/prompts.json',
    poses: { idle: [0], belaying: [0] },
  },
  ollie: guest('ollie', 'Ollie', 0, 232),
  sophie: guest('sophie', 'Sophie', 1, 225),
  paul: guest('paul', 'Paul', 2, 218),
  jonathan: guest('jonathan', 'Jonathan', 3, 234),
  lily: guest('lily', 'Lily', 4, 220),
  candice: guest('candice', 'Candice', 5, 194),
  aeneias: guest('aeneias', 'Aeneias', 6, 222),
  mathilde: guest('mathilde', 'Mathilde', 7, 217),
  vasilis: guest('vasilis', 'Vasilis', 8, 218),
  lisa: guest('lisa', 'Lisa', 9, 203),
  alina: guest('alina', 'Alina', 10, 201),
  shradha: guest('shradha', 'Shradha', 25, 211),
  james: guest('james', 'James', 26, 215),
  alessia: guest('alessia', 'Alessia', 27, 208),
  fede: guest('fede', 'Fede', 28, PROTAGONIST_HEIGHT.nur),
  pat: guest('pat', 'Pat', 29, 214),
  ale: {
    id: 'ale', name: 'Ale', adultHeight: 205, referenceStatus: 'provided',
    referenceNote: 'Author photo, burgundy shirt, cream trousers and loafers.',
    visualSpecification: 'art-source/characters/study/prompts.json',
    artStatus: 'reference-draft', art: storyPose(11), poses: { idle: [0] },
  },
  yugo: {
    ...pending('yugo', 'Yugo'), adultHeight: 222,
    referenceStatus: 'existing-approved-art', artStatus: 'reference-draft',
    referenceNote: 'Established game artwork supplies the identity reference. New complete MealAppearance poses are integrated drafts for visual review.',
    visualSpecification: 'art-source/characters/osaka/guests-production.json',
    poses: { seated: [0] },
  },
  natsumi: {
    ...pending('natsumi', 'Natsumi'),
    referenceStatus: 'existing-approved-art', artStatus: 'reference-draft',
    referenceNote: 'Established mother/child game artwork supplies the reference. New coordinated MealAppearance poses are integrated drafts for visual review.',
    visualSpecification: 'art-source/characters/osaka/guests-production.json',
    poses: { seated: [0], gesturing: [0] },
  },
  naru: {
    ...pending('naru', 'Naru'), adultHeight: 94,
    referenceStatus: 'existing-approved-art', artStatus: 'reference-draft',
    referenceNote: 'Established child artwork supplies the reference. The new shared MealAppearance high-chair poses are drafts, never a scaled adult.',
    visualSpecification: 'art-source/characters/osaka/guests-production.json',
    poses: { seated: [0] },
  },
};

export interface SupportingActor {
  id: SupportingCharacterId;
  position: Point;
  contact: 'feet' | 'pelvis' | 'harness';
  plane: ContactPlane;
  pose: SupportingPose;
  expression: SupportingExpression;
  facing: Direction;
  facingBeforePhoto?: Direction;
  elapsedMs: number;
  gestureMs: number;
  visible: boolean;
}
export interface SupportingRope {
  id: string;
  climber: SupportingCharacterId;
  belayer: SupportingCharacterId;
  anchor: Point;
  tension: number;
}
export interface SupportingPresentation {
  sceneId: string;
  actors: SupportingActor[];
  ropes: SupportingRope[];
  holds: { id: string; pin: 'leftHand' | 'rightHand' | 'leftFoot' | 'rightFoot'; position: Point; radius: number }[];
  stove: 'idle' | 'stirring' | 'off-heat';
  /** Zero means the shout has already played while its caption is still up. */
  coverEarsMs?: number;
  effects: SceneEffects<'pan'>;
  elapsedMs: number;
  cueElapsedMs: number;
  lastCue: string;
  lastActorId: string | null;
  speaker: string | null;
  revision: number;
}

// The front-right edge of the painted worktop sits at y456. Keep the pan
// base there, with Friso's planted feet just clear of the bookcase.
export const TURIN_COOK_FEET = { x: 310, y: 585 };
export const TURIN_PAN = { x: 220, y: 443 };

export function stoveOpacity(state: SupportingPresentation): number {
  return effectOpacity(state.effects, 'pan');
}

function actor(id: SupportingCharacterId, x: number, y: number, pose: SupportingPose,
  plane: ContactPlane = 'floor', contact: SupportingActor['contact'] = 'feet', facing: Direction = 'right'): SupportingActor {
  return { id, position: { x, y }, pose, plane, contact, facing, expression: 'neutral', elapsedMs: 0, gestureMs: 0, visible: true };
}
/** Measured centres of the painted blue/green top clips in the registered hall.
 * Live strands share those existing clips; harness/hand/floor contacts stay put. */
export const CASTLE_TOP_CLIPS = { yingruo: { x: 898, y: 206 }, flora: { x: 1162, y: 226 } } as const;

export function createSupportingPresentation(sceneId: string): SupportingPresentation {
  const state: SupportingPresentation = { sceneId, actors: [], ropes: [], holds: [],
    stove: 'idle', effects: {}, elapsedMs: 0, cueElapsedMs: 0, lastCue: '', lastActorId: null, speaker: null, revision: 0 };
  if (sceneId === 'castle-top-rope') {
    state.actors = [actor('yingruo', 900, 418, 'hanging', 'wall', 'harness'),
      // Mirror the complete rear pose so her downward shoulder glance points
      // towards Namrata on the right, with all wall contacts mirrored together.
      actor('flora', 1162, 492, 'squatting', 'wall', 'harness', 'left'),
      actor('namrata', 1268, 820, 'belaying', 'floor', 'feet', 'left'),
      actor('yingruo-belayer', 1056, 802, 'belaying', 'floor', 'feet', 'left')];
    state.ropes = [
      { id: 'yingruo-rope', climber: 'yingruo', belayer: 'yingruo-belayer', anchor: { ...CASTLE_TOP_CLIPS.yingruo }, tension: .45 },
      { id: 'flora-rope', climber: 'flora', belayer: 'namrata', anchor: { ...CASTLE_TOP_CLIPS.flora }, tension: .85 },
    ];
    const flora = state.actors.find(actor => actor.id === 'flora')!;
    const art = supportingCharacters.flora.art;
    if (art) {
      // These are fixed wall props. Average the registered contact across the
      // three complete expressions once; never move holds with animated limbs.
      for (const pin of ['leftHand', 'rightHand', 'leftFoot', 'rightFoot'] as const) {
        const samples = art.frames.filter(frame => frame.pins[pin]).map(frame => supportingPin(state, flora, pin, frame));
        if (!samples.length) continue;
        state.holds.push({ id: `flora-${pin}`, pin, radius: 10,
          position: { x: samples.reduce((sum, point) => sum + point.x, 0) / samples.length,
            y: samples.reduce((sum, point) => sum + point.y, 0) / samples.length + (pin.endsWith('Foot') ? 5 : 0) } });
      }
    }
  } else if (sceneId === 'turin-apartment') {
    state.actors = [actor('friso', TURIN_COOK_FEET.x, TURIN_COOK_FEET.y, 'idle', 'floor', 'feet', 'left'),
      actor('ale', 1070, 727, 'idle', 'floor', 'feet', 'left')];
    for (const guest of state.actors) guest.visible = false;
  } else if (sceneId === 'vonder-common') {
    const standing = (id: SupportingCharacterId, x: number, y: number, facing: Direction = 'right') =>
      actor(id, x, y, 'idle', 'floor', 'feet', facing);
    state.actors = [
      // Keep the door clear for Paul. Fede stands behind the near chair. Pat is in the open aisle.
      standing('vasilis', 162, 682), standing('mathilde', 235, 665, 'left'),
      standing('sophie', 360, 643), standing('ollie', 464, 652, 'left'),
      standing('fede', 112, 869), standing('pat', 431, 925, 'left'),
      standing('paul', 551, 692), standing('james', 796, 681, 'left'),
      // The suspects face Enrico across the open aisle. Friends gather at the bar.
      standing('jonathan', 1002, 749, 'left'), standing('lily', 1098, 776, 'left'),
      standing('shradha', 1178, 765), standing('alessia', 1318, 768, 'left'),
      standing('lisa', 1403, 758), standing('alina', 1561, 778, 'left'),
      standing('candice', 1244, 913), standing('aeneias', 1482, 827, 'left'),
    ];
    state.actors.find(person => person.id === 'paul')!.visible = false;
  }
  return state;
}

/** Called only by the game's existing unpaused simulation clock. */
export function updateSupportingPresentation(state: SupportingPresentation, deltaSeconds: number): void {
  const deltaMs = Math.max(0, Math.min(100, deltaSeconds * 1000));
  state.elapsedMs += deltaMs;
  state.cueElapsedMs += deltaMs;
  if (state.coverEarsMs) {
    state.coverEarsMs = Math.max(0, state.coverEarsMs - deltaMs);
    if (!state.coverEarsMs) {
      state.lastCue = '';
      state.revision++;
    }
  }
  updateEffects(state.effects, deltaMs);
  if (state.stove !== 'idle' && state.effects.pan === undefined) {
    state.stove = 'idle';
    state.revision++;
  }
  for (const actor of state.actors) {
    actor.elapsedMs += deltaMs;
    actor.gestureMs = Math.max(0, actor.gestureMs - deltaMs);
    if (actor.id === 'friso' && actor.pose === 'gesturing' && actor.gestureMs === 0) {
      actor.pose = state.stove === 'stirring' && state.effects.pan === 'in-use' ? 'cooking' : 'idle';
    }
  }
  if (state.lastCue === 'rope-tighten') {
    const rope = state.ropes.find(rope => rope.climber === 'yingruo');
    if (rope) rope.tension = Math.min(1, .45 + state.cueElapsedMs / 1000);
  }
}

export function supportingAnimationActive(state: SupportingPresentation): boolean {
  return state.stove === 'stirring' || typeof state.effects.pan === 'number'
    || state.lastCue === 'rope-tighten' && state.ropes.some(rope => rope.tension < 1)
    || state.actors.some(actor => actor.gestureMs > 0);
}

export function cueSupporting(state: SupportingPresentation, cue: string, actorId?: string, durationMs = 1600): void {
  state.lastCue = cue; state.lastActorId = actorId ?? null; state.cueElapsedMs = 0; state.revision++;
  state.coverEarsMs = cue === 'cover-ears' ? durationMs : undefined;
  const change = (id: string, pose?: SupportingPose, expression?: SupportingExpression, facing?: Direction) => {
    const found = state.actors.find(actor => actor.id === id);
    if (!found) return;
    if (pose) found.pose = pose;
    if (expression) found.expression = expression;
    if (facing) found.facing = facing;
    found.gestureMs = durationMs; found.elapsedMs = 0;
  };
  switch (cue) {
    case 'yingruo-hang': {
      const rope = state.ropes.find(rope => rope.climber === 'yingruo');
      if (rope) rope.tension = .45;
      change('yingruo', 'hanging', 'concentrating');
      break;
    }
    case 'rope-tighten': change('yingruo', 'hanging', 'reassuring'); break;
    case 'flora-squat': change('flora', 'squatting', 'worried'); change('namrata', 'belaying', 'concentrating'); break;
    case 'flora-look-down': change('flora', 'squatting', 'looking-down'); break;
    case 'shout': change(actorId ?? 'yingruo', undefined, 'speaking'); break;
    case 'advise': change(actorId ?? 'namrata', 'belaying', 'speaking'); break;
    case 'react': {
      const target = state.actors.find(actor => actor.id === actorId);
      const preserveContact = target?.plane === 'wall' || target?.pose === 'belaying';
      change(actorId ?? '', preserveContact ? undefined : 'gesturing', 'speaking');
      break;
    }
    case 'carbonara':
    case 'stir':
      state.stove = 'stirring';
      holdEffect(state.effects, 'pan');
      change(cue === 'stir' ? actorId ?? 'friso' : 'friso', 'cooking', 'concentrating', 'left');
      break;
    case 'eggs-off-heat':
      state.stove = 'off-heat';
      holdEffect(state.effects, 'pan');
      change('friso', 'gesturing', 'speaking', 'right');
      break;
    case 'dramatic-entrance':
      state.actors.find(person => person.id === 'paul')!.visible = true;
      change('paul', 'idle', 'speaking', 'right');
      break;
    case 'flirt': change('paul', 'idle', 'speaking', 'left'); break;
    case 'gather':
      for (const guest of state.actors) {
        guest.facingBeforePhoto = guest.facing;
        guest.facing = guest.position.x < 836 ? 'right' : 'left';
      }
      break;
    case 'serious-stare': change('paul', 'idle', 'concentrating', 'right'); break;
    case 'section-end':
      state.speaker = null;
      if (state.sceneId === 'vonder-common') for (const guest of state.actors) {
        if (guest.facingBeforePhoto) {
          guest.facing = guest.facingBeforePhoto;
          delete guest.facingBeforePhoto;
        }
        if (guest.expression === 'speaking') guest.expression = 'neutral';
      }
      if (state.effects.pan === 'in-use') {
        // Friso's cue ends in his baseline pose. The pan is now unattended.
        change('friso', 'idle', 'neutral', 'left');
        releaseEffect(state.effects, 'pan');
      }
      break;
  }
}
export function setSupportingSpeaker(state: SupportingPresentation, speaker: string): SupportingActor | undefined {
  state.speaker = speaker;
  const performer = state.actors.find(actor => actor.visible && supportingCharacters[actor.id].art
    && supportingCharacters[actor.id].name === speaker);
  for (const actor of state.actors) {
    const speaking = actor === performer;
    if (speaking && !(actor.id === 'flora' && actor.expression === 'looking-down')) actor.expression = 'speaking';
    else if (actor.expression === 'speaking') actor.expression = 'neutral';
    if (speaking) actor.gestureMs = Math.max(actor.gestureMs, 1600);
    // Whole-body sheets keep their own contact geometry; looking uses a pose,
    // never a separately rotated or pasted head.
  }
  state.revision++;
  return performer;
}

/** Staging capability is explicit. A functioning placeholder or invisible binding
 * is useful development work, but it is not finished likeness/animation. */
export function supportingCueStatus(state: SupportingPresentation, cue: string): { status: 'enacted' | 'preserved-gap'; detail?: string } {
  const affected: Record<string, SupportingCharacterId[]> = {
    'yingruo-hang': ['yingruo'], 'rope-tighten': ['yingruo', 'yingruo-belayer'],
    'flora-squat': ['flora', 'namrata'], 'flora-look-down': ['flora'],
    carbonara: ['friso', 'ale'], 'cover-ears': ['friso', 'ale'], 'gin-tonic': ['ale'],
    stir: ['friso'], 'eggs-off-heat': ['friso'],
    'dramatic-entrance': ['paul'], 'serious-stare': ['paul'],
  };
  const actorCues = ['shout', 'advise', 'react'];
  if (!Object.hasOwn(affected, cue) && !actorCues.includes(cue) && cue !== 'section-end') return { status: 'preserved-gap',
    detail: `Unsupported supporting-character cue: ${cue}. Its source beat is retained.` };
  const targeted = state.lastActorId && Object.hasOwn(supportingCharacters, state.lastActorId) ? [state.lastActorId as SupportingCharacterId] : [];
  const pending = (affected[cue] ?? targeted).filter(id => !supportingCharacters[id].art || supportingCharacters[id].artStatus === 'placeholder');
  return pending.length ? { status: 'preserved-gap', detail: `Event bindings and contacts are implemented; final artwork is pending for ${pending.map(id => supportingCharacters[id].name).join(', ')}.` }
    : { status: 'enacted' };
}

export function supportingFrame(actor: SupportingActor): SupportingFrame | undefined {
  const definition = supportingCharacters[actor.id], art = definition.art;
  if (!art) return;
  let frames = definition.poses[actor.pose] ?? definition.poses.idle ?? [0];
  if (actor.id === 'yingruo' && actor.expression === 'speaking') frames = [1];
  else if (actor.id === 'yingruo' && actor.expression === 'reassuring') frames = [2];
  else if (actor.id === 'yingruo') frames = [0];
  if (actor.id === 'namrata' && actor.expression === 'speaking') {
    // One restrained response: speak, indicate the route, then settle. Repeating
    // the arm gesture indefinitely would fight both the dialogue and rope grips.
    frames = [actor.elapsedMs < 450 ? 1 : actor.elapsedMs < 1250 ? 2 : 0];
  }
  else if (actor.id === 'namrata') frames = [0];
  if (actor.id === 'flora') frames = [actor.expression === 'looking-down' ? 2 : actor.expression === 'speaking' ? 1 : 0];
  return art.frames[frames[Math.floor(actor.elapsedMs / 620) % frames.length]];
}
export function supportingActorScale(state: SupportingPresentation, actor: SupportingActor): number {
  return activityContactScale(state.sceneId, actor.plane, actor.position.y) * supportingCharacters[actor.id].adultHeight / REFERENCE_BODY_HEIGHT;
}
export function supportingMirror(actor: SupportingActor, frame = supportingFrame(actor)): number {
  return actor.facing === (frame?.facing ?? supportingCharacters[actor.id].art?.facing ?? 'right') ? 1 : -1;
}
export function supportingPin(state: SupportingPresentation, actor: SupportingActor, name: ContactPin, frame = supportingFrame(actor)): Point {
  const local = frame?.pins[name] ?? pins()[name] ?? pins().feet!;
  const origin = frame?.pins[actor.contact] ?? pins()[actor.contact]!;
  const scale = supportingActorScale(state, actor);
  return { x: actor.position.x + (local.x - origin.x) * scale * supportingMirror(actor, frame),
    y: actor.position.y + (local.y - origin.y) * scale };
}
/** Share live body contacts between the stage and the diagnostics. During
 * Namrata's gesture only the upper hand releases the line. */
export function ropeContacts(state: SupportingPresentation, rope: SupportingRope) {
  const climber = state.actors.find(actor => actor.id === rope.climber)!;
  const belayer = state.actors.find(actor => actor.id === rope.belayer)!;
  const guideHand = supportingFrame(belayer)?.pins.guideHand ? supportingPin(state, belayer, 'guideHand') : null;
  return { harness: supportingPin(state, climber, 'harness'), guideHand,
    device: supportingPin(state, belayer, 'harness'), brakeHand: supportingPin(state, belayer, 'brakeHand'),
    tail: { x: belayer.position.x + 45, y: belayer.position.y + 2 }, grip: supportingFrame(climber)?.pins.guideHand ? supportingPin(state, climber, 'guideHand') : null };
}

export function supportingSnapshot(state: SupportingPresentation) {
  return { sceneId: state.sceneId, lastCue: state.lastCue, lastActorId: state.lastActorId, elapsedMs: state.elapsedMs, cueElapsedMs: state.cueElapsedMs,
    stove: state.stove, stoveOpacity: stoveOpacity(state), speaker: state.speaker, revision: state.revision,
    actors: state.actors.map(actor => {
      const definition = supportingCharacters[actor.id];
      const source = supportingFrame(actor);
      const registeredPins = source ? Object.keys(source.pins) as ContactPin[]
        : ['feet', 'pelvis', 'harness', 'guideHand', 'brakeHand', 'tool', 'head'] as ContactPin[];
      return { id: actor.id, name: definition.name, referenceStatus: definition.referenceStatus, artStatus: definition.artStatus,
        asset: definition.art?.asset ?? null, pose: actor.pose, expression: actor.expression, facing: actor.facing,
        contact: { ...actor.position }, contactKind: actor.contact, plane: actor.plane, scale: supportingActorScale(state, actor),
        uprightEquivalentHeight: REFERENCE_BODY_HEIGHT * supportingActorScale(state, actor), canonicalHeight: definition.adultHeight,
        frame: source?.column ?? null, sourceFrame: source ? { source: { ...source.source }, width: source.width, height: source.height } : null,
        visible: actor.visible && !!definition.art, provisionalPins: !source,
        pins: Object.fromEntries(registeredPins.map(pin => [pin, supportingPin(state, actor, pin)])) };
    }),
    holds: state.holds.map(hold => ({ ...hold, position: { ...hold.position },
      contact: supportingPin(state, state.actors.find(actor => actor.id === 'flora')!, hold.pin) })),
    ropes: state.ropes.map(rope => {
      const climber = state.actors.find(actor => actor.id === rope.climber)!;
      const belayer = state.actors.find(actor => actor.id === rope.belayer)!;
      const contact = ropeContacts(state, rope);
      const { harness, grip, device, guideHand, brakeHand, tail } = contact;
      const guide = guideHand ?? device;
      const climberVisible = !!supportingCharacters[climber.id].art, belayerVisible = !!supportingCharacters[belayer.id].art;
      return { ...rope, anchor: { ...rope.anchor }, ...contact,
        artPending: !climberVisible || !belayerVisible,
        segments: [
          ...(grip ? [{ role: 'tie', from: harness, to: grip, rendered: climberVisible }] : []),
          { role: 'climber', from: grip ?? harness, to: { ...rope.anchor }, rendered: climberVisible },
          { role: 'guide', from: { ...rope.anchor }, to: guide, rendered: belayerVisible },
          { role: 'device', from: guide, to: device, rendered: belayerVisible && !!guideHand },
          { role: 'brake', from: device, to: brakeHand, rendered: belayerVisible },
          { role: 'tail', from: brakeHand, to: tail, rendered: belayerVisible },
        ] };
    }),
    pan: { ...TURIN_PAN },
  };
}
