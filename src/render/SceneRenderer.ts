import type { Game } from '../core/Game';
import type { Actor, Assets, GameState, Rect } from '../core/types';
import { spriteFrame, actorScale } from '../actors/Actor';
import { drawCharacter, outfitForScene, type Protagonist } from '../actors/CharacterAppearance';
import { calibrationHeight } from '../systems/SceneScale';
import { JapanStage } from './JapanStage';
import { CoastStage } from './CoastStage';
import { ClimbStage } from './ClimbStage';
import { ActivityStage } from './ActivityStage';
import { SupportingStage } from './SupportingStage';
import { drawReadingCharacter, drawReadingMotes } from '../actors/ReadingAppearance';
import { drawIcecreamCharacter } from '../actors/IcecreamAppearance';
import { Interface, type MusicControls } from '../ui/Interface';
import { uiSurface } from '../ui/chrome';
import { interfaceTokens as theme, uiText, type UiScrim } from '../ui/tokens';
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
  private readonly climb: ClimbStage;
  private readonly activity: ActivityStage;
  private readonly supporting: SupportingStage;
  private readonly ui: Interface;
  private lastScene?: GameState;
  private lastView?: string;
  private outgoingFrame?: HTMLCanvasElement;
  private dissolveStart?: number;

  constructor(readonly ctx: CanvasRenderingContext2D, readonly assets: Assets, readonly game: Game,
    music?: Pick<MusicControls, 'muted'>) {
    this.japan = new JapanStage(ctx, assets, game);
    this.coast = new CoastStage(ctx, assets, game);
    this.climb = new ClimbStage(ctx, assets);
    this.activity = new ActivityStage(ctx, assets, game);
    this.supporting = new SupportingStage(ctx, assets, game);
    this.ui = new Interface(ctx, assets, game, music);
  }

  /** A brief visual handoff, independent of input and physics. The outgoing
   * frame is copied only when entering/leaving an activity or cutting to the call. */
  get dissolveOpacity(): number {
    if (this.dissolveStart === undefined) return 0;
    const t = Math.max(0, Math.min(1, (this.game.state.elapsed - this.dissolveStart) / .24));
    return 1 - t * t * (3 - 2 * t);
  }

  private updateDissolve(): void {
    const g = this.game;
    const view = g.interlude ? 'call' : g.platformer ? 'platformer'
      : g.climbElapsedMs !== null ? 'climb' : g.coast.phase;
    if (g.state !== this.lastScene || g.isTransitioning || g.state.mode === 'journey' || g.atOpening) {
      this.dissolveStart = undefined;
    } else if (view !== this.lastView) {
      const source = this.ctx.canvas;
      if (!this.outgoingFrame) {
        this.outgoingFrame = document.createElement('canvas');
        this.outgoingFrame.width = source.width;
        this.outgoingFrame.height = source.height;
      }
      this.outgoingFrame.getContext('2d')!.drawImage(source, 0, 0);
      this.dissolveStart = g.state.elapsed;
    } else if (this.dissolveOpacity === 0) this.dissolveStart = undefined;
    this.lastScene = g.state;
    this.lastView = view;
  }

  render(onBackground?: (scrims: () => readonly UiScrim[]) => void): void {
    const c = this.ctx, g = this.game, state = g.state, location = g.location;
    this.updateDissolve();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, location.width, location.height);
    if (g.atOpening) {
      c.drawImage(this.assets[location.background], 0, 0, location.width, location.height);
      onBackground?.(() => []);
      if (state.mode === 'journey') this.ui.journey();
      this.transition();
      return;
    }
    if (g.interlude) {
      c.fillStyle = '#08090b'; c.fillRect(0, 0, location.width, location.height);
      onBackground?.(() => this.ui.scrims());
      const call = g.interlude;
      if (call.display) {
        const opacity = call.phoneOpacity;
        const shake = opacity === 1 ? Math.sin(call.elapsedMs * .075) * 2.5 : 0;
        c.save(); c.globalAlpha = opacity; c.translate(836 + shake, 401);
        c.strokeStyle = theme.muted; c.lineWidth = 3;
        c.strokeRect(-20, -43, 40, 72);
        c.fillStyle = theme.muted; c.fillRect(-6, 20, 12, 3);
        c.globalAlpha *= .35 + .2 * Math.sin(call.elapsedMs * .018);
        for (const sign of [-1, 1]) {
          c.beginPath(); c.arc(sign * 28, -6, 12, sign < 0 ? 2 : -1.1, sign < 0 ? 4.2 : 1.1); c.stroke();
        }
        c.restore();
        c.save(); c.globalAlpha = opacity;
        uiText(c, call.display, 836, 501, 29, theme.ink, 'center'); c.restore();
      }
      this.ui.hud();
      if (state.mode === 'dialogue') this.ui.dialogue();
      if (state.mode === 'journey') this.ui.journey();
      this.transition();
      return;
    }
    c.save();
    const climb = g.climbElapsedMs;
    if (climb !== null) {
      this.climb.applyCamera();
      this.climb.background();
    } else c.drawImage(this.assets[location.background], 0, 0, location.width, location.height);
    onBackground?.(() => this.ui.scrims());
    if (location.id === 'castle-top-rope' && climb === null) this.climb.scenery();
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
    } else if (climb === null) {
      const actors = this.supporting.hideOrdinaryActors ? [] : (scaleReviewActors(g) ?? g.actors);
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
      layers.push(...this.supporting.layers());
      layers.push(...foregroundLayers(c, this.assets[location.background], location.id));
      for (const actor of [...actors].reverse()) layers.push({ depth: actor.y, draw: () => this.actor(actor) });
      layers.sort((a, b) => a.depth - b.depth).forEach(layer => layer.draw());
      if (location.id === 'windsor-long-walk') drawReadingMotes(c, g);
    }
    if (climb !== null) this.climb.world(climb);
    this.activity.world();
    this.lighting();
    c.restore();
    this.ui.markers();
    this.ui.hud();
    this.activity.hud();
    if (state.mode === 'dialogue') this.ui.dialogue();
    if (state.mode === 'journey') this.ui.journey();
    if (state.debug && climb === null) this.debug();
    if (state.scaleGuide && state.mode === 'world' && !this.coast.active && climb === null) this.scaleStudy();
    if (climb === null) this.supporting.debug();
    this.transition();
  }

  private transition(): void {
    const remaining = this.dissolveOpacity;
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
    const c = this.ctx, scale = actorScale(actor);
    const effects = this.game.scriptPresentation.effects;
    if (effects.icecream === 'in-use' || (effects.book === 'in-use' && actor.id === 'enrico')) {
      drawContactShadow(c, actor.x, actor.y + 1, 32 * scale, 9 * scale, .43);
      return;
    }
    const stairSeat = actor.pose === 'sit' && this.game.location.id === 'tokyo-night';
    const facing = actor.direction === 'right' ? 1 : -1;
    const soles = soleContacts(actor.id, spriteFrame(actor).col);
    const center = (soles[0][0] + soles[1][0]) / 2;
    drawContactShadow(c, actor.x + center * facing * scale, actor.y, 40 * scale, 8 * scale, .25);
    for (const [x, y] of soles) {
      drawContactShadow(c, actor.x + x * facing * scale, actor.y + (y + 1) * scale,
        18 * scale, 4 * scale, .52);
    }
    if (stairSeat) {
      const hip = actor.y - (ATLAS_FOOT_PIVOT_Y - ATLAS_SEAT_PIVOT_Y) * scale;
      const behind = actor.direction === 'right' ? -7 : 7;
      drawContactShadow(c, actor.x + behind * scale, hip, 34 * scale, 5 * scale, .5);
    }
  }

  private actor(actor: Actor): void {
    if (this.supporting.timelapseActor(actor)) return;
    if (drawReadingCharacter(this.ctx, this.assets, this.game, actor)) return;
    if (drawIcecreamCharacter(this.ctx, this.assets, this.game, actor)) return;
    drawCharacter(this.ctx, this.assets, {
      who: actor.id as Protagonist,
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
      const actual = calibrationHeight(guide.feetY, calibration) * (g.state.player.id === 'enrico' ? 222 / 208 : 1);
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
