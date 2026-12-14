import type { Assets } from '../core/types';
import type { Game } from '../core/Game';
import { outfitForScene } from '../actors/CharacterAppearance';
import { drawActivityInterface } from '../ui/ActivityInterface';
import { drawVonderStage } from './VonderStage';

export class ActivityStage {
  constructor(private c: CanvasRenderingContext2D, private assets: Assets, private game: Game) {}

  world(state = this.game.platformer?.snapshot()): void {
    if (state && this.game.state.mode === 'world') {
      drawVonderStage(this.c, this.assets, outfitForScene(this.game.location.id), state);
    }
  }

  hud(): void { drawActivityInterface(this.c, this.game); }
}
