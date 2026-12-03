import type { Prop } from '../core/types';

/** Two source-glass contours share the table's pixels. The candle between
 * them and the underlying wood are painted once at full opacity. */
const leftGlass = [[68, 0], [94, 0], [94, 21], [93, 25], [91, 44], [68, 44]];
const rightGlass = [[109, 0], [136, 0], [136, 44], [108, 44], [114, 40], [115, 32], [113, 24], [109, 21]];

export function drawModenaTable(c: CanvasRenderingContext2D, image: HTMLImageElement, prop: Prop, beerOpacity: number): void {
    const draw = () => c.drawImage(image, prop.x, prop.y, prop.w, prop.h);
    if (beerOpacity === 1) { draw(); return; }
    const glasses = () => {
        for (const polygon of [leftGlass, rightGlass]) {
            for (const [index, [x, y]] of polygon.entries()) {
                const px = prop.x + x * prop.w / image.width, py = prop.y + y * prop.h / image.height;
                if (index === 0) c.moveTo(px, py); else c.lineTo(px, py);
            }
            c.closePath();
        }
    };
    c.save(); c.beginPath(); c.rect(prop.x, prop.y, prop.w, prop.h); glasses();
    c.clip('evenodd'); draw(); c.restore();
    if (beerOpacity === 0) return;
    c.save(); c.beginPath(); glasses(); c.clip(); c.globalAlpha *= beerOpacity; draw(); c.restore();
}
