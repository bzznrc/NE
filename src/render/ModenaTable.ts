import type { Prop } from '../core/types';
import { drawContactShadow } from './SceneContacts';

// Each cut is independent artwork in the tightly packed Goblet table atlas.
const table = { x: 0, y: 0, w: 220, h: 108 };
const beer = { x: 222, y: 0, w: 20, h: 37 };
const candle = { x: 222, y: 39, w: 13, h: 15 };
const chairContacts = [[.13, .92], [.51, .99], [.92, .91], [.64, .83]] as const;
const tableContacts = [[.293, .905], [.539, .987], [.689, .884]] as const;

/** Furniture shadows meet the same cobbles as the feet of the seated cast. */
export function drawModenaPropShadow(c: CanvasRenderingContext2D, prop: Prop): void {
    if (prop.id === 'bollard-front') {
        drawContactShadow(c, prop.x + 27, prop.y + 118, 36, 9);
        return;
    }
    const isTable = prop.id === 'table';
    const mirrored = prop.id === 'right-chair';
    drawContactShadow(c, prop.x + prop.w * .49, prop.y + prop.h * .945,
        prop.w * (isTable ? .24 : .57), isTable ? 10 : 9, .34);
    for (const [x, y] of isTable ? tableContacts : chairContacts) {
        drawContactShadow(c, prop.x + prop.w * (mirrored ? 1 - x : x), prop.y + prop.h * y,
            isTable ? 12 : 7, isTable ? 4 : 3, .51);
    }
}

export function drawModenaTable(c: CanvasRenderingContext2D, image: HTMLImageElement, prop: Prop, beerOpacity: number): void {
    c.drawImage(image, table.x, table.y, table.w, table.h, prop.x, prop.y, prop.w, prop.h);
    const scale = prop.w / table.w;
    const place = (art: typeof candle | typeof beer, x: number, y: number) => {
        const w = art.w * scale, h = art.h * scale;
        const px = prop.x + x * scale, py = prop.y + y * prop.h / table.h;
        drawContactShadow(c, px, py - 1, w * .78, 3 * scale, .5);
        c.drawImage(image, art.x, art.y, art.w, art.h, px - w / 2, py - h, w, h);
    };
    place(candle, 110, 14);
    if (beerOpacity <= 0) return;
    c.save();
    c.globalAlpha *= beerOpacity;
    place(beer, 77, 16);
    place(beer, 143, 16);
    c.restore();
}
