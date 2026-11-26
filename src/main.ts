import Phaser from 'phaser';
import { VIEW, createSession, loadAssets, showError } from './platform/shared';
import './style.css';

/** Phaser owns display/scaling; simulation, input and UI are shared with export. */
class AdventureScene extends Phaser.Scene {
  private session?: ReturnType<typeof createSession>;
  private texture?: Phaser.Textures.CanvasTexture;
  constructor() { super('relationship-adventure'); }

  async create(): Promise<void> {
    let disposed = false;
    const dispose = () => { disposed = true; this.session?.dispose(); };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, dispose);
    this.events.once(Phaser.Scenes.Events.DESTROY, dispose);
    try {
      const images = await loadAssets();
      if (disposed) return;
      const surface = document.createElement('canvas');
      surface.width = VIEW.width; surface.height = VIEW.height;
      this.session = createSession(surface, images, this.game.canvas, '0.9.0-phaser');
      const texture = this.textures.addCanvas('journey-live-world', surface);
      if (!texture) throw new Error('Texture creation failed');
      this.texture = texture;
      this.add.image(0, 0, texture.key).setOrigin(0, 0);
    } catch (error) { dispose(); showError(error); }
  }

  update(_time: number, deltaMs: number): void {
    if (this.session?.update(deltaMs, performance.now())) this.texture?.refresh();
  }
}

const host = new Phaser.Game({
  type: Phaser.AUTO, parent: 'game-root', ...VIEW, backgroundColor: '#211e22', pixelArt: false,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.NO_CENTER },
  scene: [AdventureScene], audio: { noAudio: true },
});
if (import.meta.hot) import.meta.hot.dispose(() => host.destroy(true));
