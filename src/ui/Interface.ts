import type { Game } from '../core/Game';
import type { Assets, Rect, Interactable, Point } from '../core/types';
import { distance } from '../core/types';
import { actorScale } from '../actors/Actor';
import { scenes } from '../content/scenes';
import { journeyStops } from '../content/journey';
import { scaleReviewActors } from '../platform/scaleReview';
import { interfaceTokens as theme, uiText, uiWrap, uiLink, uiFade, uiImage, uiEllipsis, uiSize, uiFont, uiLines, uiMarker, type MarkerKind } from './tokens';

export const LIVE_UI = {
  journey: { x: 1484, y: 28, w: 156, h: 62 },
  dialogue: { x: 0, y: 400, w: 1672, h: 541 },
  scriptAction: { x: 586, y: 786, w: 500, h: 94 },
} satisfies Record<string, Rect>;

export const JOURNEY_UI = {
  close: { x: 1500, y: 42, w: 104, h: 64 },
  test: { x: 145, y: 817, w: 180, h: 60 },
  roster: { x: 414, y: 188, w: 844, h: 602 },
  visit: { x: 586, y: 813, w: 500, h: 60 },
} satisfies Record<string, Rect>;

export function journeyRows(scrollY: number) {
  let y = JOURNEY_UI.roster.y - scrollY, previousGroup = '';
  return journeyStops.map(stop => {
    const groupY = stop.place !== previousGroup ? y : undefined;
    if (groupY !== undefined) y += 38;
    previousGroup = stop.place;
    const rect = { x: 440, y, w: 792, h: 68 };
    y += 82;
    return { stop, rect, groupY };
  });
}
const contentHeight = journeyRows(0).at(-1)!.rect.y + 82 - JOURNEY_UI.roster.y;
export const clampJourneyScroll = (scroll: number) => Math.max(0, Math.min(contentHeight - JOURNEY_UI.roster.h, scroll));

export const TRAVEL_MARKERS = { left: 64, right: 1608, y: 500, hitRadius: 44 } as const;
export const POINT_MARKERS = { hitRadius: 27 } as const;
export type VisibleInteraction = Interactable & { enabled: boolean };

function authoredMarker(game: Game, action: Interactable): Point {
  if (action.id === 'enrico') {
    const actor = game.state.companion;
    return { x: actor.x, y: actor.y - 222 * actorScale(actor) - 24 };
  }
  const anchor = action.marker ?? { x: action.hit.x + action.hit.w / 2, y: action.hit.y + action.hit.h / 2 };
  return { x: anchor.x, y: anchor.y };
}

/** One previous/next mark per setting, including disabled route boundaries. */
export function routeInteractions(game: Game): VisibleInteraction[] {
  const stop = game.routeStop;
  return (['previous', 'next'] as const).map(direction => {
    const target = stop?.[direction];
    const marker = { x: direction === 'previous' ? TRAVEL_MARKERS.left : TRAVEL_MARKERS.right, y: TRAVEL_MARKERS.y };
    const radius = TRAVEL_MARKERS.hitRadius;
    return { id: '@' + direction, label: direction === 'previous' ? 'Previous place' : 'Next place',
      action: 'travel', target, position: { ...marker }, marker, radius: 0, enabled: !!target,
      hit: { x: marker.x - radius, y: marker.y - radius, w: radius * 2, h: radius * 2 } };
  });
}

/** Drawing and pointer dispatch consume these same marks. Authored source
 * anchors stay on their objects; one source section gets one ordinary point. */
