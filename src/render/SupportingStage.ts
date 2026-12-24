import type { Actor, Assets } from '../core/types';
import type { Game } from '../core/Game';
import { drawBelay, drawTopRope } from './ClimbStage';
import { storyFrames } from './NarrativeStage';
import { REFERENCE_BODY_HEIGHT } from '../systems/SceneScale';
import { drawCharacter, outfitForScene } from '../actors/CharacterAppearance';
import { PROTAGONIST_HEIGHT } from '../actors/castProportions';
import { actorScale } from '../actors/Actor';
import { drawCouchCharacter, drawCouchVictory, startsStanding, VONDER_COOP_SEATS } from '../actors/CouchAppearance';
import { drawRegisteredPose, sofaPoses } from '../actors/supportingArt';
import { activityContactScale } from '../content/scaleProfiles';
import { effectOpacity } from '../systems/SceneEffects';
import { createVonderTelevision, VONDER_SCREEN } from './VonderStage';
import { drawContactShadow } from './SceneContacts';
import { ropeContacts, supportingCharacters, supportingActorScale, supportingFrame, supportingMirror, supportingPin,
  stoveOpacity, TURIN_COOK_FEET, TURIN_PAN, type SupportingActor } from '../actors/SupportingCharacters';

interface Layer { depth: number; draw: () => void }

/** Supporting actors use complete illustrated poses and the same depth planes as
 * the leads. Scene actions change pose/state; this class contains no story words. */
export class SupportingStage {
  private televisionPreview?: HTMLCanvasElement;
  private finishedScreen?: HTMLCanvasElement;

  constructor(private c: CanvasRenderingContext2D, private assets: Assets, private game: Game) {}

  get couchGaming(): boolean {
    return this.game.location.id === 'vonder-apartment' && (this.game.state.sequence === 'games'
      || this.game.platformer !== null);
  }
  private get sofaConversation() {
    const beat = this.game.scriptPresentation.tableau;
    if (beat === 'sofa') return {
      nur: sofaPoses.interview.nur,
      enrico: this.game.line?.delivery ? sofaPoses.interview.enrico : sofaPoses.applications.enrico,
    };
    return beat === 'interview' || beat === 'rejection' || beat === 'applications' ? sofaPoses[beat] : null;
  }

  hideActor(actor: Actor): boolean {
    if (this.sofaConversation) return true;
    const ms = this.game.couchReturnMs;
    return this.couchGaming || (ms !== null && ms < startsStanding(actor.id) + 330);
  }

  layers(): Layer[] {
    const state = this.game.supporting;
    const effects = this.game.scriptPresentation.effects;
    const layers: Layer[] = [];
    const television = effectOpacity(effects, 'television');
    if (television > 0) layers.push({ depth: 575, draw: () => this.television(television) });
    if (this.sofaConversation) {
      layers.push({ depth: 780, draw: () => this.conversation() });
      if (state.sceneId === 'vonder-apartment') layers.push({ depth: 900, draw: () => this.couchForeground() });
    } else if (this.couchGaming || this.game.couchReturnMs !== null) {
      layers.push({ depth: 780, draw: () => this.couchPlayers() });
      layers.push({ depth: 900, draw: () => this.couchForeground() });
    }
    if (state.sceneId === 'vonder-common' && (state.lastCue === 'dramatic-entrance' || state.lastCue === 'serious-stare')) {
      const t = state.lastCue === 'dramatic-entrance' ? Math.min(1, state.cueElapsedMs / 650)
        : Math.min(1, Math.max(0, (930 - state.cueElapsedMs) / 370));
      layers.push({ depth: 644, draw: () => this.partyDoor(t * t * (3 - 2 * t)) });
    }
    if (state.sceneId === 'castle-top-rope') {
      layers.push({ depth: 734, draw: () => this.holds() });
      for (const rope of state.ropes) {
        const line = { ...rope, ...ropeContacts(state, rope), colour: rope.climber === 'yingruo' ? '#51a2dc' : '#9db946' };
        layers.push({ depth: 735, draw: () => drawTopRope(this.c, line) });
        layers.push({ depth: line.tail.y - 1, draw: () => drawBelay(this.c, line) });
      }
    }
    for (const actor of state.actors) {
      const definition = supportingCharacters[actor.id];
      if (!actor.visible || !definition.art || !this.assets[definition.art.asset]) continue;
      const depth = actor.plane === 'wall' ? 736 : actor.position.y;
      layers.push({ depth, draw: () => this.actor(actor) });
    }
    if (state.sceneId === 'turin-apartment') {
      if (effectOpacity(effects, 'seasons') > 0) layers.push({ depth: 900, draw: () => this.timelapse() });
      if (state.stove !== 'idle') layers.push({ depth: TURIN_COOK_FEET.y - 1, draw: () => this.pan() });
    }
    return layers;
  }

