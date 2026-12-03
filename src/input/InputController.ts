import type { Game } from '../core/Game';
import { GAME_NAME } from '../core/identity';
import { inRect, type Point } from '../core/types';
import { LIVE_UI, JOURNEY_UI, journeyRows, clampJourneyScroll, interactionAt } from '../ui/Interface';
import { activityActionAt, activityPointer } from '../render/ActivityStage';

/** One explicit input context. A timing key never leaks into movement, and all
 * listeners are released with their host. Pointer coordinates stay in world units. */
export class InputController {
  private removers: (() => void)[] = [];
  private returnFocus: HTMLElement | null = null;

  constructor(readonly game: Game, readonly canvas: HTMLCanvasElement) {
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', `${GAME_NAME}. Arrows or WASD to walk, E to interact nearby, or choose an action at the bottom of the screen. The left and right edge arrows visit the previous and next place. J, M or Escape opens Journey. In Journey use up/down to select a place and Enter to visit. Page Up/Down moves five places. T toggles the session Test control.`);
    this.on(window, 'keydown', (event: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'F3', 'F4', 'Tab', 'Home', 'End', 'PageUp', 'PageDown'].includes(event.key)) event.preventDefault();
      this.withFocus(() => game.keyDown(event.key, event.repeat, event.timeStamp));
    });
    this.on(window, 'keyup', (event: KeyboardEvent) => game.keyUp(event.key));
    this.on(window, 'blur', () => game.focusLost(performance.now()));
    this.on(window, 'focus', () => game.focusGained(performance.now()));
    this.on(document, 'visibilitychange', () => {
      if (document.hidden) game.focusLost(performance.now());
      else game.focusGained(performance.now());
    });
    this.on(canvas, 'pointerdown', (event: PointerEvent) => {
      game.inputTimestamp(event.timeStamp);
      canvas.focus({ preventScroll: true });
      this.withFocus(() => this.click(this.point(event)));
    });
    this.on(canvas, 'pointermove', (event: PointerEvent) => {
      const point = this.point(event);
      const menu = game.state.mode === 'journey';
      const book = !menu && inRect(point, LIVE_UI.journey);
      const replay = !menu && !game.interlude && inRect(point, LIVE_UI.replay);
      const interfaceHit = menu
        ? [JOURNEY_UI.test, JOURNEY_UI.close, JOURNEY_UI.visit].some(rect => inRect(point, rect))
          || inRect(point, JOURNEY_UI.roster) && journeyRows(game.journey.scrollY).some(row => inRect(point, row.rect))
        : book || replay || (!!game.scriptAction && !game.line && inRect(point, LIVE_UI.scriptAction))
          || (game.state.mode === 'dialogue' && inRect(point, LIVE_UI.dialogue)) || !!activityActionAt(game, point);
      canvas.title = replay ? 'Replay this scene' : book ? 'Journey' : '';
      const hotspot = interactionAt(game, point);
      canvas.style.cursor = !game.isTransitioning && (hotspot ? hotspot.enabled : interfaceHit) ? 'pointer' : 'default';
    });
    this.on(canvas, 'wheel', (event: WheelEvent) => {
      if (game.state.mode !== 'journey') return;
      event.preventDefault();
      const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 24 : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? JOURNEY_UI.roster.h : 1;
      game.journey.scrollY = clampJourneyScroll(game.journey.scrollY + event.deltaY * unit);
      game.journey.revealSelection = false;
    }, { passive: false });
  }

  private on(target: EventTarget, name: string, handler: (event: any) => void, options?: AddEventListenerOptions): void {
    target.addEventListener(name, handler, options);
    this.removers.push(() => target.removeEventListener(name, handler, options));
  }

  private withFocus(action: () => void): void {
    const wasOpen = this.game.state.mode === 'journey';
    if (!wasOpen) {
      const active = document.activeElement;
      this.returnFocus = active instanceof HTMLElement && active !== document.body && active !== document.documentElement ? active : this.canvas;
    }
    action();
    if (wasOpen && this.game.state.mode !== 'journey') (this.returnFocus ?? this.canvas).focus({ preventScroll: true });
  }

  point(event: MouseEvent): Point {
    const rect = this.canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * 1672 / rect.width, y: (event.clientY - rect.top) * 941 / rect.height };
  }

  click(point: Point): void {
    const g = this.game, state = g.state;
    if (g.isTransitioning) return;
    if (state.mode === 'journey') { this.journeyClick(point); return; }
    if (inRect(point, LIVE_UI.journey)) { g.openJourney(); return; }
    if (!g.interlude && inRect(point, LIVE_UI.replay)) { g.replayScene(); return; }
    const hit = interactionAt(g, point);
    if (hit?.id === '@previous' || hit?.id === '@next') {
      if (hit.enabled) g.activate(hit.id);
      return;
    }
    if (g.scriptAction && !g.line && inRect(point, LIVE_UI.scriptAction)) { g.action(); return; }
    if (state.mode === 'dialogue') {
      if (inRect(point, LIVE_UI.dialogue)) g.advance();
      return;
    }
    const activityAction = activityActionAt(g, point);
    if (activityAction) {
      g.activityAction(activityAction);
      return;
    }
    if (g.timing) { activityPointer(g, point); return; }
    if (hit) g.navigate(hit.position, hit.id);
    else g.navigate(point);
  }

  private journeyClick(point: Point): void {
    const g = this.game;
    if (inRect(point, JOURNEY_UI.test)) { g.toggleTestMode(); return; }
    if (inRect(point, JOURNEY_UI.close)) { g.closeJourney(); return; }
    if (inRect(point, JOURNEY_UI.visit)) { g.visitJourneyScene(); return; }
    if (inRect(point, JOURNEY_UI.roster)) {
      const row = journeyRows(g.journey.scrollY).find(row => inRect(point, row.rect));
      if (row) g.selectJourneyScene(row.stop.sceneId, row.stop.flowIndex);
    }
  }

  dispose(): void {
    this.removers.forEach(remove => remove());
    this.removers = [];
    this.game.focusLost();
  }
}
