import type { Assets, Point, Rect } from '../core/types';
import type { Game } from '../core/Game';
import { inRect } from '../core/types';
import { activityForScene } from '../activities/settings';
import { climbingRoutePose } from '../activities/climbingRoute';
import { interfaceTokens, uiText, uiLink, uiMarker } from '../ui/tokens';
import { drawClimber } from '../actors/ClimbingRig';
import type { CueKey } from '../activities/TimingController';
import { activityContactScale } from '../content/scaleProfiles';
import { scaleReviewActors } from '../platform/scaleReview';

export const CUE_GLYPHS: Record<CueKey, string> = {
  left: '\u2190', right: '\u2192', up: '\u2191', down: '\u2193',
};
/** A native-resolution crop of the same illustration used by the full hall.
 * Its downsample is compiled into that hall at these exact world coordinates.
 * A fixed camera makes the ascent readable against stationary wall contacts. */
export const CLIMB_WALL = { asset: 'castleHallCloseup', x: 411, y: 330, width: 880, height: 495 } as const;
export const CLIMB_VIEW = { zoom: 1.9, centerX: 836, centerY: 470.5 } as const;

export type ActivityAction = 'start' | 'retry' | 'assist' | 'skip' | 'exit' | 'turn' | 'remember';
export const ACTIVITY_UI = {
  start: { x: 586, y: 796, w: 500, h: 84 },
  retry: { x: 548, y: 888, w: 130, h: 38 },
  assist: { x: 690, y: 888, w: 130, h: 38 },
  skip: { x: 832, y: 888, w: 130, h: 38 },
  exit: { x: 974, y: 888, w: 130, h: 38 },
  turn: { x: 1118, y: 888, w: 190, h: 38 },
  remember: { x: 548, y: 888, w: 130, h: 38 },
} satisfies Record<ActivityAction, Rect>;

function visibleActions(game: Game): ActivityAction[] {
  if (!game.timing) return activityForScene[game.location.id] ? ['start'] : [];
  const water = game.coast.phase !== 'beach';
  const actions: ActivityAction[] = game.timing.phase === 'complete' ? [water ? 'remember' : 'retry', 'exit'] : ['skip', 'exit'];
  if (game.timing.phase === 'practice') actions.push('start');
  if (game.coast.phase === 'surf') actions.push('turn');
  return actions;
}

export function activityActionAt(game: Game, point: Point): ActivityAction | null {
  if (game.state.mode !== 'world') return null;
  return visibleActions(game).find(action => inRect(point, ACTIVITY_UI[action])) ?? null;
}

/** The timing cue is deliberately a small part of the scene. The rendered contact
 * follows controller progress; cue judgments also drive stroke/lean in the stages. */
export class ActivityStage {
  constructor(private c: CanvasRenderingContext2D, private assets: Assets, private game: Game) {}

  get activeClimbing(): boolean { return this.game.state.mode === 'world' && this.game.timing?.settings.kind === 'climb'; }

  /** The existing scale-review probe changes artwork only, never story identity. */
  private get climbingWho() { return scaleReviewActors(this.game)?.[0]?.id ?? this.game.state.player.id; }

  /** Render-only close-up. World calibration, progression and saved feet stay put. */
  applyCamera(): void {
    const contact = this.game.activityContact;
    if (!this.activeClimbing || !contact) return;
    const c = this.c;
    c.translate(CLIMB_VIEW.centerX, CLIMB_VIEW.centerY);
    c.scale(CLIMB_VIEW.zoom, CLIMB_VIEW.zoom);
    c.translate(-(CLIMB_WALL.x + CLIMB_WALL.width / 2), -(CLIMB_WALL.y + CLIMB_WALL.height / 2));
  }