  /** The painted door swings inward on Paul's entrance. Its hinge stays fixed
   * while the latch recedes, leaving the actor just beyond the threshold. */
  private partyDoor(open: number): void {
    if (open <= 0) return;
    const c = this.c, room = this.assets[this.game.location.background];
    const x = 515, y = 377, w = 107, h = 265;
    const edge = w * (1 - .27 * open);
    c.save();
    c.fillStyle = '#32262a';
    c.fillRect(x, y, w, h);
    c.fillStyle = '#6f4a38';
    c.fillRect(x + w - 3, y, 3, h);
    // Sample the original leaf, handle and door plaque. The far edge shortens
    // about the eye line as it turns away from the viewer.
    for (let col = 0; col < w; col += 3) {
      const right = Math.min(w, col + 3);
      const leftX = Math.round(col * edge / w);
      const width = Math.round(right * edge / w) - leftX;
      const inset = Math.round(8 * open * col / w);
      if (width > 0) c.drawImage(room, x + col, y, right - col, h,
        x + leftX, y + inset, width, h - 2 * inset);
    }
    c.restore();
  }

  private conversation() {
    const pair = this.sofaConversation;
    if (!pair) return;
    const home = this.game.location.id === 'amsterdam-apartment';
    const seats = home ? [
      // Nur sits on the open end of the sofa. Enrico faces her from the footstool.
      { who: 'nur', x: 387, y: 606 },
      // The gesture drawing has its hips nine pixels farther left on screen.
      { who: 'enrico', x: pair.enrico === sofaPoses.interview.enrico ? 542 : 533, y: 630 },
    ] as const : VONDER_COOP_SEATS;
    for (const seat of seats) {
      const floor = activityContactScale(this.game.location.id, 'floor', home ? seat.y + 100 : 790);
      const nur = seat.who === 'nur';
      const pose = storyFrames[pair[seat.who]];
      const scale = floor * PROTAGONIST_HEIGHT[seat.who] / REFERENCE_BODY_HEIGHT;
      // Sit a little closer, on the cushion edge. Mirror the whole second
      // drawing so both sets of knees stay forward while they look inward.
      const hip = home ? seat : { x: seat.x + (nur ? 41 : -19), y: seat.y + 9 };
      const y = hip.y + (pose.pins.feet!.y - pose.pins.pelvis!.y) * scale;
      drawContactShadow(this.c, hip.x, hip.y, 53, 10, .38);
      for (const side of [-1, 1]) drawContactShadow(this.c, hip.x + side * 26, y, 22, 6, .35);
      drawRegisteredPose(this.c, this.assets.storyPoses, pose, hip, pose.pins.pelvis!, scale, nur ? 1 : -1);
    }
  }

  private couchPlayers(): void {
    const c = this.c, scale = activityContactScale('vonder-apartment', 'floor', 790);
    for (const seat of VONDER_COOP_SEATS) {
      const actor = this.game.actors.find(a => a.id === seat.who)!;
      const ms = this.game.couchReturnMs;
      if (!this.hideActor(actor)) continue;
      if (ms === null || ms < startsStanding(actor.id)) drawContactShadow(c, seat.x + 14, seat.y + 1, 38, 9, .34);
      else drawContactShadow(c, actor.x, actor.y, 31 * actorScale(actor), 5 * actorScale(actor));
      if (ms === null) drawCouchCharacter(c, this.assets, seat.who, seat, scale);
      else drawCouchVictory(c, this.assets, actor, seat, scale, ms);
    }
  }

