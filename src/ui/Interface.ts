import type { Game } from '../core/Game';
import type { Assets, Rect, Interactable, Point } from '../core/types';
import { distance, inRect } from '../core/types';
import { scenes } from '../content/scenes';
import { journeyStops } from '../content/journey';
import { scaleReviewActors } from '../platform/scaleReview';
import { chromeEdge, chromeGap, uiButton, uiIconButton, uiSurface } from './chrome';
import { interfaceTokens as theme, uiText, uiFade, uiImage, uiEllipsis, uiSize, uiFont, uiLineLayout, type MarkerKind, type UiScrim } from './tokens';

const controlSize = 62;
const rightControl = 1672 - chromeEdge - controlSize;
const actionY = 838;
const titleScrim: UiScrim = { y: 0, height: 154, top: .45, bottom: 0 };
const dialogueWidth = 1192;

function dialogueLayout(c: CanvasRenderingContext2D, text: string) {
  const rows = uiLineLayout(c, text, dialogueWidth, 29);
  const leading = uiSize(29) * 1.3;
  const textY = 893 - Math.max(0, rows.length - 1) * leading;
  const speakerY = textY - uiSize(29) - 22;
  const scrim: UiScrim = { y: Math.max(300, speakerY - 115), height: 1056 - speakerY, top: 0, bottom: .95 };
  return { rows, leading, textY, speakerY, scrim };
}

export const LIVE_UI = {
  journey: { x: rightControl, y: chromeEdge, w: controlSize, h: controlSize },
  replay: { x: rightControl - controlSize - chromeGap, y: chromeEdge, w: controlSize, h: controlSize },
  music: { x: rightControl - 2 * (controlSize + chromeGap), y: chromeEdge, w: controlSize, h: controlSize },
  dialogue: { x: 0, y: 400, w: 1672, h: 541 },
} satisfies Record<string, Rect>;

