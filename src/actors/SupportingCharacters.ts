import type { Direction, Point } from '../core/types';
import { activityContactScale } from '../content/scaleProfiles';
import { REFERENCE_BODY_HEIGHT, type ContactPlane } from '../systems/SceneScale';
import { supportingArt } from './supportingArt';
import { arrivalSnapshot } from './ArrivalAppearance';

export type SupportingCharacterId = 'yingruo' | 'flora' | 'namrata' | 'friso'
  | 'yingruo-belayer' | 'graduate-1' | 'graduate-2' | 'graduate-3'
  | 'yugo' | 'natsumi' | 'naru' | 'ollie' | 'sophie' | 'jonathan' | 'paul' | 'french-group';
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

/** Appearance lives here, never inside event code. Cells contain complete bodies;
 * pose indices and measured source pins are the only art-replacement contract.
 * The reference photographs themselves are deliberately not runtime assets. */
export const supportingCharacters: Record<SupportingCharacterId, SupportingCharacter> = {
  yingruo: {
    id: 'yingruo', name: 'Yingruo', adultHeight: 232, referenceStatus: 'provided',
    referenceNote: 'Yingruo is a tall woman with black hair, as explicitly corrected by the user on 26 November 2026. No moustache or facial hair.',
    visualSpecification: 'art-source/characters/likeness/supporting-yingruo-production.json',
    artStatus: 'reference-draft', art: supportingArt.yingruo,
    poses: { idle: [0], hanging: [0, 2], gesturing: [1] },
  },
  namrata: {
    id: 'namrata', name: 'Namrata', adultHeight: 208, referenceStatus: 'provided',
    referenceNote: 'User-identified Namrata in the two photographs supplied 26 November 2026.',
    visualSpecification: 'art-source/characters/likeness/supporting-namrata-production.json',
    artStatus: 'reference-draft', art: supportingArt.namrata,
    poses: { idle: [0], belaying: [0, 1], gesturing: [2] },
  },
  friso: {
    id: 'friso', name: 'Friso', adultHeight: 232, referenceStatus: 'description-only',
    referenceNote: 'Explicitly authorised placeholder: tall, slim, curly-haired man from Rome. Final likeness awaits a photograph.',
    visualSpecification: 'art-source/characters/supporting/friso-pixel-production.json',
    artStatus: 'placeholder', art: supportingArt.friso,
    poses: { idle: [0], cooking: [1], gesturing: [2] },
  },
  flora: {
    ...pending('flora', 'Flora'), referenceStatus: 'provided', artStatus: 'reference-draft',
    referenceNote: 'User identified Flora as the short blonde-haired person at top right of the star photograph and kneeling in the centre of the climbing group photograph.',
    visualSpecification: 'art-source/characters/likeness/supporting-flora-production.json',
    art: supportingArt.flora, poses: { idle: [0], squatting: [0], gesturing: [2] },
  },
  'yingruo-belayer': pending('yingruo-belayer', 'Yingruo’s belayer'),
  'graduate-1': pending('graduate-1', 'Graduate'),
  'graduate-2': pending('graduate-2', 'Graduate'),
  'graduate-3': pending('graduate-3', 'Graduate'),
  ollie: pending('ollie', 'Ollie'),
  sophie: pending('sophie', 'Sophie'),
  jonathan: pending('jonathan', 'Jonathan'),
  paul: pending('paul', 'Paul'),
  'french-group': pending('french-group', 'French group'),
  yugo: {
    ...pending('yugo', 'Yugo'), adultHeight: 222,
    referenceStatus: 'existing-approved-art', artStatus: 'reference-draft',
    referenceNote: 'Established game artwork supplies the identity reference. New complete MealAppearance poses are integrated drafts for visual review.',
    visualSpecification: 'art-source/characters/supporting/meal-yugo-pixel-production.json',
    poses: { seated: [0] },
  },
  natsumi: {
    ...pending('natsumi', 'Natsumi'),
    referenceStatus: 'existing-approved-art', artStatus: 'reference-draft',
    referenceNote: 'Established mother/child game artwork supplies the reference. New coordinated MealAppearance poses are integrated drafts for visual review.',
    visualSpecification: 'art-source/characters/supporting/meal-family-pixel-production.json',
    poses: { seated: [0], gesturing: [0] },
  },
  naru: {
    ...pending('naru', 'Naru'), adultHeight: 94,
    referenceStatus: 'existing-approved-art', artStatus: 'reference-draft',
    referenceNote: 'Established child artwork supplies the reference. The new shared MealAppearance high-chair poses are drafts, never a scaled adult.',
    visualSpecification: 'art-source/characters/supporting/meal-family-pixel-production.json',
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
  tableSeated: boolean;
  arrivalVisible: boolean;
  bagsProgress: number;
  bags: boolean;
  stove: 'idle' | 'stirring' | 'off-heat';
  elapsedMs: number;
  cueElapsedMs: number;
  lastCue: string;
  lastActorId: string | null;
  speaker: string | null;
  revision: number;
}

export const TURIN_TABLE_CONTACTS = {
  nur: { x: 1266, pelvisY: 600, floorY: 690, facing: 'right' as Direction, side: 'near' },
  enrico: { x: 1492, pelvisY: 503, floorY: 605, facing: 'left' as Direction, side: 'far' },
};
export const TURIN_PAN = { x: 125, y: 475 };

/** Listening changes the complete registered seated view around its chair pin.
 * It never moves the chair, ground height or a separately cut head. */
export function turinTableFacing(state: SupportingPresentation, who: 'nur' | 'enrico'): Direction {
  const chair = TURIN_TABLE_CONTACTS[who];
  const speaker = state.speaker;
  if (!speaker || speaker.toLowerCase() === who) return chair.facing;
  const targetX = state.actors.find(actor => supportingCharacters[actor.id].name === speaker)?.position.x
    ?? (speaker === 'Nur' ? TURIN_TABLE_CONTACTS.nur.x : speaker === 'Enrico' ? TURIN_TABLE_CONTACTS.enrico.x : undefined);
  return targetX === undefined ? chair.facing : targetX < chair.x ? 'left' : 'right';
}

function actor(id: SupportingCharacterId, x: number, y: number, pose: SupportingPose,
  plane: ContactPlane = 'floor', contact: SupportingActor['contact'] = 'feet', facing: Direction = 'right'): SupportingActor {
  return { id, position: { x, y }, pose, plane, contact, facing, expression: 'neutral', elapsedMs: 0, gestureMs: 0, visible: true };
}
/** Measured centres of the painted blue/green top clips in the registered hall.
 * Live strands share those existing clips; harness/hand/floor contacts stay put. */
export const CASTLE_TOP_CLIPS = { yingruo: { x: 898, y: 206 }, flora: { x: 1162, y: 226 } } as const;

export function createSupportingPresentation(sceneId: string): SupportingPresentation {
  const state: SupportingPresentation = { sceneId, actors: [], ropes: [], holds: [], tableSeated: false,
    arrivalVisible: false, bagsProgress: 0, bags: false, stove: 'idle', elapsedMs: 0, cueElapsedMs: 0, lastCue: '', lastActorId: null, speaker: null, revision: 0 };
  if (sceneId === 'castle-top-rope') {
    state.actors = [actor('yingruo', 916, 418, 'hanging', 'wall', 'harness'),
      // Mirror the complete rear pose so her downward shoulder glance points
      // towards Namrata on the right, with all wall contacts mirrored together.
      actor('flora', 1162, 492, 'squatting', 'wall', 'harness', 'left'),
      actor('namrata', 1268, 820, 'belaying', 'floor', 'feet', 'left'),
      actor('yingruo-belayer', 985, 794, 'belaying', 'floor', 'feet', 'left')];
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
    state.actors = [actor('friso', 200, 625, 'idle', 'floor', 'feet', 'left'),
      actor('graduate-1', 1438, 476, 'seated', 'floor', 'pelvis', 'left'),
      actor('graduate-2', 1546, 511, 'seated', 'floor', 'pelvis', 'left'),
      actor('graduate-3', 1544, 582, 'seated', 'floor', 'pelvis', 'left')];
  } else if (sceneId === 'vonder-common') {
    // Positions, cues and stable identities are ready for supplied references.
    // A pending person is never drawn by borrowing another guest's likeness.
    state.actors = [actor('ollie', 560, 680, 'idle'), actor('sophie', 740, 670, 'idle'),
      actor('jonathan', 1050, 665, 'idle'), actor('paul', 1300, 755, 'idle', 'floor', 'feet', 'left'),
      actor('french-group', 1150, 650, 'idle')];
  }
  return state;
}

/** Called only by the game's existing unpaused simulation clock. */
export function updateSupportingPresentation(state: SupportingPresentation, deltaSeconds: number): void {
  const deltaMs = Math.max(0, Math.min(100, deltaSeconds * 1000));
  state.elapsedMs += deltaMs;
  state.cueElapsedMs += deltaMs;
  for (const actor of state.actors) {
    actor.elapsedMs += deltaMs;
    actor.gestureMs = Math.max(0, actor.gestureMs - deltaMs);
    if (actor.id === 'friso' && actor.pose === 'gesturing' && actor.gestureMs === 0) {
      actor.pose = state.stove === 'stirring' ? 'cooking' : 'idle';
    }
  }
  if (state.lastCue === 'rope-tighten') {
    const rope = state.ropes.find(rope => rope.climber === 'yingruo');
    if (rope) rope.tension = Math.min(1, .45 + state.cueElapsedMs / 1000);
  }
  if (state.arrivalVisible && state.lastCue === 'arrival-bags') state.bagsProgress = Math.min(1, state.cueElapsedMs / 900);
}

export function supportingAnimationActive(state: SupportingPresentation): boolean {
  return state.stove === 'stirring' || state.arrivalVisible && state.bagsProgress < 1
    || state.lastCue === 'rope-tighten' && state.ropes.some(rope => rope.tension < 1)
    || state.actors.some(actor => actor.gestureMs > 0);
}

export function cueSupporting(state: SupportingPresentation, cue: string, actorId?: string, durationMs = 1600): void {
  state.lastCue = cue; state.lastActorId = actorId ?? null; state.cueElapsedMs = 0; state.revision++;
  const change = (id: string, pose?: SupportingPose, expression?: SupportingExpression, facing?: Direction) => {
    const found = state.actors.find(actor => actor.id === id);
    if (!found) return;
    if (pose) found.pose = pose;
    if (expression) found.expression = expression;
    if (facing) found.facing = facing;
    found.gestureMs = durationMs; found.elapsedMs = 0;
  };
  switch (cue) {
    case 'yingruo-hang': change('yingruo', 'hanging', 'concentrating'); break;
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
    case 'carbonara': state.tableSeated = true; state.stove = 'stirring'; change('friso', 'cooking', 'concentrating', 'left'); break;
    case 'stir': state.stove = 'stirring'; change(actorId ?? 'friso', 'cooking', 'concentrating', 'left'); break;
    case 'eggs-off-heat': state.stove = 'off-heat'; change('friso', 'gesturing', 'speaking', 'right'); break;
    case 'dinner': state.tableSeated = true; break;
    case 'arrival-bags': state.bags = true; state.tableSeated = false; state.arrivalVisible = true; state.bagsProgress = 0; break;
    case 'bags-down': state.bags = true; state.bagsProgress = 1; state.arrivalVisible = true; state.tableSeated = false; break;
    case 'dramatic-entrance': change('paul', 'walking', 'speaking', 'left'); break;
    case 'serious-stare': change('paul', 'idle', 'concentrating', 'left'); break;
    case 'section-end': state.tableSeated = false; state.arrivalVisible = false; state.speaker = null; break;
  }
}
export function setSupportingSpeaker(state: SupportingPresentation, speaker: string): void {
  state.speaker = speaker;
  const speakerPosition = state.actors.find(actor => supportingCharacters[actor.id].name === speaker)?.position
    ?? (speaker === 'Nur' ? { x: TURIN_TABLE_CONTACTS.nur.x } : speaker === 'Enrico' ? { x: TURIN_TABLE_CONTACTS.enrico.x } : undefined);
  for (const actor of state.actors) {
    const speaking = supportingCharacters[actor.id].name === speaker;
    if (speaking && !(actor.id === 'flora' && actor.expression === 'looking-down')) actor.expression = 'speaking';
    else if (actor.expression === 'speaking') actor.expression = 'neutral';
    if (speaking) actor.gestureMs = Math.max(actor.gestureMs, 1600);
    else if (state.sceneId === 'turin-apartment' && actor.pose === 'seated') {
      actor.expression = 'concentrating'; actor.elapsedMs = 0; actor.gestureMs = 1200;
      if (speakerPosition) actor.facing = speakerPosition.x < actor.position.x ? 'left' : 'right';
    }
    // Whole-body sheets keep their own contact geometry; looking uses a pose,
    // never a separately rotated or pasted head.
  }
  state.revision++;
}

/** Staging capability is explicit. A functioning placeholder or invisible binding
 * is useful development work, but it is not finished likeness/animation. */
export function supportingCueStatus(state: SupportingPresentation, cue: string): { status: 'enacted' | 'preserved-gap'; detail?: string } {
  const affected: Record<string, SupportingCharacterId[]> = {
    'yingruo-hang': ['yingruo'], 'rope-tighten': ['yingruo', 'yingruo-belayer'],
    'flora-squat': ['flora', 'namrata'], 'flora-look-down': ['flora'],
    carbonara: ['friso', 'graduate-1', 'graduate-2', 'graduate-3'],
    stir: ['friso'], 'eggs-off-heat': ['friso'], dinner: ['graduate-1', 'graduate-2', 'graduate-3'],
    'dramatic-entrance': ['paul'], 'serious-stare': ['paul'],
  };
  if (cue === 'arrival-bags' || cue === 'bags-down') return { status: 'enacted' };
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
export function supportingSnapshot(state: SupportingPresentation) {
  return { sceneId: state.sceneId, lastCue: state.lastCue, lastActorId: state.lastActorId, elapsedMs: state.elapsedMs, cueElapsedMs: state.cueElapsedMs,
    tableSeated: state.tableSeated, arrivalVisible: state.arrivalVisible, bagsProgress: state.bagsProgress,
    bags: state.bags, stove: state.stove, speaker: state.speaker, revision: state.revision,
    arrival: state.sceneId === 'turin-apartment' ? arrivalSnapshot(state) : undefined,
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
      const hasGuideHand = !!supportingFrame(belayer)?.pins.guideHand;
      const harness = supportingPin(state, climber, 'harness'), device = supportingPin(state, belayer, 'harness');
      const guide = hasGuideHand ? supportingPin(state, belayer, 'guideHand') : device;
      const brakeHand = supportingPin(state, belayer, 'brakeHand');
      const climberVisible = !!supportingCharacters[climber.id].art, belayerVisible = !!supportingCharacters[belayer.id].art;
      return { ...rope, anchor: { ...rope.anchor }, harness, guideHand: hasGuideHand ? guide : null, device, brakeHand,
        artPending: !climberVisible || !belayerVisible,
        segments: [
          { role: 'climber', from: { ...rope.anchor }, to: harness, rendered: climberVisible },
          { role: 'guide', from: { ...rope.anchor }, to: guide, rendered: belayerVisible },
          { role: 'device', from: guide, to: device, rendered: belayerVisible && hasGuideHand },
          { role: 'brake', from: device, to: brakeHand, rendered: belayerVisible },
        ] };
    }),
    protagonists: state.tableSeated ? Object.entries(TURIN_TABLE_CONTACTS).map(([id, contact]) => ({
      id, pose: 'seated', pelvis: { x: contact.x, y: contact.pelvisY },
      floorContact: { x: contact.x, y: contact.pelvisY + (246 - 186) * activityContactScale(state.sceneId, 'floor', contact.floorY) },
      scale: activityContactScale(state.sceneId, 'floor', contact.floorY),
      facing: turinTableFacing(state, id as 'nur' | 'enrico'), tableSide: contact.side,
    })) : [], pan: { ...TURIN_PAN },
  };
}