  private television(opacity: number): void {
    if (typeof document === 'undefined') return;
    const c = this.c, screen = VONDER_SCREEN;
    const outfit = outfitForScene(this.game.location.id);
    this.televisionPreview ??= createVonderTelevision(this.assets, outfit);
    if (!this.game.activityCompleted('platformer')) this.finishedScreen = undefined;
    else if (!this.finishedScreen && this.game.platformer?.phase === 'complete') {
      this.finishedScreen = createVonderTelevision(this.assets, outfit, this.game.platformer.snapshot());
    }
    // The existing TV's lit screen stays inside its painted bezel.
    c.save(); c.globalAlpha *= opacity;
    c.beginPath(); c.moveTo(screen.x, screen.y);
    c.lineTo(screen.x + screen.w, screen.y + screen.rightTop);
    c.lineTo(screen.x + screen.w - 1, screen.y + screen.h);
    c.lineTo(screen.x, screen.y + screen.leftBottom); c.closePath(); c.clip();
    c.drawImage(this.finishedScreen ?? this.televisionPreview, screen.x, screen.y);
    c.restore();
  }

  /** Restore only the authored foreground silhouettes over the complete seated
   * bodies. Their open leg gaps remain transparent to the scene behind them. */
  private couchForeground(): void {
    const c = this.c;
    c.save(); c.beginPath();
    // Near pink armchair: padded back and seat, plus its separate metal legs.
    c.moveTo(765, 678); c.bezierCurveTo(769, 663, 789, 663, 810, 673);
    c.lineTo(910, 710); c.quadraticCurveTo(928, 719, 934, 749);
    c.lineTo(1104, 794); c.quadraticCurveTo(1127, 803, 1131, 833);
    c.lineTo(1132, 856); c.quadraticCurveTo(1115, 880, 1031, 911);
    c.lineTo(941, 880); c.lineTo(875, 859); c.lineTo(780, 823);
    c.lineTo(760, 701); c.closePath();
    for (const points of [
      [[791, 814], [802, 819], [768, 941], [757, 941]],
      [[931, 876], [942, 879], [951, 941], [940, 941]],
      [[1118, 850], [1127, 850], [1147, 941], [1137, 941]],
    ]) { c.moveTo(points[0][0], points[0][1]); for (const point of points.slice(1)) c.lineTo(point[0], point[1]); c.closePath(); }
    // The low coffee tabletop and its individual supports are nearer as well.
    c.moveTo(1119, 704); c.bezierCurveTo(1114, 674, 1190, 664, 1260, 673);
    c.bezierCurveTo(1340, 676, 1410, 691, 1405, 723);
    c.bezierCurveTo(1398, 754, 1320, 767, 1241, 759);
    c.bezierCurveTo(1164, 754, 1117, 733, 1119, 704); c.closePath();
    for (const points of [
      [[1152, 736], [1164, 738], [1154, 858], [1140, 864]],
      [[1379, 741], [1390, 738], [1386, 817], [1375, 823]],
      [[1146, 851], [1158, 848], [1288, 875], [1280, 883]],
    ]) { c.moveTo(points[0][0], points[0][1]); for (const point of points.slice(1)) c.lineTo(point[0], point[1]); c.closePath(); }
    c.clip(); c.drawImage(this.assets[this.game.location.background], 0, 0, 1672, 941); c.restore();
  }

