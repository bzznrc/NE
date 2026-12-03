import type { Point, Rect } from '../core/types';

const panelRgb = '31, 27, 30';

/** Shared type, color and drawing primitives in the 1672 × 941 design space. */
export const interfaceTokens = {
  ink: '#fbf4eb',
  muted: '#d6c9bd',
  accent: '#ecc59e',
  disabled: '#a3978c',
  surface: 'rgba(26, 23, 26, .5)',
  selection: 'rgba(197, 149, 112, .2)',
  panel: `rgba(${panelRgb}, .96)`,
  panelClear: `rgba(${panelRgb}, 0)`,
  overlay: 'rgba(20, 17, 20, .72)',
  hairline: 'rgba(236, 213, 192, .16)',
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

export type MarkerKind = 'choice' | 'activity' | '<' | '>';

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

/** Returns the exact wrapped rows used by both layout and rendering. */
export function uiLines(c: CanvasRenderingContext2D, label: string, width: number, size = 24): string[] {
  c.save(); c.font = uiFont(size);
  const rows: string[] = []; let line = '';
  for (const word of label.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && c.measureText(next).width > width) { rows.push(line); line = word; }
    else line = next;
  }
  if (line) rows.push(line);
  c.restore(); return rows;
}

export function uiWrap(c: CanvasRenderingContext2D, label: string, x: number, y: number, width: number,
  size = 24, lineHeight = 32, color: string = interfaceTokens.ink, maxLines = 3): void {
  const rows = uiLines(c, label, width, size), leading = Math.max(lineHeight, uiSize(size) * 1.24);
  for (let row = 0; row < Math.min(rows.length, maxLines); row++) {
    const text = row === maxLines - 1 ? uiEllipsis(c, rows.slice(row).join(' '), width, size) : rows[row];
    uiText(c, text, x, y + row * leading, size, color);
  }
}

export type UiScrim = { y: number; height: number; top: number; bottom: number };
export const activityScrim: UiScrim = { y: 690, height: 251, top: 0, bottom: .77 };
export const scrimColor = (opacity: number) => `rgba(20,17,20,${opacity})`;

export function uiFade(c: CanvasRenderingContext2D, scrim: UiScrim): void {
  const fade = c.createLinearGradient(0, scrim.y, 0, scrim.y + scrim.height);
  fade.addColorStop(0, scrimColor(scrim.top)); fade.addColorStop(1, scrimColor(scrim.bottom));
  c.fillStyle = fade; c.fillRect(0, scrim.y, 1672, scrim.height);
}

export function uiImage(c: CanvasRenderingContext2D, image: HTMLImageElement, rect: Rect): void {
  const scale = Math.min(rect.w / image.width, rect.h / image.height);
  const width = image.width * scale, height = image.height * scale;
  c.drawImage(image, rect.x + (rect.w - width) / 2, rect.y + (rect.h - height) / 2, width, height);
}
