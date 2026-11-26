import type { Game } from '../core/Game';
import type { Assets, Rect, Interactable, Point } from '../core/types';
import { distance, inRect } from '../core/types';
import { actorScale } from '../actors/Actor';
import { scenes } from '../content/scenes';
import { journeyStops, journeyStop, journeyUnlocked } from '../content/journey';
import { scaleReviewActors } from '../platform/scaleReview';
import { interfaceTokens as theme, uiText, uiWrap, uiLink, uiFade, uiImage, uiEllipsis, uiSize, uiFont, uiLines, uiMarker, type MarkerKind } from './tokens';

export const LIVE_UI = {
  journey: { x: 1484, y: 28, w: 156, h: 62 },
  dialogue: { x: 0, y: 400, w: 1672, h: 541 },
  back: { x: 454, y: 704, w: 340, h: 62 },
  continue: { x: 858, y: 704, w: 360, h: 62 },
  scriptAction: { x: 586, y: 786, w: 500, h: 94 },
} satisfies Record<string, Rect>;

export const JOURNEY_UI = {
  close: { x: 1500, y: 42, w: 104, h: 64 },
  test: { x: 145, y: 817, w: 180, h: 60 },
  roster: { x: 160, y: 196, w: 664, h: 590 },
  visit: { x: 946, y: 813, w: 548, h: 60 },
  detail: { x: 900, y: 254, w: 636, h: 532 },
  previousMemory: { x: 899, y: 191, w: 58, h: 48 },
  nextMemory: { x: 1478, y: 191, w: 58, h: 48 },
} satisfies Record<string, Rect>;

export function journeyRows(scrollY: number) {
  let y = JOURNEY_UI.roster.y - scrollY, previousGroup = '';
  return journeyStops.map(stop => {
    const groupY = stop.place !== previousGroup ? y : undefined;
    if (groupY !== undefined) y += 38;
    previousGroup = stop.place;
    const rect = { x: 166, y, w: 634, h: 78 };
    y += 90;
    return { stop, rect, groupY };
  });
}
const contentHeight = journeyRows(0).at(-1)!.rect.y + 90 - JOURNEY_UI.roster.y;
export const clampJourneyScroll = (scroll: number) => Math.max(0, Math.min(contentHeight - JOURNEY_UI.roster.h, scroll));

let measureContext: CanvasRenderingContext2D | null = null;
export function interactionPrompt(game: Game): (Rect & { label: string }) | null {
  const actor = game.state.player;
  const staged = game.content.activity === 'seated-meal' || game.content.activity === 'canoe' || game.coast.phase !== 'beach';
  if (game.state.mode !== 'world' || staged || !game.state.nearest || game.timing || actor.moving
    || ['seating', 'leaving'].includes(game.state.stage) || scaleReviewActors(game)) return null;
  measureContext ??= document.createElement('canvas').getContext('2d');
  if (!measureContext) return null;
  const label = 'E \u00b7 ' + uiEllipsis(measureContext, game.state.nearest.label, 366, 19);
  measureContext.font = uiFont(19);
  const width = measureContext.measureText(label).width + 20;
  const height = actorScale(actor) * (actor.id === 'enrico' ? 222 : 208);
  const x = Math.max(width / 2 + 18, Math.min(1654 - width / 2, actor.x));
  return { x: x - width / 2, y: Math.max(160, actor.y - height - 51), w: width, h: 42, label };
}

function memoryLayout(c: CanvasRenderingContext2D, game: Game) {
  const scene = scenes[game.journey.selectedSceneId], memory = scene.memories[game.journey.memoryIndex];
  const found = !!memory && game.progress.memories.includes(memory.id);
  const titleRows = found ? uiLines(c, memory.title, 594, 29) : [];
  const subtitleRows = found ? uiLines(c, memory.subtitle, 594, 18) : [];
  const captionRows = found ? uiLines(c, memory.caption, 594, 21) : [];
  const titleY = 570, titleLeading = uiSize(29) * 1.25;
  const subtitleY = titleY + Math.max(1, titleRows.length) * titleLeading + 9;
  const captionY = subtitleY + Math.max(1, subtitleRows.length) * uiSize(18) * 1.3 + 24;
  const bottom = found ? captionY + Math.max(0, captionRows.length - 1) * uiSize(21) * 1.3 + 12 : 543;
  return { scene, memory, found, titleRows, subtitleRows, captionRows, titleY, titleLeading, subtitleY, captionY, bottom };
}
export function clampMemoryScroll(game: Game, scroll: number): number {
  measureContext ??= document.createElement('canvas').getContext('2d');
  const bottom = measureContext ? memoryLayout(measureContext, game).bottom : 786;
  return Math.max(0, Math.min(Math.max(0, bottom - 786), scroll));
}

