import type { Game } from '../core/Game';
import type { Assets } from '../core/types';
import { UNPACKING_CONTACTS } from '../content/StageDirections';

/** Small independent props driven only by enacted master-script directions. */
export class ScriptStage {
  constructor(private c: CanvasRenderingContext2D, private assets: Assets, private game: Game) {}

  layers(): { depth: number; draw: () => void }[] {
    const scene = this.game.location.id, state = this.game.scriptPresentation;
    const layers: { depth: number; draw: () => void }[] = [];
    // Modena's separate table illustration already includes the two beers.
    if (scene === 'amsterdam-apartment') {
      if (state.boxes) layers.push({ depth: 618, draw: () => {
        this.box(1090, 560, 76, 54, state.boxesUnpacked >= 2 ? 'flat' : state.boxesUnpacked ? 'open' : 'closed');
        this.box(1138, 576, 58, 42, state.photo ? 'flat' : state.boxesUnpacked >= 2 ? 'open' : 'closed');
      } });
      if (state.bags) layers.push({ depth: 621, draw: () => this.bag(1191, 620) });
      if (state.photo) layers.push({ depth: 813, draw: () => {
        const contact = UNPACKING_CONTACTS.photograph;
        this.picture('memory', contact.x - 14, contact.y - 24, 28, 24);
      } });
      if (state.keepsakes) layers.push({ depth: 813, draw: () => {
        for (let i = 0; i < state.keepsakes; i++) {
          const contact = UNPACKING_CONTACTS.keepsakes[i];
          this.picture(this.keepsakeAsset(i), contact.x - 14, contact.y - 24, 28, 24);
        }
      } });
      if (state.placement.phase === 'placing') {
        const actor = this.game.state.player.id === state.placement.actor ? this.game.state.player : this.game.state.companion;
        layers.push({ depth: actor.y + 1, draw: () => this.placing() });
      }
    }
    return layers;
  }

  private box(x: number, y: number, width: number, height: number, phase: 'closed' | 'open' | 'flat'): void {
    const c = this.c;
    c.save(); c.fillStyle = '#ad835d'; c.strokeStyle = '#73563f'; c.lineWidth = 1;
    // Cardboard stays registered to one floor edge. Empty cartons flatten rather
    // than shrinking from their centre or turning into moving scenery cutouts.
    const top = phase === 'flat' ? y + height - 8 : y;
    c.fillRect(x, top, width, y + height - top); c.strokeRect(x, top, width, y + height - top);
    if (phase === 'open') {
      c.fillStyle = '#6c513f'; c.fillRect(x + 3, y + 3, width - 6, 11);
      c.fillStyle = '#c49d72';
      c.beginPath(); c.moveTo(x, y); c.lineTo(x - 11, y - 8); c.lineTo(x + width * .36, y - 12); c.lineTo(x + width * .45, y); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(x + width, y); c.lineTo(x + width + 10, y - 7); c.lineTo(x + width * .68, y - 12); c.lineTo(x + width * .55, y); c.closePath(); c.fill(); c.stroke();
    } else {
      c.fillStyle = '#c49d72'; c.fillRect(x + 1, top + 1, width - 2, Math.min(7, y + height - top - 2));
      c.fillStyle = '#d5bc8f'; c.fillRect(x + width * .44, top, width * .13, y + height - top);
    }
    c.restore();
  }

  private bag(x: number, bottom: number): void {
    const c = this.c;
    c.save(); c.fillStyle = '#5e6c70'; c.strokeStyle = '#3b484b'; c.lineWidth = 1.4;
    c.beginPath(); c.roundRect(x - 20, bottom - 25, 40, 25, 6); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(x - 8, bottom - 22); c.quadraticCurveTo(x, bottom - 39, x + 8, bottom - 22); c.stroke();
    c.strokeStyle = '#929c9a'; c.beginPath(); c.moveTo(x - 14, bottom - 16); c.lineTo(x + 14, bottom - 16); c.stroke(); c.restore();
  }

  private keepsakeAsset(index: number): string {
    const remembered = this.game.collectedMemories.filter(memory => memory.id !== 'amsterdam-home-memory');
    return remembered[index]?.asset ?? ['memory', 'windsorTown', 'turinHome'][index % 3];
  }

  private placing(): void {
    const state = this.game.scriptPresentation.placement;
    const progress = Math.max(0, Math.min(1, (state.elapsedMs / state.durationMs - .65) / .35));
    const eased = progress * progress * (3 - 2 * progress);
    const from = state.from;
    const x = from.x + (state.to.x - from.x) * eased;
    const y = from.y + (state.to.y - from.y) * eased - Math.sin(progress * Math.PI) * 3;
    const width = UNPACKING_CONTACTS.frameWidth, height = UNPACKING_CONTACTS.frameHeight;
    // `to` is the object's bottom/table contact, not its image centre.
    this.picture(state.kind === 'photo' ? 'memory' : this.keepsakeAsset(state.index), x - width / 2, y - height, width, height);
  }

  private picture(asset: string, x: number, y: number, width: number, height: number): void {
    const image = this.assets[asset];
    if (!image) return;
    const c = this.c;
    c.save(); c.fillStyle = '#ece0c8'; c.strokeStyle = '#725b49'; c.lineWidth = 1;
    c.fillRect(x, y, width, height); c.strokeRect(x, y, width, height);
    const innerWidth = width - 6, innerHeight = height - 7;
    const scale = Math.max(innerWidth / image.width, innerHeight / image.height);
    c.beginPath(); c.rect(x + 3, y + 3, innerWidth, innerHeight); c.clip();
    c.drawImage(image, x + 3 + (innerWidth - image.width * scale) / 2,
      y + 3 + (innerHeight - image.height * scale) / 2, image.width * scale, image.height * scale); c.restore();
  }
}