  /** Retain native detail in a close-up instead of enlarging the full-hall PNG. */
  background(): boolean {
    if (!this.activeClimbing) return false;
    const image = this.assets[CLIMB_WALL.asset];
    if (!image) return false;
    const c = this.c;
    c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    // Subpixel vertical bleed covers the 941/1.9 rounding remainder.
    const height = 941 / CLIMB_VIEW.zoom;
    c.drawImage(image, CLIMB_WALL.x, CLIMB_WALL.y - (height - CLIMB_WALL.height) / 2, CLIMB_WALL.width, height);
    c.restore();
    return true;
  }

  world(): void {
    if (!this.activeClimbing) return;
    const c = this.c, g = this.game;
    const contact = g.activityContact;
    if (!contact) return;
    const who = this.climbingWho;
    const scale = activityContactScale(g.location.id, 'wall', contact.y);
    const { frame } = climbingRoutePose(contact);
    drawClimber(c, this.assets, { who, x: contact.x, y: contact.y, scale, frame });
  }

  hud(): void {
    const g = this.game, timing = g.timing;
    if (g.state.mode !== 'world') return;
    if (!timing) {
      const kind = activityForScene[g.location.id];
      if (kind) {
        const x = ACTIVITY_UI.start.x + ACTIVITY_UI.start.w / 2;
        uiMarker(this.c, { x, y: ACTIVITY_UI.start.y + 19 }, 'activity');
        uiText(this.c, kind === 'climb' ? 'Climb' : 'Paddle', x, 862, 25, interfaceTokens.ink, 'center', false, true);
      }
      return;
    }
    const s = timing.snapshot(), c = this.c;
    // Two quiet numeric fields, independent of the action/camera transform.
    for (const [x, label, value] of [[1340, 'Score', s.score], [1530, 'Best', g.activityBest]] as const) {
      uiText(c, label, x, 137, 17, interfaceTokens.muted, 'center', false, true);
      uiText(c, String(value), x, 175, 30, interfaceTokens.ink, 'center', false, true);
    }
    c.save(); c.strokeStyle = 'rgba(248,241,231,.3)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(1435, 130); c.lineTo(1435, 176); c.stroke(); c.restore();
    if (s.phase === 'practice') {
      uiText(c, '\u2190  \u2191  \u2193  \u2192', 836, 808, 25, interfaceTokens.ink, 'center', false, true);
      uiText(c, '\u2190 to begin', 836, 857, 21, interfaceTokens.ink, 'center', false, true);
    } else if (s.phase === 'running') {
      const laneLeft = 670, laneRight = 1010, targetX = 728, y = 850;
      c.strokeStyle = 'rgba(18,18,20,.4)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(laneLeft, y); c.lineTo(laneRight, y); c.stroke();
      c.strokeStyle = 'rgba(236,224,203,.65)'; c.lineWidth = 1; c.stroke();
      c.strokeStyle = 'rgba(18,18,20,.5)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(targetX, y - 18); c.lineTo(targetX, y + 16); c.stroke();
      c.lineWidth = 1;
      c.strokeStyle = '#f1d4a4'; c.beginPath(); c.moveTo(targetX, y - 18); c.lineTo(targetX, y + 16); c.stroke();
      for (const [index, cue] of s.cues.entries()) {
        const x = targetX + (cue.atMs - s.elapsedMs) * .22;
        if (x < laneLeft - 25 || x > laneRight + 25) continue;
        c.globalAlpha = index ? .5 : 1;
        uiText(c, CUE_GLYPHS[cue.key], x, y + 8, index ? 25 : 31, interfaceTokens.ink, 'center', false, true);
      }
      c.globalAlpha = 1;
      uiText(c, s.lastJudgment ?? '', 630, 856, 17, interfaceTokens.muted, 'right', false, true);
    }
    const labels: Partial<Record<ActivityAction, string>> = { retry: 'Again', skip: 'Finish', exit: g.coast.phase === 'windsurf' ? 'Ashore' : 'Leave', turn: "Enrico's turn", remember: 'Remember' };
    for (const action of visibleActions(g)) if (action !== 'start') uiLink(c, ACTIVITY_UI[action], labels[action] ?? '', true, false, 20);
  }
}
