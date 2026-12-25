import type { Rect } from '../core/types';

// A tablet may report zero contacts, and a laptop can have both touch and a mouse.
export const touchUI = typeof matchMedia !== 'undefined'
  && matchMedia('(any-pointer: coarse), (hover: none)').matches;

/** Shared type, color and drawing primitives in the 1672 × 941 design space. */
export const interfaceTokens = {
  ink: '#fbf4eb',
  muted: '#d6c9bd',
  accent: '#ecc59e',
  disabled: '#a3978c',
  surface: 'rgba(26, 23, 26, .5)',
  panel: 'rgba(31, 27, 30, .96)',
  overlay: 'rgba(20, 17, 20, .72)',
  glow: '251, 198, 139',
  font: 'Segoe UI, Arial, sans-serif',
  radius: 14,
} as const;

// Keep small captions readable when the fitted game shrinks. Geometry remains in
// scene units; measuring and drawing use the same effective font size.
let viewportScale = 1;
export function setUiViewport(width: number): void { viewportScale = Math.max(.25, Math.min(1, width / 1672)); }
export function uiSize(size: number): number {
  const minimumPixels = size < 20 ? 13 : size < 36 ? 16 : 25;
  return Math.max(size, Math.min(size * 1.65, minimumPixels / viewportScale));
}
export function uiFont(size: number, display = false): string {
  return `${uiSize(size)}px ${display ? 'Georgia, Times New Roman, serif' : interfaceTokens.font}`;
}

export function uiText(c: CanvasRenderingContext2D, label: string, x: number, y: number, size = 24,
  color: string = interfaceTokens.ink, align: CanvasTextAlign = 'left', display = false, shadow = false): void {
  c.save();
  c.font = uiFont(size, display);
  c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic';
  if (shadow) { c.shadowColor = 'rgba(0,0,0,.65)'; c.shadowBlur = 7; c.shadowOffsetY = 2; }
  c.fillText(label, x, y); c.restore();
}

export function uiEllipsis(c: CanvasRenderingContext2D, label: string, width: number, size: number): string {
  c.save(); c.font = uiFont(size);
  if (c.measureText(label).width <= width) { c.restore(); return label; }
  let result = label;
  while (result && c.measureText(result + '\u2026').width > width) result = result.slice(0, -1);
  c.restore(); return result.trimEnd() + '\u2026';
}

/** Wrap once from the full caption so revealing a word cannot move text already on screen. */
export function uiLineLayout(c: CanvasRenderingContext2D, label: string, width: number, size = 24) {
  c.save(); c.font = uiFont(size);
  const rows: { text: string; start: number }[] = [];
  let start = 0, end = 0;
  for (const word of label.matchAll(/\S+/gu)) {
    const nextEnd = word.index + word[0].length;
    if (end === 0) start = word.index;
    if (end > start && c.measureText(label.slice(start, nextEnd)).width > width) {
      rows.push({ text: label.slice(start, end), start: Array.from(label.slice(0, start)).length });
      start = word.index;
    }
    end = nextEnd;
  }
  if (end > start) rows.push({ text: label.slice(start, end), start: Array.from(label.slice(0, start)).length });
  c.restore(); return rows;
}

export function uiLines(c: CanvasRenderingContext2D, label: string, width: number, size = 24): string[] {
  return uiLineLayout(c, label, width, size).map(row => row.text);
}

export type UiScrim = { y: number; height: number; top: number; bottom: number };
const scrimColor = (opacity: number) => `rgba(20,17,20,${opacity})`;

export function uiFade(c: CanvasRenderingContext2D, scrim: UiScrim): void {
  const fade = c.createLinearGradient(0, scrim.y, 0, scrim.y + scrim.height);
  fade.addColorStop(0, scrimColor(scrim.top)); fade.addColorStop(1, scrimColor(scrim.bottom));
  c.fillStyle = fade; c.fillRect(0, scrim.y, 1672, scrim.height);
}

// Both leads use the same strip of five full portrait expressions.
export function uiPortrait(c: CanvasRenderingContext2D, image: HTMLImageElement, expression: number,
  x: number, y: number, scale = 1): void {
  c.drawImage(image, expression * 82, 0, 82, 91, x, y, 82 * scale, 91 * scale);
}

export function uiImage(c: CanvasRenderingContext2D, image: HTMLImageElement, rect: Rect): void {
  const scale = Math.min(rect.w / image.width, rect.h / image.height);
  const width = image.width * scale, height = image.height * scale;
  c.drawImage(image, rect.x + (rect.w - width) / 2, rect.y + (rect.h - height) / 2, width, height);
}
