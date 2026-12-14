import { assets } from '../content/scenes';
import type { Assets, StorageLike } from '../core/types';
import { storyFlow } from '../content/masterScript';
import { MusicPlayer, MUSIC_MUTE_KEY } from '../audio/MusicPlayer';
import { Game } from '../core/Game';
import { GAME_NAME, SAVE_KEY } from '../core/identity';
import { SceneRenderer } from '../render/SceneRenderer';
import { InputController } from '../input/InputController';
import { setUiViewport } from '../ui/tokens';
import { spriteFrame } from '../actors/Actor';
import { supportingAnimationActive, supportingFrame } from '../actors/SupportingCharacters';
import { installScaleReview, scaleReviewActors } from './scaleReview';
import { visibleInteractions, interactionMarkerKind } from '../ui/Interface';
import { ViewportFill } from './ViewportFill';
import { TitleScreen } from '../ui/TitleScreen';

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
function visualState(game: Game, musicMuted: boolean): string {
  const s = game.state, menu = game.journey, timing = game.timing;
  const actors = scaleReviewActors(game) ?? game.actors;
  const contacts = game.activityContact;
  const support = game.supporting, presentation = game.scriptPresentation;
  const activeScriptMotion = presentation.meal.phase !== 'idle'
      && presentation.meal.elapsedMs < presentation.meal.durationMs
    || supportingAnimationActive(support);
  const animatedWorld = s.mode !== 'journey' && (game.content.activity === 'canoe'
    || game.coast.phase !== 'beach' || game.activity.care > 0 || presentation.effects.motes !== undefined);
  return [game.reviewMode, musicMuted, innerWidth, innerHeight, game.location.id, s.mode, s.stage, game.fade,
    game.flowIndex, game.couchAfterGame, game.interlude?.beatIndex, game.interlude?.elapsedMs,
    ...actors.flatMap(actor => [actor.id, actor.x, actor.y, actor.direction, actor.pose, spriteFrame(actor).col]),
    s.companion.x, s.companion.y, s.companion.direction, s.companion.pose, spriteFrame(s.companion).col,
    s.target?.x, s.target?.y, s.nearest?.id, s.debug, s.scaleGuide,
    s.sequence, s.lineIndex, Math.floor(s.revealed), s.observations.size, game.scriptRevision,
    support.revision,
    ...support.actors.flatMap(actor => [actor.id, actor.pose, actor.expression,
      actor.facing, supportingFrame(actor)?.column]),
    ...Object.entries(presentation.effects).flat(),
    presentation.readingPhase, presentation.readingElapsedMs,
    presentation.timelapse?.frame, presentation.timelapse?.elapsedMs, presentation.sushiSteal?.elapsedMs,
    presentation.meal.phase, presentation.meal.speaker,
    activeScriptMotion && s.mode !== 'journey' ? support.elapsedMs : 0,
    presentation.meal.elapsedMs,
    game.progress.visited.length,
    menu.selectedSceneId, menu.scrollY, menu.revealSelection,
    timing?.settings.kind, timing?.phase, timing?.elapsedMs, timing?.progress, timing?.flow,
    timing?.lastJudgment, timing?.lastKey, timing?.assisted, timing?.paused,
    timing?.score, timing?.climbSelection, game.activityBest,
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
  const persistence = storage();
  const game = new Game(persistence, new URLSearchParams(location.search).has('review'), 'title');
  const music = new MusicPlayer(persistence);
  const scoreScene = () => music.setScene(game.location.worldId, game.state.mode,
    storyFlow[game.flowIndex]?.type === 'interlude', game.sceneTransition);
  scoreScene();
  music.setForeground(!document.hidden && (document.hasFocus?.() ?? true));
  const renderer = new SceneRenderer(context, images, game, music);
  const fill = inputCanvas.parentElement ? new ViewportFill(inputCanvas) : undefined;
  const input = new InputController(game, inputCanvas, music);
  const title = new TitleScreen(game, inputCanvas, images[game.location.background], () => music.unlock());
  const removeReview = installScaleReview(game);
  const rendering = { painted: 0, skipped: 0 };
  const diagnostics = { snapshot: () => ({ ...game.snapshot(),
    interactions: visibleInteractions(game).map(action => ({ id: action.id, sequence: action.sequence,
      action: action.action, label: action.label, target: action.target, enabled: action.enabled, position: { ...action.position },
      marker: { ...action.marker! }, hit: { ...action.hit }, kind: interactionMarkerKind(game, action) })),
    rendering: { ...rendering, dissolve: renderer.dissolveOpacity }, music: music.snapshot() }), version };
  let previous = '', disposed = false, suspended = false;
  game.onAnnounce = announce;
  game.onScreenshot = () => screenshot(surface);
  window.__NE__ = diagnostics;
  const loading = document.getElementById('loading');
  if (loading) loading.hidden = true;
  title.update();

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    game.focusLost(performance.now());
    game.persist(true); title.dispose(); input.dispose(); music.dispose(); removeReview(); fill?.dispose();
    window.removeEventListener('pagehide', pageHide);
    window.removeEventListener('pageshow', pageShow);
    window.removeEventListener('storage', storageChanged);
    if (window.__NE__ === diagnostics) delete window.__NE__;
  };
  const pageHide = (event: PageTransitionEvent) => {
    if (!event.persisted) { dispose(); return; }
    suspended = true;
    music.setForeground(false);
    game.focusLost(performance.now());
    game.persist(true);
  };
  const pageShow = (event: PageTransitionEvent) => {
    if (!event.persisted || disposed || !suspended) return;
    suspended = false;
    if (!document.hidden) game.focusGained(performance.now());
    music.setForeground(!document.hidden && (document.hasFocus?.() ?? true));
    previous = ''; // Repaint the restored canvas even if the world was idle.
  };
  const storageChanged = (event: StorageEvent) => {
    if (disposed) return;
    if (event.key === MUSIC_MUTE_KEY) { music.applyStoredPreference(event.newValue); return; }
    if (event.key !== SAVE_KEY) return;
    if (game.atOpening) { game.refreshTitleSave(); title.update(); return; }
    if (event.newValue === null) return;
    // Repair an overlapping write using live local progress, never the older
    // event payload. Background reconciliation cannot claim another tab's place.
    game.persist(true);
    game.markScriptChanged();
  };
  window.addEventListener('pagehide', pageHide);
  window.addEventListener('pageshow', pageShow);
  window.addEventListener('storage', storageChanged);
  return {
    game, dispose,
    update(deltaMs: number, timestampMs: number): boolean {
      if (disposed || suspended) return false;
      setUiViewport(Math.min(innerWidth, innerHeight * VIEW.width / VIEW.height));
      game.tick(deltaMs, timestampMs);
      title.update();
      scoreScene();
      const current = visualState(game, music.muted) + '|' + renderer.dissolveOpacity;
      if (current === previous) { rendering.skipped++; return false; }
      renderer.render(scrims => fill?.update(surface, game, scrims, renderer.dissolveOpacity));
      previous = current; rendering.painted++; return true;
    },
  };
}

declare global {
  interface Window {
    NE_ASSETS?: Record<string, string>;
    __NE__?: { snapshot: () => unknown; version: string };
  }
}
