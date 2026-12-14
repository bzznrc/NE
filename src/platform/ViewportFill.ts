import type { Game } from '../core/Game';
import { interfaceTokens, scrimColor, type UiScrim } from '../ui/tokens';

const solid = (color: string) => `linear-gradient(${color},${color})`;

/** Extends the visible scenery past the proportional playfield. The small,
 * cached strips sample the scenery pass and never receive input. */
export class ViewportFill {
  private readonly backdrop = document.createElement('div');
  private readonly edges = [document.createElement('div'), document.createElement('div')];
  private readonly strip = document.createElement('canvas');
  private readonly softStrip = document.createElement('canvas');
  private artKey = '';
  private shadeKey = '';
  private outgoing?: HTMLDivElement;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.backdrop.className = 'viewport-fill';
    this.backdrop.setAttribute('aria-hidden', 'true');
    this.backdrop.append(...this.edges);
    canvas.before(this.backdrop);
  }

  update(source: HTMLCanvasElement, game: Game, uiScrims: () => readonly UiScrim[], dissolve = 0): void {
    const shade = 1 - Math.abs(2 * dissolve - 1);
    const color = game.interlude && dissolve > 0 ? '8,9,11' : '32,23,30';
    const fade = `rgba(${color},${Math.max(game.fade, shade)})`;
    if (dissolve > .5 && this.edges.some(edge => !edge.hidden)) {
      if (!this.outgoing) {
        this.outgoing = this.backdrop.cloneNode(true) as HTMLDivElement;
        this.backdrop.after(this.outgoing);
      }
      this.outgoing.style.setProperty('--viewport-fill-fade', fade);
    } else if (this.outgoing) {
      this.outgoing.remove();
      this.outgoing = undefined;
    }
    this.backdrop.style.setProperty('--viewport-fill-fade', fade);
    const mode = game.state.mode;
    const climb = mode === 'world' && game.timing?.settings.kind === 'climb';
    const artKey = [innerWidth, innerHeight, game.location.background, Boolean(game.interlude), climb].join('|');
    const shadeKey = [artKey, mode, game.timing?.kind, game.activityReturning, game.line?.text].join('|');
    if (artKey === this.artKey && shadeKey === this.shadeKey) return;

    const root = this.backdrop.getBoundingClientRect();
    const frame = this.canvas.getBoundingClientRect();
    const horizontal = root.width - frame.width >= root.height - frame.height;
    const spans = horizontal
      ? [frame.left - root.left, root.right - frame.right]
      : [frame.top - root.top, root.bottom - frame.bottom];

    if (shadeKey !== this.shadeKey && spans.some(span => span >= .5)) {
      const top = frame.top - root.top, scale = frame.height / source.height;
      const shades = uiScrims().map(scrim => {
        const start = top + scrim.y * scale;
        return `linear-gradient(${scrimColor(scrim.top)} ${start}px, ${scrimColor(scrim.bottom)} ${start + scrim.height * scale}px)`;
      });
      if (mode === 'world' && game.timing?.kind === 'platformer') shades.push(solid(interfaceTokens.overlay));
      const shading = mode === 'journey' ? solid(interfaceTokens.overlay) : shades.join(',');
      this.backdrop.style.setProperty('--viewport-fill-shading', shading || solid('transparent'));
    }
    this.shadeKey = shadeKey;
    if (artKey === this.artKey) return;
    this.artKey = artKey;

    this.edges.forEach((edge, index) => {
      const span = spans[index];
      edge.hidden = span < .5;
      if (edge.hidden) return;

      // Use a shallow reflection of the real scene edge. The added space
      // carries the local colors with no repetition of the main composition.
      const dimension = horizontal ? source.width : source.height;
      const frameSize = horizontal ? frame.width : frame.height;
      const worldSpan = span * dimension / frameSize;
      const margin = Math.min(144, Math.max(1, Math.ceil(worldSpan)));
      const crossSize = horizontal ? source.height : source.width / 2;
      this.strip.width = horizontal ? margin : crossSize;
      this.strip.height = horizontal ? crossSize : margin;
      const ctx = this.strip.getContext('2d');
      if (!ctx) return;
      const depth = horizontal ? 72 : 54;
      const sample = (x: number) => depth * (1 - Math.exp(-x * worldSpan / (margin * depth)));
      // Stay at the original scale where the pieces meet, then gradually
      // soften the extension away from the playfield instead of repeating it.
      if (horizontal) { ctx.translate(margin, 0); ctx.scale(-1, 1); }
      else { ctx.translate(0, margin); ctx.scale(1, -1); }
      for (let x = 0; x < margin; x += 2) {
        const end = Math.min(x + 2, margin);
        const start = sample(x), stop = sample(end);
        // Even at the far edge, sample a full source pixel. An almost-zero
        // source rectangle can be dropped entirely by the canvas rasterizer.
        const extent = Math.max(1, stop - start);
        const midpoint = (start + stop) / 2;
        const fromEdge = Math.max(0, midpoint - extent / 2);
        const origin = index === 0 ? fromEdge : dimension - fromEdge - extent;
        const target = index === 0 ? x : margin - end;
        if (horizontal) {
          ctx.drawImage(source, origin, 0, extent, source.height, target, 0, end - x, crossSize);
        } else {
          ctx.drawImage(source, 0, origin, source.width, extent, 0, target, crossSize, end - x);
        }
      }

      if (worldSpan > depth) this.softenEdge(ctx, horizontal, index, Math.min(.25, depth / worldSpan));

      // Extend underneath the canvas to close fractional layout gaps.
      const size = `${span + .75}px`;
      edge.style.cssText = horizontal
        ? `${index === 0 ? 'left' : 'right'}:0;top:0;width:${size};height:100%`
        : `${index === 0 ? 'top' : 'bottom'}:0;left:0;height:${size};width:100%`;
      edge.style.backgroundImage = `url(${this.strip.toDataURL('image/png')})`;
    });
  }

  /** Wide extensions keep crisp pixels at the join and soften repeated detail outward. */
  private softenEdge(ctx: CanvasRenderingContext2D, horizontal: boolean, index: number, inner: number): void {
    const { width, height } = this.strip;
    this.softStrip.width = width;
    this.softStrip.height = height;
    const soft = this.softStrip.getContext('2d');
    if (!soft) return;
    const blur = 18, pad = blur * 3;
    soft.filter = `blur(${blur}px)`;
    soft.drawImage(this.strip, -pad, -pad, width + pad * 2, height + pad * 2);
    soft.filter = 'none';
    soft.globalCompositeOperation = 'destination-in';
    const size = horizontal ? width : height;
    const seam = index === 0 ? size : 0, outer = size - seam;
    const blend = horizontal ? soft.createLinearGradient(seam, 0, outer, 0) : soft.createLinearGradient(0, seam, 0, outer);
    blend.addColorStop(inner, 'transparent');
    blend.addColorStop(.8, 'black');
    soft.fillStyle = blend; soft.fillRect(0, 0, width, height);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.softStrip, 0, 0);
  }

  dispose(): void { this.outgoing?.remove(); this.backdrop.remove(); }
}
