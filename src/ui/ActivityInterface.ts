import type { Game } from '../core/Game';
import { inRect, type Point, type Rect } from '../core/types';
import { chromeEdge, chromeGap, uiButton } from './chrome';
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

function visibleActions(game: Game): ActivityAction[] {
  if (game.state.mode !== 'world' || !game.platformer || game.activityReturning) return [];
  return game.platformer.phase === 'practice' ? ['start', 'exit'] : ['retry', 'exit'];
}

export function activityActionAt(game: Game, point: Point): ActivityAction | null {
  return visibleActions(game).find(action => inRect(point, ACTIVITY_UI[action])) ?? null;
}

export function drawActivityInterface(c: CanvasRenderingContext2D, game: Game): void {
  for (const action of visibleActions(game)) {
    const label = { start: 'Start · Enter', retry: 'Again · R', exit: 'Leave · X' }[action];
    const primary = action === 'start' || action === 'retry' && game.platformer?.failed;
    uiButton(c, ACTIVITY_UI[action], label, primary ? 'primary' : 'quiet', 20);
  }
}