  /** Draw the seasonal light over the scene. The cast keeps its floor contacts. */
  private timelapse(): void {
    const lapse = this.game.scriptPresentation.timelapse;
    if (!lapse) return;
    const c = this.c, frame = lapse.frame;
    c.save();
    // Let the last seasonal light and particles settle back into the room.
    const seasonOpacity = effectOpacity(this.game.scriptPresentation.effects, 'seasons');
    const tints = ['#7aa7bb', '#8ca989', '#aec786', '#e4c175', '#b57c62'];
    for (const x of [477, 819, 1170]) {
      c.save(); c.beginPath(); c.rect(x, 132, 89, 271); c.clip();
      const wash = c.createLinearGradient(0, 132, 0, 403);
      wash.addColorStop(0, tints[frame]); wash.addColorStop(1, 'rgba(242,218,191,0)');
      c.globalAlpha = .29 * seasonOpacity; c.fillStyle = wash; c.fillRect(x, 132, 89, 271);
      c.globalAlpha = .45 * seasonOpacity;
      if (frame < 2) {
        c.strokeStyle = '#d6e5e8'; c.lineWidth = 2;
        for (let i = 0; i < 10; i++) {
          const y = 140 + (i * 43 + lapse.elapsedMs * .1) % 258;
          c.beginPath(); c.moveTo(x + i * 13 % 83, y); c.lineTo(x + i * 13 % 83 - 3, y + 9); c.stroke();
        }
      } else {
        c.fillStyle = frame === tints.length - 1 ? '#b9793b' : '#73915a';
        for (let i = 0; i < 6; i++) c.fillRect(x + 9 + i * 19 % 76, 329 + i * 13 % 58, 5, 3);
      }
      c.restore();
    }
    // A brief, restrained shutter between the discrete illustrations.
    if (lapse.active) {
      const shutter = Math.max(0, 1 - lapse.elapsedMs % 1100 / 135);
      c.globalAlpha = shutter * .22; c.fillStyle = '#f1dcc1'; c.fillRect(0, 0, 1672, 941);
    }
    c.restore();
  }

  timelapseActor(actor: Actor): boolean {
    const lapse = this.game.scriptPresentation.timelapse;
    if (actor.id !== 'enrico' || !lapse?.active) return false;
    drawCharacter(this.c, this.assets, {
      who: 'enrico', outfit: 'everyday', atlas: 'enricoTimelapse', frame: lapse.frame,
      x: actor.x, y: actor.y, direction: actor.direction, scale: actorScale(actor),
    });
    return true;
  }

  private actor(actor: SupportingActor): void {
    const state = this.game.supporting, definition = supportingCharacters[actor.id];
    const art = definition.art, frame = supportingFrame(actor);
    if (!art || !frame) return;
    const image = this.assets[art.asset];
    if (!image) return;
    const scale = supportingActorScale(state, actor), c = this.c;
    const origin = frame.pins[actor.contact];
    if (!origin) return;
    if (actor.contact === 'feet' && (actor.plane === 'floor' || actor.plane === 'counter')) {
      drawContactShadow(c, actor.position.x, actor.position.y + 1, 34 * scale, 9 * scale, .40);
    }
    if (state.lastCue === 'cover-ears') {
      const pose = storyFrames[actor.id === 'friso' ? 14 : 15];
      drawRegisteredPose(c, this.assets.storyPoses, pose, actor.position, pose.pins.feet!, scale,
        actor.facing === pose.facing ? 1 : -1);
      return;
    }
    if (actor.id === 'friso' && actor.pose === 'cooking') {
      // The near rim and worktop hide the part of the spoon below the sauce.
      // The full drawing above it keeps the fingers in front of the far rim.
      const { x, y } = TURIN_PAN;
      c.save(); c.beginPath(); c.rect(0, 0, 1672, 941);
      c.moveTo(x - 31, y); c.quadraticCurveTo(x, y + 5, x + 31, y);
      c.lineTo(x + 31, y + 50); c.lineTo(x - 31, y + 50); c.closePath(); c.clip('evenodd');
      drawRegisteredPose(c, image, frame, actor.position, origin, scale, supportingMirror(actor));
      c.restore();
    } else if (actor.id === 'paul' && state.lastCue === 'dramatic-entrance') {
      c.save(); c.globalAlpha = Math.min(1, state.cueElapsedMs / 380);
      c.translate(0, -30 * (1 - Math.min(1, state.cueElapsedMs / 600)));
      drawRegisteredPose(c, image, frame, actor.position, origin, scale, supportingMirror(actor));
      c.restore();
    } else drawRegisteredPose(c, image, frame, actor.position, origin, scale, supportingMirror(actor));
  }