const journeySheet = { x: 382, y: 37, w: 908, h: 867 };
export const JOURNEY_UI = {
  close: { x: 1134, y: 69, w: 124, h: controlSize },
  test: { x: 414, y: 810, w: 156, h: controlSize },
  roster: { x: 414, y: 188, w: 844, h: 602 },
  visit: { x: 1018, y: 810, w: 240, h: controlSize },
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
export const ACTION_ROW = { centerX: 836, y: actionY, buttonWidth: 336, height: controlSize, gap: chromeGap, maxWidth: 1400 } as const;
export type VisibleInteraction = Interactable & { enabled: boolean };

/** One previous/next mark per setting, including disabled route boundaries. */
export function routeInteractions(game: Game): VisibleInteraction[] {
  const stop = game.routeStop;
  return (['previous', 'next'] as const).map(direction => {
    const target = stop?.[direction];
    const marker = { x: direction === 'previous' ? TRAVEL_MARKERS.left : TRAVEL_MARKERS.right, y: TRAVEL_MARKERS.y };
    const radius = TRAVEL_MARKERS.hitRadius;
    return { id: '@' + direction, label: direction === 'previous' ? 'Previous place' : 'Next place',
      action: 'travel', target, position: { ...marker }, marker, radius: 0, enabled: !!target && (direction !== 'next' || game.forwardReady),
      hit: { x: marker.x - radius, y: marker.y - radius, w: radius * 2, h: radius * 2 } };
  });
}

/** The choice group stays centered at the bottom. Its screen hit areas and
 * the authored world approaches are independent. */
export function visibleInteractions(game: Game): VisibleInteraction[] {
  if (game.interlude || game.scriptPresentation.photo || game.atOpening || game.state.mode === 'journey' || scaleReviewActors(game)) return [];
  const route = routeInteractions(game);
  if (game.state.mode !== 'world' || game.platformer || game.climbElapsedMs !== null || ['seating', 'leaving'].includes(game.state.stage)) return route;
  const actions = [];
  for (const action of game.activeInteractions) {
    if (action.markerKind === 'chat' && action.marker) {
      const { x, y } = action.marker;
      route.push({ ...action, enabled: true,
        hit: { x: x - controlSize / 2, y: y - controlSize / 2, w: controlSize, h: controlSize } });
    } else actions.push(action);
  }
  if (!actions.length) return route;
  const { centerX, y, buttonWidth, height, gap, maxWidth } = ACTION_ROW;
  const spacing = (actions.length - 1) * gap;
  const width = Math.min(buttonWidth, (maxWidth - spacing) / actions.length);
  const left = centerX - (actions.length * width + spacing) / 2;
  return [...route, ...actions.map((action, index) => {
    const x = left + index * (width + gap);
    return { ...action, enabled: true, marker: { x: x + width / 2, y: y + height / 2 },
      hit: { x, y, w: width, h: height } };
  })];
}

export function interactionMarkerKind(_game: Game, action: Interactable): MarkerKind {
  if (action.id === '@previous') return '<';
  if (action.id === '@next') return '>';
  return action.markerKind ?? 'choice';
}
export function interactionAt(game: Game, point: Point): VisibleInteraction | undefined {
  let closest: VisibleInteraction | undefined, closestDistance = Infinity;
  for (const action of visibleInteractions(game)) {
    const markerDistance = distance(point, action.marker!);
    const kind = interactionMarkerKind(game, action);
    const hit = kind === '<' || kind === '>' ? markerDistance <= TRAVEL_MARKERS.hitRadius : inRect(point, action.hit);
    if (hit && markerDistance < closestDistance) {
      closest = action; closestDistance = markerDistance;
    }
  }
  return closest;
}

export interface MusicControls {
  readonly muted: boolean;
  toggle(): void;
  unlock(): void;
  setForeground?(active: boolean): void;
}

/** One quiet canvas interface for both hosts. The Game owns all selection state. */
export class Interface {
  constructor(private c: CanvasRenderingContext2D, private assets: Assets, private g: Game,
    private music?: Pick<MusicControls, 'muted'>) {}

  private musicButton(rect: Rect): void {
    if (this.music) uiIconButton(this.c, rect, this.music.muted ? 'music-muted' : 'music');
  }

  hud(): void {
    const c = this.c, g = this.g;
    if (g.state.mode === 'journey') return;
    if (g.interlude || g.scriptPresentation.photo) {
      this.musicButton(LIVE_UI.music);
      uiIconButton(c, LIVE_UI.journey, 'book');
      return;
    }
    uiFade(c, titleScrim);
    uiText(c, g.location.title, 836, 73, 48, theme.ink, 'center', true, true);
    uiText(c, g.scriptPresentation.caption || g.location.subtitle, 836, 73 + Math.max(34, uiSize(21) * 1.48), 21, theme.ink, 'center', false, true);
    this.musicButton(LIVE_UI.music);
    uiIconButton(c, LIVE_UI.replay, 'replay');
    uiIconButton(c, LIVE_UI.journey, 'book');
  }

  markers(): void {
    const g = this.g, c = this.c;
    for (const action of visibleInteractions(g)) {
      const marker = action.marker!, kind = interactionMarkerKind(g, action);
      if (kind === '<' || kind === '>') {
        const side = controlSize / 2;
        uiIconButton(c, { x: marker.x - side, y: marker.y - side, w: controlSize, h: controlSize },
          kind === '<' ? 'previous' : 'next', action.enabled);
      } else if (kind === 'chat') {
        uiIconButton(c, action.hit, 'chat');
      } else {
        uiButton(c, action.hit, action.label, kind === 'activity' ? 'activity' : 'quiet', 21);
      }
    }
  }

  dialogue(): void {
    const c = this.c, g = this.g, line = g.line;
    const { reactionPortrait: reaction, passage } = g.scriptPresentation;
    // The last speaker relaxes, then Nur answers silently in the same portrait slot.
    const relief = passage?.kind === 'hanoi' && passage.elapsedMs < 1800 ? passage.elapsedMs : undefined;
    if (!line && !reaction && relief === undefined) return;
    const textX = 280;
    const { rows, leading, textY, speakerY, scrim } = dialogueLayout(c, line?.text ?? '');
    uiFade(c, scrim);
    const who = relief === undefined ? line?.speaker.toLowerCase() : relief < 850 ? 'enrico' : 'nur';
    const portrait = this.assets[reaction ?? who + 'Portrait'];
    if (portrait && !g.scriptPresentation.phoneCall) {
      const crop = { x: 155, y: textY - 42, w: 82, h: 82 };
      c.save(); c.beginPath(); c.roundRect(crop.x, crop.y, crop.w, crop.h, theme.radius); c.clip();
      if (relief !== undefined) c.globalAlpha *= Math.min(1, Math.abs(relief - 850) / 140, (1800 - relief) / 200);
      if (!reaction && (who === 'nur' || who === 'enrico')) {
        // Whole busts from the expression sheet. A change to a seat or a
        // costume must never move a face out of the dialogue window.
        const { tableau, canoe } = g.scriptPresentation;
        const expression = relief !== undefined ? 1
          : tableau === 'rejection' || tableau === 'waiting' ? 3
          : canoe?.frantic || g.supporting.lastCue === 'cover-ears' ? 4
          : g.location.id === 'tokyo-night' || tableau === 'applications' || line?.delivery === 'thinking' ? 0
          : canoe ? 2 : 1;
        c.drawImage(portrait, expression * 82, 0, 82, 91, crop.x, crop.y - 5, crop.w, 91);
      } else uiImage(c, portrait, { ...crop, y: crop.y - 5, h: 92 });
      c.restore();
    }
    if (!line) return;
    uiText(c, line.speaker, textX, speakerY, 20, theme.accent);
    // The affectionate interruption is acted out with the seated smile.
    if (line.delivery && g.scriptPresentation.tableau !== 'sofa') {
      c.save(); c.font = uiFont(20);
      const nameWidth = c.measureText(line.speaker).width; c.restore();
      uiText(c, line.delivery, textX + nameWidth + 24, speakerY, 18, theme.muted);
    }
    const reveal = Math.floor(g.state.revealed);
    for (const [index, row] of rows.entries()) {
      if (row.start >= reveal) break;
      uiText(c, Array.from(row.text).slice(0, reveal - row.start).join(''), textX, textY + index * leading, 29);
    }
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
    c.save(); c.fillStyle = theme.overlay; c.fillRect(0, 0, 1672, 941);
    uiSurface(c, journeySheet, theme.panel);
    uiText(c, 'Journey', JOURNEY_UI.roster.x, 113, 48, theme.ink, 'left', true);
    c.fillStyle = theme.hairline; c.fillRect(JOURNEY_UI.roster.x, 157, JOURNEY_UI.roster.w, 1);
    uiButton(c, JOURNEY_UI.close, 'Close', 'quiet', 21);
    uiButton(c, JOURNEY_UI.test, 'Test ' + (g.reviewMode ? 'on' : 'off'), g.reviewMode ? 'selected' : 'quiet', 19);
    this.roster();
    const currentStop = !g.atOpening && g.journey.selectedSceneId === g.location.id
      && g.journey.selectedFlowIndex === (g.routeStop?.flowIndex ?? g.flowIndex);
    uiButton(c, JOURNEY_UI.visit, currentStop ? 'Resume' : 'Go', 'primary', 23);
    c.restore();
  }

  private roster(): void {
    const c = this.c, g = this.g, viewport = JOURNEY_UI.roster;
    c.save(); c.beginPath(); c.rect(viewport.x, viewport.y, viewport.w, viewport.h); c.clip();
    for (const { stop, rect, groupY } of journeyRows(g.journey.scrollY)) {
      if (groupY !== undefined) uiText(c, stop.place, 434, groupY + 25, 19, theme.accent);
      if (rect.y + rect.h < viewport.y || rect.y > viewport.y + viewport.h) continue;
      const scene = scenes[stop.sceneId], selected = stop.flowIndex === g.journey.selectedFlowIndex;
      if (selected) uiSurface(c, rect, theme.selection);
      const label = stop.visit ? scene.location.subtitle + ' · May–July 2026' : scene.location.subtitle;
      uiText(c, uiEllipsis(c, label, 740, 25), rect.x + 28, rect.y + 43, 25, selected ? theme.ink : theme.muted);
    }
    c.restore();
    const bottom = viewport.y + viewport.h;
    if (g.journey.scrollY > 0) this.rosterEdge(viewport, viewport.y, viewport.y + 24);
    if (g.journey.scrollY < contentHeight - viewport.h) this.rosterEdge(viewport, bottom, bottom - 24);
    const trackHeight = viewport.h, thumbHeight = trackHeight * viewport.h / contentHeight;
    const thumbY = viewport.y + (trackHeight - thumbHeight) * g.journey.scrollY / (contentHeight - viewport.h);
    uiSurface(c, { x: viewport.x + viewport.w - 4, y: thumbY, w: 3, h: thumbHeight }, theme.hairline);
  }

  private rosterEdge(viewport: Rect, edge: number, inner: number): void {
    const c = this.c, shade = c.createLinearGradient(0, edge, 0, inner);
    shade.addColorStop(0, theme.panel); shade.addColorStop(1, theme.panelClear);
    c.fillStyle = shade; c.fillRect(viewport.x, Math.min(edge, inner), viewport.w, Math.abs(edge - inner));
  }
}
