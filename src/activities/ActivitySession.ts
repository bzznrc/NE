import type { Game } from '../core/Game';
import type { Point } from '../core/types';
import { activitySettings, routePoint } from './settings';
import { TimingController, type ActivityKind } from './TimingController';

/** A small adapter around one controller. It translates the SAME earned progress
 * into a wall/boat/board contact; scene story, save rewards and art remain separate. */
export class ActivitySession {
  readonly timing: TimingController;
  readonly contact: Point;
  presentationProgress = 0;
  private announcedCompletion = false;
  private reachStart = 0;
  private reachTarget = 0;
  private reachElapsedSeconds = 0;
  private reachDurationSeconds = .34;

  constructor(readonly kind: ActivityKind, timestampMs: number) {
    this.timing = new TimingController(activitySettings[kind], timestampMs);
    this.contact = routePoint(kind, 0);
  }

  update(game: Game, deltaSeconds: number): void {
    const state = this.timing.snapshot();
    // At higher water flow, lower drag carries each impulse into the next cue.
    // Climbing instead settles promptly into the next complete illustrated pose.
    if (this.kind === 'climb') {
      if (state.progress !== this.reachTarget) {
        // Accepted cues are farther apart than a complete reach. Start from
        // the previous rest pose even if a long render frame skipped its
        // final few milliseconds, rather than accumulating fractional steps.
        this.reachStart = this.reachTarget;
        this.reachTarget = state.progress;
        this.reachElapsedSeconds = 0;
        this.reachDurationSeconds = state.lastJudgment === 'Great' ? .26 : .34;
      }
      this.reachElapsedSeconds += deltaSeconds;
      const fraction = Math.min(1, this.reachElapsedSeconds / this.reachDurationSeconds);
      const eased = fraction * fraction * (3 - 2 * fraction);
      this.presentationProgress = fraction === 1 || state.assisted && state.phase === 'complete'
        ? this.reachTarget : this.reachStart + (this.reachTarget - this.reachStart) * eased;
    } else {
      const responsePerSecond = 5 - state.flow * 3.6;
      const smoothing = 1 - Math.exp(-deltaSeconds * responsePerSecond);
      this.presentationProgress += (state.progress - this.presentationProgress) * smoothing;
    }
    const target = routePoint(this.kind, this.presentationProgress);
    const before = { ...this.contact };
    Object.assign(this.contact, target);
    const travelled = Math.hypot(this.contact.x - before.x, this.contact.y - before.y);

    if (this.kind === 'canoe') {
      const player = game.state.player;
      // The invisible actor position is the craft contact, never a walking body.
      const safeContact = game.nav.nearest(this.contact);
      Object.assign(player, safeContact);
      player.moving = travelled > .01;
      player.pose = 'sit';
      if (Math.abs(this.contact.x - before.x) > .05) player.direction = this.contact.x < before.x ? 'left' : 'right';
      if (game.activity.beeTriggered && game.activity.bees === 0) game.state.observations.add('bees');
    } else if (this.kind === 'surf' || this.kind === 'windsurf') {
      const coast = game.coast;
      const rider = this.kind === 'surf' ? coast.surf : coast.wind;
      Object.assign(rider, this.contact);
      rider.moving = travelled > .01;
      if (Math.abs(this.contact.x - before.x) > .05) rider.direction = this.contact.x < before.x ? 'left' : 'right';
    }

    if (state.phase === 'complete' && !this.announcedCompletion) {
      this.announcedCompletion = true;
      if (state.bestEligible) game.recordActivityBest(this.kind, state.score);
      if (this.kind === 'climb') {
        game.unlockMemory('castle-evenings');
      } else if (this.kind === 'canoe') {
        game.state.observations.add('paddled');
        game.unlockMemory('toya-water-memory');
      } else {
        game.state.observations.add('sea');
        game.unlockMemory('tenerife-sea-memory');
      }
      game.notice('Activity complete.');
      game.persist();
    }
  }
}
