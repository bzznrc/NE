import type { Point, Rect } from '../core/types';

/** Shared type, color and drawing primitives in the 1672 × 941 design space. */
export const interfaceTokens = {
  ink: '#f8f1e7',
  muted: '#d5c7b8',
  accent: '#e4b78c',
  panel: 'rgba(35, 30, 32, .94)',
  border: 'rgba(241, 216, 191, .28)',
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

export type MarkerKind = 'circle' | 'activity' | '<' | '>';

/** One visible language for observations, optional activities and travel. */
export function uiMarker(c: CanvasRenderingContext2D, point: Point, kind: MarkerKind, selected = false, enabled = true): void {
  if (kind === '<' || kind === '>') {
    c.save(); c.font = uiFont(64); c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.strokeStyle = 'rgba(24,22,25,.8)'; c.lineWidth = 4; c.lineJoin = 'round';
    const y = point.y + uiSize(64) * .31;
    c.strokeText(kind, point.x, y);
    c.fillStyle = enabled ? '#ffffff' : '#bcb1a2'; c.fillText(kind, point.x, y); c.restore();
    return;
  }
  const radius = selected ? 12 : 10;
  c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 4;
  c.strokeStyle = '#ffffff'; c.lineWidth = 2;
  c.beginPath(); c.arc(point.x, point.y, radius, 0, Math.PI * 2);
  c.strokeStyle = 'rgba(26,24,27,.8)'; c.lineWidth = 6; c.stroke();
  c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.stroke();
  if (kind === 'activity') {
    c.fillStyle = '#ffffff';
    c.beginPath(); c.arc(point.x, point.y, 3.5, 0, Math.PI * 2); c.fill();
  }
  c.restore();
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

/** Links have generous hit areas but no surrounding boxes. */
export function uiLink(c: CanvasRenderingContext2D, rect: Rect, label: string, enabled = true, selected = false, size = 23): void {
  const color = enabled ? interfaceTokens.ink : interfaceTokens.muted;
  uiText(c, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + uiSize(size) * .33, size, color, 'center', false, true);
  if (selected && enabled) {
    c.save(); c.font = uiFont(size);
    const half = c.measureText(label).width / 2;
    c.strokeStyle = interfaceTokens.accent; c.lineWidth = 1;
    c.beginPath(); c.moveTo(rect.x + rect.w / 2 - half, rect.y + rect.h - 4); c.lineTo(rect.x + rect.w / 2 + half, rect.y + rect.h - 4); c.stroke(); c.restore();
  }
}

export function uiFade(c: CanvasRenderingContext2D, rect: Rect, top: number, bottom: number): void {
  const fade = c.createLinearGradient(0, rect.y, 0, rect.y + rect.h);
  fade.addColorStop(0, `rgba(18,18,20,${top})`); fade.addColorStop(1, `rgba(18,18,20,${bottom})`);
  c.fillStyle = fade; c.fillRect(rect.x, rect.y, rect.w, rect.h);
}

export function uiImage(c: CanvasRenderingContext2D, image: HTMLImageElement, rect: Rect): void {
  const scale = Math.min(rect.w / image.width, rect.h / image.height);
  const width = image.width * scale, height = image.height * scale;
  c.drawImage(image, rect.x + (rect.w - width) / 2, rect.y + (rect.h - height) / 2, width, height);
}
