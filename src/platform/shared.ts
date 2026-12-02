import { assets } from '../content/scenes';
import type { Assets, StorageLike } from '../core/types';
import { Game } from '../core/Game';
import { GAME_NAME } from '../core/identity';
import { SceneRenderer } from '../render/SceneRenderer';
import { InputController } from '../input/InputController';
import { setUiViewport } from '../ui/tokens';
import { spriteFrame } from '../actors/Actor';
import { supportingAnimationActive, supportingFrame } from '../actors/SupportingCharacters';
import { installScaleReview, scaleReviewActors } from './scaleReview';
import { visibleInteractions, interactionMarkerKind } from '../ui/Interface';

export const VIEW = { width: 1672, height: 941 } as const;

export async function loadAssets(urls: Record<string, string> = assets): Promise<Assets> {
  const images = await Promise.all(Object.entries(urls).map(([id, url]) => new Promise<[string, HTMLImageElement]>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve([id, image]);
    image.onerror = () => reject(new Error(`Failed to load ${id}. Extract the complete package before opening it.`));
    image.src = url;
  })));
  return Object.fromEntries(images);
}

function storage(): StorageLike | undefined {
  try { return window.localStorage; } catch { return undefined; }
}
function announce(text: string): void {
  const node = document.getElementById('announcement');
  if (node) node.textContent = text;
}
function screenshot(canvas: HTMLCanvasElement): void {
  const link = document.createElement('a');
  link.download = `${GAME_NAME}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
export function showError(error: unknown): void {
  console.error(error);
  const node = document.getElementById('loading');
  if (node) { node.hidden = false; node.textContent = `Unable to start: ${String(error)}`; }
}

/** Only values that can change the image. Idle world/menu clocks do not paint.
 * Both hosts use this same test; live strokes, dialogue and travel stay smooth. */
function visualState(game: Game): string {
  const s = game.state, menu = game.journey, timing = game.timing;
  const actors = scaleReviewActors(game) ?? game.actors;
  const contacts = game.activityContact;
  const support = game.supporting, presentation = game.scriptPresentation;
  const activeScriptMotion = presentation.meal.phase !== 'idle'
      && presentation.meal.elapsedMs < presentation.meal.durationMs
    || supportingAnimationActive(support);
  const animatedWorld = s.mode !== 'journey' && (game.content.activity === 'canoe'
    || game.coast.phase !== 'beach' || game.activity.care > 0);
  return [game.reviewMode, innerWidth, innerHeight, game.location.id, s.mode, s.stage, game.fade,
    game.flowIndex, game.couchAfterGame, game.interlude?.beatIndex, game.interlude?.elapsedMs,
    ...actors.flatMap(actor => [actor.id, actor.x, actor.y, actor.direction, actor.pose, spriteFrame(actor).col]),
    s.companion.x, s.companion.y, s.companion.direction, s.companion.pose, spriteFrame(s.companion).col,
    s.target?.x, s.target?.y, s.nearest?.id, s.debug, s.scaleGuide,
    s.sequence, s.lineIndex, Math.floor(s.revealed), s.observations.size, game.scriptRevision,
    support.revision, support.tableSeated, support.bags, support.bagsProgress,
    ...support.actors.flatMap(actor => [actor.id, actor.pose, actor.expression,
      actor.facing, supportingFrame(actor)?.column]),
    presentation.reading, presentation.icecream, presentation.bagsProgress,
    presentation.readingPhase, presentation.readingElapsedMs,
    presentation.timelapse?.frame, presentation.timelapse?.elapsedMs, presentation.sushiSteal?.elapsedMs,
    presentation.meal.phase, presentation.meal.speaker,
    activeScriptMotion && s.mode !== 'journey' ? support.elapsedMs : 0,
    presentation.meal.elapsedMs,
    game.progress.visited.length,
    menu.selectedSceneId, menu.scrollY, menu.revealSelection,
    timing?.settings.kind, timing?.phase, timing?.elapsedMs, timing?.progress, timing?.flow,
    timing?.lastJudgment, timing?.lastKey, timing?.assisted, timing?.paused,
    timing?.score, game.activityBest,
    contacts?.x, contacts?.y, contacts?.progress,
    game.coast.phase, game.coast.surf.x, game.coast.surf.y, game.coast.surf.direction,
    game.coast.wind.x, game.coast.wind.y, game.coast.wind.direction,
    game.activity.care > 0, game.activity.bees > 0,
    animatedWorld ? s.elapsed : 0,
  ].join('|');
}

/** One session setup, diagnostics, save lifecycle and paint policy for both hosts. */
export function createSession(surface: HTMLCanvasElement, images: Assets,
  inputCanvas = surface, version = '0.9.0') {
  const context = surface.getContext('2d', { alpha: false });
  if (!context) throw new Error('Canvas 2D is unavailable.');
  const game = new Game(storage(), new URLSearchParams(location.search).has('review'));
  const renderer = new SceneRenderer(context, images, game);
  const input = new InputController(game, inputCanvas);
  const removeReview = installScaleReview(game);
  const rendering = { painted: 0, skipped: 0 };
  const diagnostics = { snapshot: () => ({ ...game.snapshot(),
    interactions: visibleInteractions(game).map(action => ({ id: action.id, sequence: action.sequence,
      action: action.action, target: action.target, enabled: action.enabled, position: { ...action.position },
      marker: { ...action.marker! }, hit: { ...action.hit }, kind: interactionMarkerKind(game, action) })),
    rendering: { ...rendering } }), version };
  let previous = '', disposed = false;
  game.onAnnounce = announce;
  game.onScreenshot = () => screenshot(surface);
  window.__NE__ = diagnostics;
  const loading = document.getElementById('loading');
  if (loading) loading.hidden = true;
  inputCanvas.focus();
  announce(`${game.location.title}. ${game.content.introduction}`);

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    game.persist(); input.dispose(); removeReview();
    window.removeEventListener('pagehide', dispose);
    if (window.__NE__ === diagnostics) delete window.__NE__;
  };
  window.addEventListener('pagehide', dispose, { once: true });
  return {
    game, dispose,
    update(deltaMs: number, timestampMs: number): boolean {
      if (disposed) return false;
      setUiViewport(Math.min(innerWidth, innerHeight * VIEW.width / VIEW.height));
      game.tick(deltaMs, timestampMs);
      const current = visualState(game);
      if (current === previous) { rendering.skipped++; return false; }
      renderer.render(); previous = current; rendering.painted++; return true;
    },
  };
}

declare global {
  interface Window {
    NE_ASSETS?: Record<string, string>;
    __NE__?: { snapshot: () => unknown; version: string };
  }
}