  private holds(): void {
    const c = this.c;
    c.save(); c.lineWidth = 1.2;
    for (const hold of this.game.supporting.holds) {
      const { x, y } = hold.position, r = hold.radius;
      c.fillStyle = '#b96553'; c.strokeStyle = '#75473f';
      c.beginPath(); c.moveTo(x - r, y + 2); c.lineTo(x - r * .5, y - r * .55);
      c.lineTo(x + r * .5, y - r * .7); c.lineTo(x + r, y - 1);
      c.lineTo(x + r * .6, y + r * .5); c.lineTo(x - r * .65, y + r * .65); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = '#df9877'; c.beginPath(); c.moveTo(x - r * .55, y - 1);
      c.lineTo(x + r * .35, y - r * .3); c.stroke();
    }
    c.restore();
  }

  private pan(): void {
    const c = this.c, state = this.game.supporting;
    // Turning off the heat stops the steam. The pan stays on the counter.
    const { x, y } = TURIN_PAN;
    c.save(); c.globalAlpha *= stoveOpacity(state);
    drawContactShadow(c, x - 3, y + 11, 34, 6, .76);
    c.lineCap = 'round';
    c.strokeStyle = '#332621'; c.lineWidth = 7; c.beginPath();
    c.moveTo(x - 27, y - 1); c.lineTo(x - 53, y - 6); c.stroke();
    c.strokeStyle = '#966d51'; c.lineWidth = 2; c.beginPath();
    c.moveTo(x - 32, y - 3); c.lineTo(x - 51, y - 7); c.stroke();
    const metal = c.createLinearGradient(0, y, 0, y + 12);
    metal.addColorStop(0, '#9b6b48'); metal.addColorStop(.63, '#52352c'); metal.addColorStop(1, '#302321');
    c.fillStyle = metal; c.beginPath(); c.moveTo(x - 31, y);
    c.bezierCurveTo(x - 27, y + 17, x + 23, y + 17, x + 31, y);
    c.closePath(); c.fill();
    c.lineWidth = 2; c.strokeStyle = '#785742'; c.fillStyle = '#3e332b';
    c.beginPath(); c.ellipse(x, y, 31, 6.5, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#b58d50'; c.beginPath(); c.ellipse(x - 1, y + 1, 24, 5, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#dfb86e';
    for (const [dx, dy, length] of [[-17, 0, 7], [-8, 3, 5], [-4, -2, 8], [5, 1, 9], [13, -1, 6]]) {
      c.fillRect(x + dx, y + dy, length, 1);
    }
    if (state.stove === 'stirring' && state.effects.pan === 'in-use') {
      c.strokeStyle = 'rgba(238,225,199,.42)'; c.lineWidth = 1.4;
      for (let i = 0; i < 2; i++) {
        const drift = Math.sin(state.elapsedMs / 650 + i) * 4;
        c.beginPath(); c.moveTo(x - 8 + i * 14, y - 12);
        c.quadraticCurveTo(x - 13 + drift + i * 14, y - 22, x - 6 + i * 14, y - 31); c.stroke();
      }
    }
    c.restore();
  }

  debug(): void {
    if (!this.game.state.debug && !this.game.state.scaleGuide) return;
    const c = this.c, state = this.game.supporting;
    c.save(); c.font = '16px sans-serif'; c.textAlign = 'center';
    for (const actor of state.actors) {
      const definition = supportingCharacters[actor.id], pin = supportingPin(state, actor, actor.contact);
      c.strokeStyle = definition.art ? '#a8ddca' : '#d5b68c'; c.fillStyle = c.strokeStyle;
      c.beginPath(); c.arc(pin.x, pin.y, 5, 0, Math.PI * 2); c.stroke();
      c.fillText(`${definition.name}: ${definition.artStatus}`, pin.x, pin.y + 22);
    }
    c.restore();
  }
}
