import type { Game } from '../core/Game';
import { inRect, type Point, type Rect } from '../core/types';
import { chromeEdge, chromeGap, uiButton, uiIconButton } from './chrome';
import { uiText } from './tokens';
import { vonderControls } from '../activities/VonderPlatformer';
export type ActivityAction = 'start' | 'retry' | 'exit';
// WebKit can report zero contacts on a tablet and Edge can report ten
// with only a mouse. Use the pointing devices the browser actually offers.
export const touchPlatformer = typeof matchMedia !== 'undefined'
  && matchMedia('(any-pointer: coarse), (hover: none)').matches;
export const playerColors = { nur: '#ffcb91', enrico: '#a5d9e3' } as const;

const size = 108, padY = 941 - size - 26;
// Outside the dialogue portrait and the longest caption. Each stroke belongs
// to the person on that side of the illustrated canoe.
const paddleRect = (x: number) => ({ x, y: padY - 38, w: size, h: size + 38 });
export const paddlePads = [
  { who: 'nur', name: 'Nur', icon: 'stroke-left', rect: paddleRect(chromeEdge) },
  { who: 'enrico', name: 'Enrico', icon: 'stroke-right', rect: paddleRect(1672 - chromeEdge - size) },
] as const;

function activeCanoe(game: Game) {
  return game.state.mode === 'dialogue' && !game.isTransitioning ? game.scriptPresentation.canoe : undefined;
}

export function paddleAt(game: Game, point: Point) {
  const canoe = activeCanoe(game);
  if (!canoe) return;
  const pad = paddlePads.find(item => inRect(point, item.rect));
  if (pad) return { canoe, who: pad.who };
}

const groupWidth = size * 3 + chromeGap * 4;
const groupX = [chromeEdge, 1672 - chromeEdge - groupWidth];

const actionWidth = 205;
const actionHeight = touchPlatformer ? 90 : 54;
const actionY = touchPlatformer ? padY + (size - actionHeight) / 2 : 941 - chromeEdge - actionHeight;
const leftAction = { x: 836 - actionWidth - chromeGap / 2, y: actionY, w: actionWidth, h: actionHeight };
export const ACTIVITY_UI = {
  start: leftAction,
  retry: leftAction,
  exit: { ...leftAction, x: 836 + chromeGap / 2 },
} satisfies Record<ActivityAction, Rect>;

// Directions stay in reading order. Both jump keys face the centre.
export const platformPads = vonderControls.flatMap((player, index) => {
  const x = groupX[index], move = x + (index ? size + chromeGap * 3 : 0);
  const jump = index ? x : x + groupWidth - size;
  const rect = (x: number) => ({ x, y: padY, w: size, h: size });
  return [
    { key: player.left, icon: 'move-left', rect: rect(move) },
    { key: player.right, icon: 'move-right', rect: rect(move + size + chromeGap) },
    { key: player.jump, icon: 'jump', rect: rect(jump) },
  ] as const;
});

export function platformPadAt(game: Game, point: Point): string | undefined {
  if (!touchPlatformer || !visibleActions(game).length || game.isTransitioning) return;
  return platformPads.find(pad => inRect(point, pad.rect))?.key;
}

function visibleActions(game: Game): ActivityAction[] {
  if (game.state.mode !== 'world' || !game.platformer || game.activityReturning) return [];
  return game.platformer.phase === 'practice' ? ['start', 'exit'] : ['retry', 'exit'];
}

export function activityActionAt(game: Game, point: Point): ActivityAction | null {
  return visibleActions(game).find(action => inRect(point, ACTIVITY_UI[action])) ?? null;
}

export function drawActivityInterface(c: CanvasRenderingContext2D, game: Game): void {
  const canoe = activeCanoe(game);
  if (canoe) {
    for (const { who, name, icon, rect } of paddlePads) {
      const pressed = canoe.elapsed - canoe.strokes[who] < .24;
      uiIconButton(c, rect, icon, true, pressed ? 'activity' : 'scene');
      uiText(c, name, rect.x + size / 2, rect.y + rect.h - 18, 21, playerColors[who], 'center', true, true);
    }
    return;
  }
  const visible = visibleActions(game);
  if (touchPlatformer && visible.length) {
    vonderControls.forEach(({ name, id }, index) => {
      uiText(c, name, groupX[index] + groupWidth / 2, padY - 16, 26, playerColors[id], 'center', true, true);
    });
    for (const { key, rect, icon } of platformPads) {
      uiIconButton(c, rect, icon, true, game.platformer!.isDown(key) ? 'activity' : 'scene');
    }
  }
  for (const action of visible) {
    const label = touchPlatformer ? { start: 'Start', retry: 'Again', exit: 'Leave' }[action]
      : { start: 'Start · Enter', retry: 'Again · R', exit: 'Leave · X' }[action];
    const primary = action === 'start' || action === 'retry' && game.platformer?.failed;
    uiButton(c, ACTIVITY_UI[action], label, primary ? 'primary' : 'quiet', touchPlatformer ? 26 : 20);
  }
}