/** The same visible actions supply markers and pointer input. */
export function visibleInteractions(game: Game): Interactable[] {
  const seen = new Set<string>();
  return game.activeInteractions.filter(action => {
    if (game.content.activity === 'canoe' && action.id === 'dinner') return false;
    const point = interactionMarker(game, action);
    const key = `${action.sequence ?? action.id}:${point.x}:${point.y}`;
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
}
export function interactionMarker(game: Game, action: Interactable): Point {
  if (action.id === 'enrico') {
    const actor = game.state.companion;
    return { x: actor.x, y: actor.y - 222 * actorScale(actor) - 24 };
  }
  const anchor = action.marker ?? { x: action.hit.x + action.hit.w / 2, y: action.hit.y + action.hit.h / 2 };
  return { x: anchor.x, y: anchor.y - (game.content.activity === 'canoe' || game.content.activity === 'seated-meal' ? 28 : 0) };
}

export function interactionMarkerKind(game: Game, action: Interactable): MarkerKind {
  if (action.markerKind === 'activity') return 'activity';
  if (action.action === 'leave' || action.action === 'turn') return '>';
  if (action.action === 'ashore') return '<';
  if (action.action !== 'travel') return 'circle';
  // Follow authored connections, including long revisits, never asset order.
  let previous = journeyStop(game.location.id)?.previous;
  for (let count = 0; previous && count < journeyStops.length; count++) {
    if (previous === action.target) return '<';
    previous = journeyStop(previous)?.previous;
  }
  return '>';
}
export function interactionAt(game: Game, point: Point): Interactable | undefined {
  let closest: Interactable | undefined, closestDistance = Infinity;
  for (const action of visibleInteractions(game)) {
    const markerDistance = distance(point, interactionMarker(game, action));
    if ((inRect(point, action.hit) || markerDistance <= 20) && markerDistance < closestDistance) {
      closest = action; closestDistance = markerDistance;
    }
  }
  return closest;
}

/** One quiet canvas interface for both hosts. The Game owns all selection state. */
export class Interface {
  constructor(private c: CanvasRenderingContext2D, private assets: Assets, private g: Game) {}

  hud(): void {
    const c = this.c, g = this.g;
    if (g.state.mode === 'journey' || g.state.mode === 'ending') return;
    uiFade(c, { x: 0, y: 0, w: 1672, h: 174 }, .52, 0);
    uiText(c, g.location.title, 836, 73, 52, theme.ink, 'center', true, true);
    uiText(c, g.location.subtitle, 836, 73 + Math.max(37, uiSize(21) * 1.6), 21, theme.ink, 'center', false, true);
    uiLink(c, LIVE_UI.journey, 'Journey', true, false, 21);
    if (g.scriptAction && !g.line) uiLink(c, LIVE_UI.scriptAction, `E  ${g.scriptAction.label}`, true, false, 23);
  }

  markers(): void {
    const g = this.g, c = this.c;
    if (g.state.mode !== 'world' || g.timing || scaleReviewActors(g) || ['seating', 'leaving'].includes(g.state.stage)) return;
    for (const action of visibleInteractions(g)) {
      uiMarker(c, interactionMarker(g, action), interactionMarkerKind(g, action), g.state.nearest?.id === action.id);
    }
  }

  prompt(): void {
    const rect = interactionPrompt(this.g);
    if (rect) uiText(this.c, rect.label, rect.x + rect.w / 2, rect.y + 28, 19, theme.ink, 'center', false, true);
  }

  dialogue(): void {
    const c = this.c, g = this.g, line = g.line;
    if (!line) return;
    const textX = 280, width = 1192;
    const rows = uiLines(c, line.text, width, 29);
    const leading = uiSize(29) * 1.3;
    const textY = 893 - (rows.length - 1) * leading;
    const speakerY = textY - uiSize(29) - 22;
    uiFade(c, { x: 0, y: Math.max(300, speakerY - 115), w: 1672, h: 1056 - speakerY }, 0, .95);
    const portrait = this.assets[line.speaker.toLowerCase() + 'Portrait'];
    if (portrait) {
      c.save(); c.beginPath(); c.arc(196, textY + 8, 43, 0, Math.PI * 2); c.clip();
      uiImage(c, portrait, { x: 153, y: textY - 40, w: 86, h: 101 }); c.restore();
    }
    uiText(c, line.speaker, textX, speakerY, 20, theme.accent);
    if (line.delivery) {
      c.save(); c.font = uiFont(20);
      const nameWidth = c.measureText(line.speaker).width; c.restore();
      uiText(c, line.delivery, textX + nameWidth + 24, speakerY, 18, theme.muted);
    }
    const reveal = Math.floor(g.state.revealed);
    uiWrap(c, Array.from(line.text).slice(0, reveal).join(''), textX, textY, width, 29, leading, theme.ink, rows.length);
  }

  ending(): void {
    const c = this.c;
    c.fillStyle = 'rgba(17,17,19,.78)'; c.fillRect(0, 0, 1672, 941);
    uiText(c, this.g.content.phase, 836, 293, 30, theme.accent, 'center', true);
    uiWrap(c, this.g.content.script.title, 316, 405, 1040, 36, 50, theme.ink, 4);
    uiLink(c, LIVE_UI.back, 'Stay');
    uiLink(c, LIVE_UI.continue, 'Continue', true, true);
  }

  journey(): void {
    const c = this.c, g = this.g;
    if (g.journey.revealSelection) {
      const row = journeyRows(0).find(row => row.stop.sceneId === g.journey.selectedSceneId)!;
      const top = row.groupY ?? row.rect.y, bottom = row.rect.y + row.rect.h;
      if (top < JOURNEY_UI.roster.y + g.journey.scrollY) g.journey.scrollY = clampJourneyScroll(top - JOURNEY_UI.roster.y);
      if (bottom > JOURNEY_UI.roster.y + g.journey.scrollY + JOURNEY_UI.roster.h) g.journey.scrollY = clampJourneyScroll(bottom - JOURNEY_UI.roster.y - JOURNEY_UI.roster.h);
      g.journey.revealSelection = false;
    }
    c.save(); c.fillStyle = 'rgba(20,19,21,.94)'; c.fillRect(0, 0, 1672, 941);
    uiText(c, 'Journey', 836, 104, 55, theme.ink, 'center', true);
    uiLink(c, JOURNEY_UI.close, '\u00d7', true, false, 34);
    uiLink(c, JOURNEY_UI.test, 'Test ' + (g.reviewMode ? 'on' : 'off'), true, g.reviewMode, 19);
    this.roster(); this.memory(); c.restore();
  }

  private roster(): void {
    const c = this.c, g = this.g, viewport = JOURNEY_UI.roster;
    c.save(); c.beginPath(); c.rect(viewport.x, viewport.y, viewport.w, viewport.h); c.clip();
    for (const { stop, rect, groupY } of journeyRows(g.journey.scrollY)) {
      if (groupY !== undefined) uiText(c, stop.place.replace(' \u00b7 optional', ''), 170, groupY + 25, 19, theme.accent);
      if (rect.y + rect.h < viewport.y || rect.y > viewport.y + viewport.h) continue;
      const scene = scenes[stop.sceneId], selected = stop.sceneId === g.journey.selectedSceneId;
      const current = stop.sceneId === g.location.id;
      const visited = g.progress.visited.includes(stop.sceneId);
      const unlocked = journeyUnlocked(stop.sceneId, g.progress, g.reviewMode);
      const count = scene.memories.filter(memory => g.progress.memories.includes(memory.id)).length;
      c.save(); c.globalAlpha = unlocked ? selected ? 1 : .7 : .4;
      uiImage(c, this.assets[scene.location.background], { x: rect.x + 4, y: rect.y + 5, w: 99, h: 60 });
      uiText(c, uiEllipsis(c, scene.location.subtitle, 430, 23), rect.x + 126, rect.y + 31, 23, selected ? theme.ink : theme.muted);
      uiText(c, `${current ? 'Here' : visited ? 'Visited' : unlocked ? '' : 'Later'}${stop.optional ? '  Optional' : ''}`, rect.x + 126, rect.y + 58, 17, current ? theme.accent : theme.muted);
      uiText(c, `${count}/${scene.memories.length}`, rect.x + rect.w - 8, rect.y + 33, 20, theme.muted, 'right');
      if (selected) { c.fillStyle = theme.accent; c.fillRect(rect.x + 114, rect.y + 17, 2, 39); }
      c.restore();
    }
    c.restore();
    const trackHeight = viewport.h, thumbHeight = trackHeight * viewport.h / contentHeight;
    const thumbY = viewport.y + (trackHeight - thumbHeight) * g.journey.scrollY / (contentHeight - viewport.h);
    c.fillStyle = 'rgba(241,216,191,.22)'; c.fillRect(823, thumbY, 2, thumbHeight);
  }

  private memory(): void {
    const c = this.c, g = this.g;
    const layout = memoryLayout(c, g), { scene, memory, found } = layout;
    const canVisit = scene.location.id === g.location.id || journeyUnlocked(scene.location.id, g.progress, g.reviewMode);
    // A smaller display grows type, not truncation. The detail pane scrolls only
    // when its complete caption needs more room; the visit action stays fixed.
    const heading = uiLines(c, scene.location.subtitle, 480, 29);
    heading.forEach((row, index) => uiText(c, row, 1219, 224 - (heading.length - 1) * 24 + index * 49, 29, theme.ink, 'center'));
    if (scene.memories.length > 1) {
      uiLink(c, JOURNEY_UI.previousMemory, '<', true, false, 32);
      uiLink(c, JOURNEY_UI.nextMemory, '>', true, false, 32);
    }
    g.journey.memoryScrollY = clampMemoryScroll(g, g.journey.memoryScrollY);
    const view = JOURNEY_UI.detail;
    c.save(); c.beginPath(); c.rect(view.x, view.y, view.w, view.h); c.clip();
    c.translate(0, -g.journey.memoryScrollY);
    c.save(); c.globalAlpha = found ? 1 : .28;
    uiImage(c, this.assets[found ? memory.asset : scene.location.background], { x: 920, y: 263, w: 594, h: 250 }); c.restore();
    if (!found) uiText(c, 'Still to discover', 1219, 400, 27, theme.ink, 'center', true);
    if (found) {
      layout.titleRows.forEach((row, index) => uiText(c, row, 920, layout.titleY + index * layout.titleLeading, 29));
      layout.subtitleRows.forEach((row, index) => uiText(c, row, 920, layout.subtitleY + index * uiSize(18) * 1.3, 18, theme.muted));
      layout.captionRows.forEach((row, index) => uiText(c, row, 920, layout.captionY + index * uiSize(21) * 1.3, 21, theme.muted));
      if (memory.placeholder) uiText(c, 'Illustration', 1514, 540, 16, theme.muted, 'right');
    }
    c.restore();
    const overflow = Math.max(0, layout.bottom - (view.y + view.h));
    if (overflow) {
      const height = view.h * view.h / (view.h + overflow);
      const y = view.y + (view.h - height) * g.journey.memoryScrollY / overflow;
      c.fillStyle = 'rgba(241,216,191,.22)'; c.fillRect(1534, y, 2, height);
    }
    const label = scene.location.id === g.location.id ? 'Resume' : canVisit ? 'Go here' : 'Not yet';
    uiLink(c, JOURNEY_UI.visit, label, canVisit, canVisit, 26);
  }
}
