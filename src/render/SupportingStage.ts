import type { Assets, Point } from '../core/types';
import type { Game } from '../core/Game';
import { drawCharacter } from '../actors/CharacterAppearance';
import { activityContactScale } from '../content/scaleProfiles';
import { arrivalPose, drawArrivalCharacter, TURIN_ARRIVAL } from '../actors/ArrivalAppearance';
import { supportingCharacters, supportingActorScale, supportingFrame, supportingMirror, supportingPin,
  TURIN_TABLE_CONTACTS, TURIN_PAN, turinTableFacing, type SupportingActor } from '../actors/SupportingCharacters';

interface Layer { depth: number; draw: () => void }

/** Supporting actors use complete illustrated poses and the same depth planes as
 * the leads. Scene actions change pose/state; this class contains no story words. */
export class SupportingStage {
  constructor(private c: CanvasRenderingContext2D, private assets: Assets, private game: Game) {}

  get hideOrdinaryActors(): boolean { return this.game.supporting.tableSeated; }

  layers(): Layer[] {
    const state = this.game.supporting;
    const layers: Layer[] = [];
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
      if (state.tableSeated) {
        layers.push({ depth: 670, draw: () => this.tableActors('far') });
        layers.push({ depth: 700, draw: () => this.tableForeground() });
        layers.push({ depth: 705, draw: () => this.tableActors('near') });
      }
      if (state.arrivalVisible) layers.push({ depth: 835, draw: () => this.arrivingEnrico() });
      if (state.bags) layers.push({ depth: 841, draw: () => this.bags() });
      if (state.stove !== 'idle') layers.push({ depth: 645, draw: () => this.pan() });
    }
    return layers;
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

  private tableActors(side: 'near' | 'far'): void {
    for (const who of ['nur', 'enrico'] as const) {
      const contact = TURIN_TABLE_CONTACTS[who];
      if (contact.side !== side) continue;
      const scale = activityContactScale('turin-apartment', 'floor', contact.floorY);
      drawCharacter(this.c, this.assets, { who, outfit: 'everyday', frame: 9,
        x: contact.x, y: contact.pelvisY + (246 - 186) * scale, scale,
        direction: turinTableFacing(this.game.supporting, who) });
    }
  }

  /** Static foreground scenery is clipped from the unchanged background. This
   * restores the existing glass tabletop over complete seated actors; no actor
   * or moving scenery rectangle is extracted from a screenshot. */
  private tableForeground(): void {
    const c = this.c;
    c.save(); c.beginPath();
    c.moveTo(1157, 430); c.lineTo(1669, 491); c.lineTo(1671, 561);
    c.lineTo(1305, 597); c.lineTo(1162, 485); c.closePath(); c.clip();
    c.drawImage(this.assets[this.game.location.background], 0, 0, 1672, 941); c.restore();
  }

  private arrivingEnrico(): void {
    const { x, y } = TURIN_ARRIVAL;
    const scale = activityContactScale('turin-apartment', 'floor', y);
    this.c.save(); this.c.fillStyle = 'rgba(38,29,34,.22)'; this.c.beginPath();
    this.c.ellipse(x, y + 2, 26 * scale, 7 * scale, 0, 0, Math.PI * 2); this.c.fill(); this.c.restore();
    drawArrivalCharacter(this.c, this.assets, this.game.supporting);
  }

  private bags(): void {
    const state = this.game.supporting, c = this.c;
    const { bagGrip, bagHeight, floorY } = arrivalPose(state);
    const bagScale = bagHeight / 33;
    c.save(); c.fillStyle = 'rgba(38,29,34,.18)'; c.beginPath(); c.ellipse(bagGrip.x + 13 * bagScale, floorY + 2, 30 * bagScale, 6 * bagScale, 0, 0, Math.PI * 2); c.fill();
    c.translate(bagGrip.x, bagGrip.y); c.scale(bagScale, bagScale);
    c.fillStyle = '#786958'; c.strokeStyle = '#493f37'; c.lineWidth = 2;
    c.beginPath(); c.roundRect(-17, 6, 34, 27, 3); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-7, 6); c.lineTo(-7, 0); c.lineTo(7, 0); c.lineTo(7, 6); c.stroke();
    c.strokeStyle = '#b19d7c'; c.beginPath(); c.moveTo(-10, 8); c.lineTo(-10, 31); c.moveTo(10, 8); c.lineTo(10, 31); c.stroke();
    // Both handles share his measured closed hand, then remain at that exact
    // release position while the complete body returns upright.
    c.strokeStyle = '#344e55'; c.beginPath(); c.moveTo(1, 0); c.lineTo(19, 16); c.moveTo(7, 0); c.lineTo(33, 16); c.stroke();
    c.fillStyle = '#496268'; c.beginPath(); c.roundRect(17, 15, 22, 18, 3); c.fill();
    c.restore();
  }

  private pan(): void {
    const c = this.c, state = this.game.supporting;
    const x = TURIN_PAN.x + (state.stove === 'off-heat' ? 25 : 0), y = TURIN_PAN.y;
    c.save(); c.lineWidth = 2; c.strokeStyle = '#433a36'; c.fillStyle = '#544c44';
    c.beginPath(); c.ellipse(x, y, 31, 9, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#c9a85b'; c.beginPath(); c.ellipse(x, y - 2, 25, 5, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#594b40'; c.lineWidth = 5; c.beginPath(); c.moveTo(x + 27, y); c.lineTo(x + 57, y + 6); c.stroke();
    if (state.stove === 'stirring') {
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
