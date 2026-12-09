import type { Game } from '../core/Game';
import { inRect, type Point, type Rect } from '../core/types';
import type { GameplaySnapshot } from '../activities/GameplayController';
import { windsurfCourse, type ActivitySettings } from '../activities/settings';
import { chromeEdge, chromeGap, uiButton, uiSurface } from './chrome';
import { interfaceTokens as theme, uiFade, uiLines, uiSize, uiText, type UiScrim } from './tokens';

export type ActivityAction = 'start' | 'retry' | 'exit';
const actionWidth = 205;
const actionHeight = 54;
const actionY = 941 - chromeEdge - actionHeight;
const leftAction = { x: 836 - actionWidth - chromeGap / 2, y: actionY, w: actionWidth, h: actionHeight };
export const ACTIVITY_UI = {
  start: leftAction,
  retry: leftAction,
  exit: { ...leftAction, x: 836 + chromeGap / 2 },
} satisfies Record<ActivityAction, Rect>;

const scrim: UiScrim = { y: 680, height: 261, top: 0, bottom: .91 };
const activityWidth = 1120;

export function activityScrimFor(game: Game): UiScrim | undefined {
  if (game.state.mode === 'world' && game.timing && game.timing.kind !== 'platformer' && !game.activityReturning) return scrim;
}

function visibleActions(game: Game): ActivityAction[] {
  if (game.state.mode !== 'world' || !game.timing || game.activityReturning) return [];
  return game.timing.phase === 'practice' ? ['start', 'exit'] : ['retry', 'exit'];
}

export function activityActionAt(game: Game, point: Point): ActivityAction | null {
  return visibleActions(game).find(action => inRect(point, ACTIVITY_UI[action])) ?? null;
}

type WaterMeter = { label: string; value: number; target: number; tolerance: number };

function waterHandOff(s: NonNullable<GameplaySnapshot['canoe']>): string {
  if (!s.lastPlayer) return 'A or L to take the first stroke';
  const next = s.lastPlayer === 'enrico' ? 'L · Nur’s stroke' : 'A · Enrico’s stroke';
  return s.streak === 2 ? 'Boat rocking · ' + next : next;
}

function activityStatus(state: GameplaySnapshot, settings: ActivitySettings): string {
  if (state.failed) return state.feedback;
  if (state.phase === 'practice') return settings.goal;
  if (state.phase === 'complete') return '';
  if (state.canoe) return waterHandOff(state.canoe);
  if (state.surf) return state.surf.caught ? 'On the wave' : 'Move toward the bright shoulder';
  return '';
}

/** The chrome shares layout and actions. Each activity reports its own relevant information. */
export function drawActivityInterface(c: CanvasRenderingContext2D, g: Game, state?: GameplaySnapshot): void {
  const timing = g.timing;
  if (g.state.mode !== 'world' || !state || !timing || g.activityReturning) return;
  const settings = timing.settings;
  const fade = activityScrimFor(g);
  if (fade) {
    uiFade(c, fade);
    const water = !!(state.canoe || state.surf || state.windsurf);
    const title = state.phase === 'complete' ? (state.assisted ? 'Activity ended' : settings.completion) : settings.title;
    const showHelp = state.phase === 'practice' || state.phase === 'running' && !state.failed && !state.canoe;
    const help = showHelp ? uiLines(c, settings.controls, activityWidth, 20) : [];
    const statusRows = uiLines(c, activityStatus(state, settings), activityWidth, 22);
    const helpLeading = uiSize(20) * 1.18, statusLeading = uiSize(22) * 1.2;
    const helpY = 828 - (help.length - 1) * helpLeading;
    const statusY = (help.length ? helpY - 38 : 824) - (statusRows.length - 1) * statusLeading;
    const titleY = statusRows.length ? statusY - 42 : help.length ? helpY - 42 : 811;
    if (state.canoe && state.phase === 'practice') uiText(c, title, 836, 165, 34, theme.ink, 'center', true, true);
    else if (state.phase === 'complete' || !state.climb && !state.canoe) {
      uiText(c, title, 836, titleY, 34, theme.ink, 'center', true, true);
    }
    statusRows.forEach((row, i) => uiText(c, row, 836, statusY + i * statusLeading,
      22, theme.accent, 'center', false, true));
    help.forEach((row, i) => uiText(c, row, 836, helpY + i * helpLeading,
      20, theme.ink, 'center', false, true));
    if (water && state.phase === 'running' && !state.failed) {
      const track = { x: 659, y: 841, w: 354, h: 4 };
      uiSurface(c, track, theme.hairline);
      if (state.progress > 0) uiSurface(c, { ...track, w: track.w * state.progress }, theme.accent);
    }
    if (state.phase === 'running' && !state.failed) {
      if (state.surf) drawWaterMeters(c, [{ label: 'Board balance', value: (state.surf.balance + 1) / 2, target: .5, tolerance: .15 }]);
      if (state.windsurf) drawWaterMeters(c, [
        { label: 'Sail trim', value: state.windsurf.sail, target: state.windsurf.targetTrim, tolerance: windsurfCourse.trimTolerance },
        { label: 'Course', value: (state.windsurf.heading + 1) / 2, target: (state.windsurf.targetHeading + 1) / 2,
          tolerance: windsurfCourse.headingTolerance / 2 },
      ]);
    }
  }
  for (const action of visibleActions(g)) {
    const label = action === 'start' ? 'Start · Enter' : action === 'retry' ? 'Again · R'
      : g.content.activity === 'coast' ? 'Ashore · X' : 'Leave · X';
    const primary = action === 'start' || action === 'retry' && state.failed || action === 'exit' && state.phase === 'complete';
    uiButton(c, ACTIVITY_UI[action], label, primary ? 'primary' : 'quiet', 20);
  }
}

function drawWaterMeters(c: CanvasRenderingContext2D, meters: WaterMeter[]): void {
  const width = 270, top = 140, inset = 19, rowHeight = 70;
  const left = 1672 - chromeEdge - width;
  uiSurface(c, { x: left, y: top, w: width, h: meters.length * rowHeight }, theme.overlay);
  for (const [index, meter] of meters.entries()) {
    const y = top + index * rowHeight;
    const track = { x: left + inset, y: y + 48, w: width - 2 * inset, h: 4 };
    const low = Math.max(0, meter.target - meter.tolerance), high = Math.min(1, meter.target + meter.tolerance);
    const value = Math.max(0, Math.min(1, meter.value));
    uiText(c, meter.label, left + inset, y + 30, 20);
    uiSurface(c, track, theme.hairline);
    uiSurface(c, { ...track, x: track.x + low * track.w, w: (high - low) * track.w }, theme.accent);
    uiSurface(c, { x: track.x + value * track.w - 2, y: track.y - 5, w: 4, h: 14 }, theme.ink);
  }
}
