import type { Game } from '../core/Game';
import { PHOTO_DISSOLVE_MS } from '../content/storyPhotos';
import type { Actor, Assets, GameState, Rect } from '../core/types';
import { spriteFrame, actorScale } from '../actors/Actor';
import { drawCharacter, grownInTurin, outfitForScene, type Protagonist } from '../actors/CharacterAppearance';
import { REFERENCE_BODY_HEIGHT, calibrationHeight } from '../systems/SceneScale';
import { ATLAS_SCALE, PROTAGONIST_HEIGHT } from '../actors/castProportions';
import { JapanStage } from './JapanStage';
import { CoastStage } from './CoastStage';
import { drawCastleAscent } from './ClimbStage';
import { ActivityStage } from './ActivityStage';
import { SupportingStage } from './SupportingStage';
import { drawReadingCharacter, drawReadingMotes, readingSoles } from '../actors/ReadingAppearance';
import { drawIcecreamCharacter, icecreamSoles } from '../actors/IcecreamAppearance';
import { Interface, type MusicControls } from '../ui/Interface';
import { uiSurface } from '../ui/chrome';
import { drawAtmosphere, drawCall, drawCooking, drawPassage, drawStoryActor } from './NarrativeStage';
import { interfaceTokens as theme } from '../ui/tokens';
import { scaleReviewActors } from '../platform/scaleReview';
import { effectOpacity } from '../systems/SceneEffects';
import { drawModenaPropShadow, drawModenaTable } from './ModenaTable';
import { drawContactShadow } from './SceneContacts';
import { foregroundLayers } from './SceneForeground';
import { ATLAS_FOOT_PIVOT_Y, ATLAS_SEAT_PIVOT_Y, soleContacts } from '../actors/atlasLayout';

/** One layered scene renderer for both hosts. Content, actors and all interface
 * state remain independent of the background illustrations. */
export class SceneRenderer {
  private readonly japan: JapanStage;
  private readonly coast: CoastStage;
  private readonly activity: ActivityStage;
  private readonly supporting: SupportingStage;
  private readonly ui: Interface;
  private lastScene?: GameState;
  private lastView?: string;
  private outgoingFrame?: HTMLCanvasElement;
  private dissolveStart?: number;
  private photoDissolve = false;

  constructor(readonly ctx: CanvasRenderingContext2D, readonly assets: Assets, readonly game: Game,
    music?: Pick<MusicControls, 'muted'>) {
    this.japan = new JapanStage(ctx, assets, game);
    this.coast = new CoastStage(ctx, assets, game);
    this.activity = new ActivityStage(ctx, assets, game);
    this.supporting = new SupportingStage(ctx, assets, game);
    this.ui = new Interface(ctx, assets, game, music);
  }

  /** Scene time pauses the dissolve when Journey opens or the game loses focus. */
  get dissolveOpacity(): number {
    if (this.dissolveStart === undefined) return 0;
    const duration = this.photoDissolve ? PHOTO_DISSOLVE_MS / 1000 : this.game.scriptPresentation.tableau ? .62 : .24;
    const t = Math.max(0, Math.min(1, (this.game.state.elapsed - this.dissolveStart) / duration));
    return 1 - t * t * (3 - 2 * t);
  }

  private keepFrame(): void {
    const source = this.ctx.canvas;
    if (!this.outgoingFrame) {
      this.outgoingFrame = document.createElement('canvas');
      this.outgoingFrame.width = source.width;
      this.outgoingFrame.height = source.height;
    }
    this.outgoingFrame.getContext('2d')!.drawImage(source, 0, 0);
  }

