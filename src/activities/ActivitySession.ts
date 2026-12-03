import type { Game } from '../core/Game';
import type { Point } from '../core/types';
import { routePoint, waterContactPoint } from './settings';
import { GameplayController } from './GameplayController';
import type { ActivityKind } from './types';
import { Navigation } from '../systems/Navigation';
import { releaseEffect } from '../systems/SceneEffects';

/** Real simulated progress feeds the existing calibrated contacts. Story,
 * saves and actor identities stay separate from the activity display. */
export class ActivitySession {
  readonly timing: GameplayController;
  readonly contact: Point;
  presentationProgress = 0;
  private announcedCompletion = false;
  private waterNavigation: Navigation | null = null;
  constructor(readonly kind: ActivityKind, timestampMs: number) {
    this.timing = new GameplayController(kind, timestampMs); this.contact = routePoint(kind, 0);
  }
  update(game: Game, _deltaSeconds: number): void {
    const state = this.timing.snapshot(); this.presentationProgress = state.progress;
    let target = routePoint(this.kind, this.presentationProgress);
    if ((this.kind === 'surf' || this.kind === 'windsurf') && game.content.coast) {
      this.waterNavigation ??= new Navigation(game.content.coast.waterArea, [], game.location.width, game.location.height);
      target = waterContactPoint(this.kind, this.presentationProgress,
        state.surf?.position ?? state.windsurf?.heading ?? 0, this.waterNavigation);
    }
    const before = { x: this.contact.x, y: this.contact.y };
    this.contact.x = target.x; this.contact.y = target.y;
    const travelled = Math.hypot(this.contact.x - before.x, this.contact.y - before.y);
    if (this.kind === 'canoe') {
      const player = game.state.player, safe = game.nav.nearest(this.contact);
      player.x = safe.x; player.y = safe.y; player.moving = travelled > .01; player.pose = 'sit';
      if (Math.abs(this.contact.x - before.x) > .05) player.direction = this.contact.x < before.x ? 'left' : 'right';
      if (state.progress > 0) releaseEffect(game.scriptPresentation.effects, 'wasp');
      if (game.activity.beeTriggered && game.activity.bees === 0) game.state.observations.add('bees');
    } else if (this.kind === 'surf' || this.kind === 'windsurf') {
      const rider = this.kind === 'surf' ? game.coast.surf : game.coast.wind;
      rider.x = this.contact.x; rider.y = this.contact.y; rider.moving = travelled > .01;
      if (Math.abs(this.contact.x - before.x) > .05) rider.direction = this.contact.x < before.x ? 'left' : 'right';
    }
    if (state.phase === 'complete' && !this.announcedCompletion) {
      this.announcedCompletion = true;
      if (state.bestEligible) {
        game.completeActivity(this.kind);
        game.recordActivityBest(this.kind, state.score);
      }
      if (this.kind === 'canoe') game.state.observations.add('paddled');
      else if (this.kind === 'surf' || this.kind === 'windsurf') game.state.observations.add('sea');
      game.persist();
      if (state.bestEligible) game.returnAfterActivity(this.kind);
    }
  }
}
