import type { Assets, Point } from '../core/types';
import type { Game } from '../core/Game';
import { drawCharacter } from '../actors/CharacterAppearance';
import { drawCouchCharacter } from '../actors/CouchAppearance';
import { activityContactScale } from '../content/scaleProfiles';
import { effectOpacity } from '../systems/SceneEffects';
import { supportingCharacters, supportingActorScale, supportingFrame, supportingMirror, supportingPin,
  stoveOpacity, TURIN_PAN, type SupportingActor } from '../actors/SupportingCharacters';

interface Layer { depth: number; draw: () => void }

/** Authored sofa contacts. One floor calibration projects both complete gaming
 * illustrations, whose hands and held controllers are integral source artwork. */
export const VONDER_COOP_SEATS = [
  { who: 'nur', x: 850, y: 650 },
  { who: 'enrico', x: 1070, y: 635 },
] as const;

/** Supporting actors use complete illustrated poses and the same depth planes as
 * the leads. Scene actions change pose/state; this class contains no story words. */
export class SupportingStage {
  constructor(private c: CanvasRenderingContext2D, private assets: Assets, private game: Game) {}

  get couchGaming(): boolean {
    return this.game.location.id === 'vonder-apartment' && (this.game.state.sequence === 'games'
      || this.game.couchAfterGame || this.game.timing?.settings.kind === 'platformer');
  }
  get hideOrdinaryActors(): boolean { return this.couchGaming || !!this.game.scriptPresentation.timelapse?.active; }

  layers(): Layer[] {
    const state = this.game.supporting;
    const effects = this.game.scriptPresentation.effects;
    const layers: Layer[] = [];
    const television = effectOpacity(effects, 'television');
    if (television > 0) layers.push({ depth: 575, draw: () => this.television(television) });
    if (this.couchGaming) {
      layers.push({ depth: 780, draw: () => this.couchPlayers() });
      layers.push({ depth: 900, draw: () => this.couchForeground() });
    }
    if (state.sceneId === 'castle-top-rope') {
      layers.push({ depth: 734, draw: () => this.holds() });
      // The tie-in strand must stay visible down to the harness, rather than
      // disappearing behind the body and appearing to attach to the helmet.
      layers.push({ depth: 821, draw: () => this.ropes() });
    }
    for (const actor of state.actors) {
      const definition = supportingCharacters[actor.id];
      if (!actor.visible || !definition.art || !this.assets[definition.art.asset]) continue;
      const depth = actor.plane === 'wall' ? 736 : actor.position.y;
      layers.push({ depth, draw: () => this.actor(actor) });
    }
    if (state.sceneId === 'turin-apartment') {
      if (effectOpacity(effects, 'seasons') > 0) layers.push({ depth: 900, draw: () => this.timelapse() });
      if (state.stove !== 'idle') layers.push({ depth: 645, draw: () => this.pan() });
    }
    return layers;
  }

  private couchPlayers(): void {
    const c = this.c, scale = activityContactScale('vonder-apartment', 'floor', 790);
    for (const seat of VONDER_COOP_SEATS) {
      drawCouchCharacter(c, this.assets, seat.who, seat, scale);
    }
  }

