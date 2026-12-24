import type { Game } from '../core/Game';
import type { Assets, Rect, Interactable, Point } from '../core/types';
import { inRect } from '../core/types';
import { scaleReviewActors } from '../platform/scaleReview';
import { chromeEdge, chromeGap, uiIconButton, uiSurface } from './chrome';
import { interfaceTokens as theme, uiText, uiFade, uiImage, touchUI, uiSize, uiFont, uiLineLayout, type UiScrim } from './tokens';

const controlSize = touchUI ? 96 : 62;
const rightControl = 1672 - chromeEdge - controlSize;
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
  // Keep the two persistent touch buttons together, clear of the prints.
  music: { x: rightControl - (touchUI ? 1 : 2) * (controlSize + chromeGap), y: chromeEdge, w: controlSize, h: controlSize },
  replay: { x: rightControl - (touchUI ? 2 : 1) * (controlSize + chromeGap), y: chromeEdge, w: controlSize, h: controlSize },
  dialogue: { x: 0, y: 400, w: 1672, h: 541 },
} satisfies Record<string, Rect>;

export const TRAVEL_MARKERS = { left: 64, right: 1608, y: 500, hitRadius: touchUI ? 48 : 44 } as const;
export type VisibleInteraction = Interactable & { enabled: boolean };

/** One previous/next mark per setting, including disabled route boundaries. */
export function routeInteractions(game: Game): VisibleInteraction[] {
  const stop = game.routeStop;
  return (['previous', 'next'] as const).map(direction => {
    const target = stop?.[direction];
    const marker = { x: direction === 'previous' ? TRAVEL_MARKERS.left : TRAVEL_MARKERS.right, y: TRAVEL_MARKERS.y };
    const radius = TRAVEL_MARKERS.hitRadius;
    return { id: '@' + direction, label: direction === 'previous' ? 'Previous place' : 'Next place',
      action: 'travel', target, position: { ...marker }, marker, radius: 0, icon: direction,
      markerKind: direction === 'previous' ? '<' : '>', enabled: !!target && (direction !== 'next' || game.forwardReady),
      hit: { x: marker.x - radius, y: marker.y - radius, w: radius * 2, h: radius * 2 } };
  });
}

/** Only exploration has scene buttons. Dialogue keeps the route controls. */
export function visibleInteractions(game: Game): VisibleInteraction[] {
  if (game.closing || game.interlude || game.scriptPresentation.photo || game.atOpening || game.state.mode === 'journey' || scaleReviewActors(game)) return [];
  const route = routeInteractions(game);
  if (game.isTransitioning || game.state.mode !== 'world' || ['seating', 'leaving'].includes(game.state.stage)) return route;
  return [...route, ...game.activeInteractions.map(action => {
    const { x, y } = action.marker;
    const hit = touchUI ? { x: x - controlSize / 2, y: y - controlSize / 2, w: controlSize, h: controlSize } : action.hit;
    return { ...action, hit, enabled: true };
  })];
}

function tooltipLayout(c: CanvasRenderingContext2D, action: Interactable) {
  const size = 19;
  const label = action.icon === 'chat' && !touchUI ? 'Talk to ' + action.label : action.label;
  c.save(); c.font = uiFont(size);
  const w = Math.ceil(c.measureText(label).width) + 2 * chromeGap, h = uiSize(size) + 18;
  const x = Math.max(chromeGap, Math.min(action.marker.x - w / 2, 1672 - chromeGap - w));
  c.restore();
  return { label, size, rect: { x, y: action.hit.y - chromeGap - h, w, h } };
}

export function interactionAt(game: Game, point: Point, context?: CanvasRenderingContext2D): VisibleInteraction | undefined {
  return visibleInteractions(game).find(action => {
    if (inRect(point, action.hit)) return true;
    if (!touchUI || !context || action.action === 'travel') return false;
    const { rect } = tooltipLayout(context, action);
    return inRect(point, { ...rect, h: rect.h + chromeGap });
  });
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
      const { marker, icon, hit } = action;
      if (action.action === 'travel') {
        const side = controlSize / 2;
        uiIconButton(c, { x: marker.x - side, y: marker.y - side, w: controlSize, h: controlSize }, icon, action.enabled);
        continue;
      }
      uiIconButton(c, hit, icon, true, action.markerKind === 'activity' ? 'activity' : 'scene');
      if (touchUI || g.state.hoveredAction === action.id) {
        const { rect, label, size } = tooltipLayout(c, action);
        uiSurface(c, rect, theme.panel);
        uiText(c, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + uiSize(size) * .33, size, theme.ink, 'center');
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
          : g.scriptPresentation.serious || tableau === 'applications' || line?.delivery === 'thinking' ? 0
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
}
