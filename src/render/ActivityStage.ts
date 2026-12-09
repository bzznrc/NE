import type { Assets } from '../core/types';
import type { Game } from '../core/Game';
import type { GameplaySnapshot } from '../activities/GameplayController';
import { outfitForScene } from '../actors/CharacterAppearance';
import { drawActivityInterface } from '../ui/ActivityInterface';
import { ClimbStage } from './ClimbStage';
import { drawVonderStage } from './VonderStage';

export { ACTIVITY_UI, activityActionAt } from '../ui/ActivityInterface';
export { activityPointer, CLIMB_VIEW, CLIMB_WALL, climbWallPoint } from './ClimbStage';

export class ActivityStage {
  private readonly climb: ClimbStage;

  constructor(private c: CanvasRenderingContext2D, private assets: Assets, private game: Game) {
    this.climb = new ClimbStage(c, assets, game);
  }

  get activeClimbing(): boolean { return this.climb.active; }
  applyCamera(): void { if (this.activeClimbing) this.climb.applyCamera(); }
  background(): boolean { return this.climb.background(); }
  scenery(): void { this.climb.scenery(); }

  world(state: GameplaySnapshot | undefined = this.game.timing?.snapshot()): void {
    if (!state || this.game.state.mode !== 'world') return;
    if (state.platformer) drawVonderStage(this.c, this.assets, outfitForScene(this.game.location.id), state, state.platformer);
    if (state.climb) this.climb.world(state);
  }

  hud(state = this.game.timing?.snapshot()): void {
    drawActivityInterface(this.c, this.game, state);
    if (this.activeClimbing && state) this.climb.hud(state);
  }
}