  private television(opacity: number): void {
    const c = this.c;
    // The existing TV's lit screen stays inside its painted bezel.
    c.save(); c.globalAlpha *= opacity;
    c.beginPath(); c.moveTo(1433, 416); c.lineTo(1629, 421);
    c.lineTo(1628, 586); c.lineTo(1433, 557); c.closePath(); c.clip();
    const glow = c.createLinearGradient(1433, 416, 1629, 586);
    glow.addColorStop(0, '#425c76'); glow.addColorStop(1, '#243640');
    c.fillStyle = glow; c.fillRect(1433, 416, 196, 170);
    c.fillStyle = '#899582'; c.fillRect(1445, 523, 75, 6); c.fillRect(1560, 489, 70, 6);
    c.fillStyle = '#e6b778'; c.fillRect(1467, 507, 8, 16);
    c.fillStyle = '#acc5c3'; c.fillRect(1491, 507, 8, 16); c.restore();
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

  /** Six authored whole-body frames share one scale, floor contact and timing. */
  private timelapse(): void {
    const lapse = this.game.scriptPresentation.timelapse;
    const image = this.assets.enricoTimelapse;
    if (!lapse) return;
    const c = this.c, frame = lapse.frame;
    c.save();
    // Let the last seasonal light and particles settle back into the room.
    const seasonOpacity = effectOpacity(this.game.scriptPresentation.effects, 'seasons');
    const tints = ['#7aa7bb', '#8ca989', '#aec786', '#e4c175', '#e6ae63', '#b57c62'];
    for (const x of [477, 819, 1170]) {
      c.globalAlpha = .19 * seasonOpacity; c.fillStyle = tints[frame]; c.fillRect(x, 129, 91, 284);
      c.globalAlpha = .45 * seasonOpacity;
      if (frame < 2) {
        c.strokeStyle = '#d6e5e8'; c.lineWidth = 2;
        for (let i = 0; i < 10; i++) {
          const y = 140 + (i * 43 + lapse.elapsedMs * .1) % 258;
          c.beginPath(); c.moveTo(x + i * 13 % 83, y); c.lineTo(x + i * 13 % 83 - 3, y + 9); c.stroke();
        }
      } else {
        c.fillStyle = frame === 5 ? '#b9793b' : '#73915a';
        for (let i = 0; i < 6; i++) c.fillRect(x + 9 + i * 19 % 76, 329 + i * 13 % 58, 5, 3);
      }
    }
    if (!lapse.active || !image) { c.restore(); return; }
    c.globalAlpha = 1;
    const baseline = 785;
    const scale = activityContactScale('turin-apartment', 'floor', baseline);
    drawCharacter(c, this.assets, { who: 'nur', outfit: 'everyday', frame: 0,
      x: 760, y: baseline, scale, direction: 'right' });
    const edges = [0, 380, 735, 1084, 1431, 1780, 2172];
    const feet = [235, 587, 934, 1285, 1632, 1984];
    const size = scale * 222 / 610;
    c.imageSmoothingEnabled = false;
    c.drawImage(image, edges[frame], 0, edges[frame + 1] - edges[frame], 724,
      980 - (feet[frame] - edges[frame]) * size, baseline - 678 * size,
      (edges[frame + 1] - edges[frame]) * size, 724 * size);
    // A brief, restrained shutter between the six discrete illustrations.
    const shutter = Math.max(0, 1 - lapse.elapsedMs % 1100 / 135);
    c.globalAlpha = shutter * .34; c.fillStyle = '#f1dcc1'; c.fillRect(0, 0, 1672, 941);
    c.restore();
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
    c.save();
    if (actor.plane === 'floor' && actor.contact === 'feet') {
      c.fillStyle = 'rgba(38,29,34,.22)'; c.beginPath();
      c.ellipse(actor.position.x, actor.position.y + 2, 26 * scale, 7 * scale, 0, 0, Math.PI * 2); c.fill();
    }
    c.translate(actor.position.x, actor.position.y);
    c.scale(scale * supportingMirror(actor), scale);
    c.imageSmoothingEnabled = false;
    c.drawImage(image, frame.source.x, frame.source.y, frame.source.w, frame.source.h,
      -origin.x, -origin.y, frame.width, frame.height);
    c.restore();
  }

  private ropes(): void {
    const state = this.game.supporting;
    for (const rope of state.ropes) {
      const climber = state.actors.find(actor => actor.id === rope.climber)!;
      const belayer = state.actors.find(actor => actor.id === rope.belayer)!;
      const climberArt = supportingCharacters[climber.id].art;
      const belayerArt = supportingCharacters[belayer.id].art;
      const c = this.c;
      c.save(); c.strokeStyle = '#486575'; c.lineWidth = 2.4; c.lineCap = 'round'; c.lineJoin = 'round';
      if (climberArt && this.assets[climberArt.asset]) {
        const harness = supportingPin(state, climber, 'harness');
        this.ropeSegment(rope.anchor, harness, (1 - rope.tension) * 19);
      }
      if (belayerArt && this.assets[belayerArt.asset]) {
        const device = supportingPin(state, belayer, 'harness');
        // A guidance gesture releases the upper hand, never the brake hand.
        // In that whole-body pose the live strand goes directly to the device.
        const guide = supportingFrame(belayer)?.pins.guideHand
          ? supportingPin(state, belayer, 'guideHand') : device;
        const brake = supportingPin(state, belayer, 'brakeHand');
        this.ropeSegment(rope.anchor, guide, 5);
        c.beginPath(); c.moveTo(guide.x, guide.y); c.lineTo(device.x, device.y);
        c.lineTo(brake.x, brake.y); c.lineTo(brake.x + 12, belayer.position.y + 1); c.stroke();
        c.fillStyle = '#a4b7bc'; c.beginPath(); c.ellipse(device.x, device.y, 4, 6, -.3, 0, Math.PI * 2); c.fill();
      }
      if (climberArt || belayerArt) {
        c.fillStyle = '#9faaa9'; c.beginPath(); c.arc(rope.anchor.x, rope.anchor.y, 4, 0, Math.PI * 2); c.fill();
      }
      c.restore();
    }
  }

  private ropeSegment(from: Point, to: Point, sag: number): void {
    const c = this.c;
    c.beginPath(); c.moveTo(from.x, from.y);
    c.quadraticCurveTo((from.x + to.x) / 2 + sag, (from.y + to.y) / 2, to.x, to.y); c.stroke();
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
    const x = TURIN_PAN.x + (state.stove === 'off-heat' ? 25 : 0), y = TURIN_PAN.y;
    c.save(); c.globalAlpha *= stoveOpacity(state);
    c.lineWidth = 2; c.strokeStyle = '#433a36'; c.fillStyle = '#544c44';
    c.beginPath(); c.ellipse(x, y, 31, 9, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#c9a85b'; c.beginPath(); c.ellipse(x, y - 2, 25, 5, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#594b40'; c.lineWidth = 5; c.beginPath(); c.moveTo(x + 27, y); c.lineTo(x + 57, y + 6); c.stroke();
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