export function visibleInteractions(game: Game): VisibleInteraction[] {
  if (game.interlude || game.state.mode !== 'world' || scaleReviewActors(game)) return [];
  const route = routeInteractions(game);
  if (game.timing || ['seating', 'leaving'].includes(game.state.stage)) return route;
  const seen = new Set<string>();
  const actions = game.activeInteractions.filter(action => {
    if (action.action === 'travel') return false;
    const key = action.sequence ?? action.id;
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
  return [...route, ...actions.map(action => {
    const marker = authoredMarker(game, action), radius = POINT_MARKERS.hitRadius;
    return { ...action, enabled: true, marker,
      hit: { x: marker.x - radius, y: marker.y - radius, w: radius * 2, h: radius * 2 } };
  })];
}
export function interactionMarker(game: Game, action: Interactable): Point {
  return visibleInteractions(game).find(candidate => candidate.id === action.id)?.marker ?? authoredMarker(game, action);
}

export function interactionMarkerKind(game: Game, action: Interactable): MarkerKind {
  if (action.id === '@previous') return '<';
  if (action.id === '@next') return '>';
  if (action.markerKind === 'activity') return 'activity';
  return 'circle';
}
export function interactionAt(game: Game, point: Point): VisibleInteraction | undefined {
  let closest: VisibleInteraction | undefined, closestDistance = Infinity;
  for (const action of visibleInteractions(game)) {
    const markerDistance = distance(point, action.marker!);
    const kind = interactionMarkerKind(game, action);
    const radius = kind === '<' || kind === '>' ? TRAVEL_MARKERS.hitRadius : POINT_MARKERS.hitRadius;
    if (markerDistance <= radius && markerDistance < closestDistance) {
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
    if (g.state.mode === 'journey') return;
    if (g.interlude) {
      uiLink(c, LIVE_UI.journey, 'Journey', true, false, 21);
      return;
    }
    uiFade(c, { x: 0, y: 0, w: 1672, h: 174 }, .52, 0);
    uiText(c, g.location.title, 836, 73, 52, theme.ink, 'center', true, true);
    uiText(c, g.location.subtitle, 836, 73 + Math.max(37, uiSize(21) * 1.6), 21, theme.ink, 'center', false, true);
    uiLink(c, LIVE_UI.journey, 'Journey', true, false, 21);
    if (g.scriptAction && !g.line) uiLink(c, LIVE_UI.scriptAction, `E  ${g.scriptAction.label}`, true, false, 23);
  }

  markers(): void {
    const g = this.g, c = this.c;
    for (const action of visibleInteractions(g)) {
      uiMarker(c, action.marker!, interactionMarkerKind(g, action), g.state.nearest?.id === action.id, action.enabled);
    }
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

  journey(): void {
    const c = this.c, g = this.g;
    if (g.journey.revealSelection) {
      const row = journeyRows(0).find(row => row.stop.flowIndex === g.journey.selectedFlowIndex)
        ?? journeyRows(0).find(row => row.stop.sceneId === g.journey.selectedSceneId)!;
      const top = row.groupY ?? row.rect.y, bottom = row.rect.y + row.rect.h;
      if (top < JOURNEY_UI.roster.y + g.journey.scrollY) g.journey.scrollY = clampJourneyScroll(top - JOURNEY_UI.roster.y);
      if (bottom > JOURNEY_UI.roster.y + g.journey.scrollY + JOURNEY_UI.roster.h) g.journey.scrollY = clampJourneyScroll(bottom - JOURNEY_UI.roster.y - JOURNEY_UI.roster.h);
      g.journey.revealSelection = false;
    }
    c.save(); c.fillStyle = 'rgba(20,19,21,.94)'; c.fillRect(0, 0, 1672, 941);
    uiText(c, 'Journey', 836, 104, 55, theme.ink, 'center', true);
    uiLink(c, JOURNEY_UI.close, 'Close', true, false, 21);
    uiLink(c, JOURNEY_UI.test, 'Test ' + (g.reviewMode ? 'on' : 'off'), true, g.reviewMode, 19);
    this.roster();
    uiLink(c, JOURNEY_UI.visit, g.journey.selectedSceneId === g.location.id && g.journey.selectedFlowIndex === (g.routeStop?.flowIndex ?? g.flowIndex) ? 'Resume' : 'Go', true, false, 26);
    c.restore();
  }

  private roster(): void {
    const c = this.c, g = this.g, viewport = JOURNEY_UI.roster;
    c.save(); c.beginPath(); c.rect(viewport.x, viewport.y, viewport.w, viewport.h); c.clip();
    for (const { stop, rect, groupY } of journeyRows(g.journey.scrollY)) {
      if (groupY !== undefined) uiText(c, stop.place, 434, groupY + 25, 19, theme.accent);
      if (rect.y + rect.h < viewport.y || rect.y > viewport.y + viewport.h) continue;
      const scene = scenes[stop.sceneId], selected = stop.flowIndex === g.journey.selectedFlowIndex;
      c.save(); c.globalAlpha = selected ? 1 : .7;
      const label = stop.visit ? scene.location.subtitle + ' · June 2026' : scene.location.subtitle;
      uiText(c, uiEllipsis(c, label, 740, 25), rect.x + 28, rect.y + 43, 25, selected ? theme.ink : theme.muted);
      if (selected) { c.fillStyle = theme.accent; c.fillRect(rect.x + 10, rect.y + 17, 2, 34); }
      c.restore();
    }
    c.restore();
    const trackHeight = viewport.h, thumbHeight = trackHeight * viewport.h / contentHeight;
    const thumbY = viewport.y + (trackHeight - thumbHeight) * g.journey.scrollY / (contentHeight - viewport.h);
    c.fillStyle = 'rgba(241,216,191,.22)'; c.fillRect(viewport.x + viewport.w - 2, thumbY, 2, thumbHeight);
  }
}