  private updateDissolve(): void {
    const g = this.game;
    const view = g.closing ? 'closing' : g.scriptPresentation.photo ? 'photo:' + g.scriptPresentation.photo.id
      : g.interlude ? 'call' : g.platformer ? 'platformer'
      : g.climbElapsedMs !== null ? 'climb' : g.scriptPresentation.tableau ?? g.coast.phase;
    if (g.state !== this.lastScene || g.isTransitioning || g.atOpening) {
      if (g.leavingPhoto && g.state !== this.lastScene) this.keepFrame();
      this.dissolveStart = undefined;
    } else if (g.state.mode === 'journey') {
      return;
    } else if (view === 'closing') {
      // The scripted final fade owns the full frame until a fresh advance.
      this.dissolveStart = undefined;
    } else if (view !== this.lastView) {
      this.photoDissolve = this.lastView === 'closing' || view.startsWith('photo:') || !!this.lastView?.startsWith('photo:');
      this.keepFrame();
      this.dissolveStart = g.state.elapsed;
    } else if (this.dissolveOpacity === 0) this.dissolveStart = undefined;
    this.lastScene = g.state;
    this.lastView = view;
  }

  render(): void {
    const c = this.ctx, g = this.game, state = g.state, location = g.location;
    this.updateDissolve();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, location.width, location.height);
    if (g.atOpening) {
      c.drawImage(this.assets[location.background], 0, 0, location.width, location.height);
      if (state.mode === 'journey') this.ui.journey();
      this.transition();
      return;
    }
    if (g.interlude) {
      drawCall(c, this.assets, g);
      this.ui.hud();
      if (state.mode === 'journey') this.ui.journey();
      this.transition();
      return;
    }
    c.save();
    const climb = g.climbElapsedMs;
    c.drawImage(this.assets[location.background], 0, 0, location.width, location.height);
    if (location.id === 'vonder-apartment') drawCooking(c, g);
    const staged = g.content.activity === 'seated-meal' || g.content.activity === 'canoe' || this.coast.active;
    if (staged) {
      this.japan.render();
      this.coast.render();
      if (this.coast.active) {
        const rider = g.coast.phase === 'surf' ? 'nur' : 'enrico';
        const observer = g.actors.find(actor => actor.id !== rider);
        if (observer) {
          this.shadow(observer);
          this.actor(observer);
        }
      }
    } else {
      const actors = climb !== null ? [] : (scaleReviewActors(g) ?? g.actors).filter(actor => !this.supporting.hideActor(actor));
      if (location.id === 'modena-2019') {
        for (const prop of location.props) drawModenaPropShadow(c, prop);
      }
      for (const actor of actors) this.shadow(actor);
      const layers = location.props.map(prop => ({
        depth: prop.depth,
        draw: () => {
          const image = this.assets[prop.asset];
          if (location.id === 'modena-2019' && prop.id === 'table') {
            drawModenaTable(c, image, prop, effectOpacity(g.scriptPresentation.effects, 'beers'));
          } else c.drawImage(image, prop.x, prop.y, prop.w, prop.h);
        },
      }));
      if (climb !== null) layers.push({ depth: 797, draw: () => drawCastleAscent(c, this.assets, climb) });
      layers.push(...this.supporting.layers());
      layers.push(...foregroundLayers(c, this.assets[location.background], location.id));
      for (const actor of [...actors].reverse()) layers.push({ depth: actor.y, draw: () => this.actor(actor) });
      layers.sort((a, b) => a.depth - b.depth).forEach(layer => layer.draw());
      if (location.id === 'windsor-long-walk') drawReadingMotes(c, g);
    }
    this.activity.world();
    this.lighting();
    drawAtmosphere(c, g);
    c.restore();
    if (g.scriptPresentation.photo) {
      drawPassage(c, this.assets, g);
      this.ui.hud();
      if (state.mode === 'journey') this.ui.journey();
      this.transition();
      return;
    }
    this.ui.markers();
    this.ui.hud();
    if (g.scriptPresentation.phoneCall) drawCall(c, this.assets, g);
    if (state.mode === 'dialogue') this.ui.dialogue();
    this.activity.hud();
    if (state.mode === 'journey') this.ui.journey();
    if (state.mode !== 'journey') drawPassage(c, this.assets, g);
    if (state.debug && climb === null) this.debug();
    if (state.scaleGuide && state.mode === 'world' && !this.coast.active && climb === null) this.scaleStudy();
    this.supporting.debug();
    this.transition();
  }

  private transition(): void {
    if (this.game.state.mode === 'journey' && !this.game.isTransitioning) return;
    const remaining = this.dissolveOpacity;
    if (this.game.leavingPhoto || this.photoDissolve && remaining > 0) {
      // One continuous dissolve from the setting to the still, between stills
      // and directly into the next setting. No black frame or old-room flash.
      if (this.outgoingFrame && (!this.game.leavingPhoto || this.game.sceneTransition?.arriving)) {
        this.ctx.save();
        this.ctx.globalAlpha = this.game.leavingPhoto ? this.game.fade : remaining;
        this.ctx.drawImage(this.outgoingFrame, 0, 0);
        this.ctx.restore();
      }
      return;
    }
    if (this.outgoingFrame && remaining > 0) {
      // Separate views at the middle of the dip so the two HUDs and casts
      // never appear superimposed when the camera or equipment changes.
      if (remaining > .5) this.ctx.drawImage(this.outgoingFrame, 0, 0);
      this.ctx.save();
      this.ctx.globalAlpha = 1 - Math.abs(2 * remaining - 1);
      this.ctx.fillStyle = this.game.interlude ? '#08090b' : '#20171e';
      this.ctx.fillRect(0, 0, this.game.location.width, this.game.location.height);
      this.ctx.restore();
    }
    const opacity = this.game.fade;
    if (opacity <= 0) return;
    this.ctx.fillStyle = `rgba(32,23,30,${opacity})`;
    this.ctx.fillRect(0, 0, this.game.location.width, this.game.location.height);
  }

  private shadow(actor: Actor): void {
    const c = this.ctx, depth = actorScale(actor), scale = depth * ATLAS_SCALE[actor.id];
    const effects = this.game.scriptPresentation.effects;
    const facing = actor.direction === 'right' ? 1 : -1;
    const reading = effects.book === 'in-use' && actor.id === 'enrico' && !!this.assets.enricoReading;
    const soles = reading ? readingSoles(actor, this.game.scriptPresentation.readingPhase)
      : effects.icecream === 'in-use' ? icecreamSoles(actor)
      : soleContacts(actor.id, spriteFrame(actor).col).map(([x, y]) => ({
        x: actor.x + x * facing * scale, y: actor.y + y * scale,
      }));
    const centerX = (soles[0].x + soles[1].x) / 2;
    const floorY = reading ? (soles[0].y + soles[1].y) / 2 : actor.y;
    drawContactShadow(c, centerX, floorY, 40 * scale, 8 * scale, .25);
    for (const sole of soles) {
      drawContactShadow(c, sole.x, sole.y + depth, 18 * scale, 4 * scale, .52);
    }
    const stairSeat = actor.pose === 'sit' && this.game.location.id === 'tokyo-night';
    if (stairSeat) {
      const hip = actor.y - (ATLAS_FOOT_PIVOT_Y - ATLAS_SEAT_PIVOT_Y) * scale;
      const behind = actor.direction === 'right' ? -7 : 7;
      drawContactShadow(c, actor.x + behind * scale, hip, 34 * scale, 5 * scale, .5);
    }
  }

  private actor(actor: Actor): void {
    if (drawStoryActor(this.ctx, this.assets, this.game, actor)) return;
    if (this.supporting.timelapseActor(actor)) return;
    if (drawReadingCharacter(this.ctx, this.assets, this.game, actor)) return;
    if (drawIcecreamCharacter(this.ctx, this.assets, this.game, actor)) return;
    drawCharacter(this.ctx, this.assets, {
      who: actor.id as Protagonist,
      atlas: actor.pose === 'sit' && this.game.scriptPresentation.serious ? 'quietSeats'
        : actor.id === 'enrico' && grownInTurin(this.game) ? 'enricoTurin' : undefined,
      outfit: outfitForScene(this.game.location.id),
      frame: spriteFrame(actor).col,
      x: actor.x, y: actor.y,
      scale: actorScale(actor),
      direction: actor.direction,
    });
  }

  private lighting(): void {
    const c = this.ctx;
    c.save(); c.globalCompositeOperation = 'screen';
    for (const [x, y, radius] of this.game.location.lightPoints ?? []) {
      const glow = c.createRadialGradient(x, y, 0, x, y, radius);
      glow.addColorStop(0, 'rgba(255,185,95,.045)'); glow.addColorStop(1, 'rgba(255,160,70,0)');
      c.fillStyle = glow; c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    c.restore();
  }

  private scaleStudy(): void {
    const g = this.game, c = this.ctx, calibration = g.location.calibration;
    if (!calibration) return;
    c.save();
    for (const guide of [calibration.far, calibration.near]) {
      if (guide.x === undefined) continue;
      const actual = calibrationHeight(guide.feetY, calibration) * PROTAGONIST_HEIGHT[g.state.player.id] / REFERENCE_BODY_HEIGHT;
      const ghost: Actor = { ...g.state.player, x: guide.x, y: guide.feetY, pose: 'idle', moving: false, direction: 'right' };
      c.globalAlpha = .45; this.actor(ghost); c.globalAlpha = 1;
      c.strokeStyle = '#9fe7d8'; c.lineWidth = 2;
      c.beginPath();
      c.moveTo(guide.x + 58, guide.feetY); c.lineTo(guide.x + 58, guide.feetY - actual);
      c.moveTo(guide.x + 47, guide.feetY); c.lineTo(guide.x + 69, guide.feetY);
      c.moveTo(guide.x + 47, guide.feetY - actual); c.lineTo(guide.x + 69, guide.feetY - actual);
      c.stroke();
      this.panel({ x: guide.x - 105, y: guide.feetY + 12, w: 275, h: 52 });
      this.text(`${guide.label}: ${Math.round(actual)} px`, guide.x + 32, guide.feetY + 45, 19, 'center');
    }
    this.panel({ x: 410, y: 242, w: 870, h: 76 });
    this.text('F4 · human scale / floor contact', 845, 273, 26, 'center');
    this.text('Two authored references · stable body proportions, speed and stride', 845, 302, 21, 'center');
    c.restore();
  }

  private debug(): void {
    const c = this.ctx, g = this.game, location = g.location;
    c.save(); c.lineWidth = 2; c.strokeStyle = '#6cebd4'; c.beginPath();
    location.walkArea.forEach((point, index) => index ? c.lineTo(point.x, point.y) : c.moveTo(point.x, point.y));
    c.closePath(); c.stroke();
    c.strokeStyle = '#ff8f86';
    for (const obstacle of location.obstacles) c.strokeRect(obstacle.x, obstacle.y, obstacle.w, obstacle.h);
    for (const interaction of g.activeInteractions) {
      c.beginPath(); c.arc(interaction.position.x, interaction.position.y, interaction.radius, 0, Math.PI * 2); c.stroke();
    }
    for (const actor of g.actors) {
      c.strokeStyle = '#e4b78c'; c.beginPath(); c.arc(actor.x, actor.y, 5, 0, Math.PI * 2); c.stroke();
    }
    this.panel({ x: 400, y: 242, w: 873, h: 43 });
    this.text(`F3 · ${g.state.stage} · ${Math.round(g.state.player.x)}, ${Math.round(g.state.player.y)} · feet collisions`, 836, 272, 21, 'center');
    c.restore();
  }

  private panel(rect: Rect): void {
    uiSurface(this.ctx, rect, theme.panel);
  }

  private text(label: string, x: number, y: number, size: number, align: CanvasTextAlign): void {
    const c = this.ctx;
    c.font = `${size}px ${theme.font}`; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillStyle = theme.ink; c.fillText(label, x, y);
  }
}
