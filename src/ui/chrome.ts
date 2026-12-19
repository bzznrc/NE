import type { Rect } from '../core/types';
import { interfaceTokens as theme, uiEllipsis, uiSize, uiText } from './tokens';

export const chromeEdge = 32;
export const chromeGap = 12;

type ButtonVariant = 'quiet' | 'primary' | 'activity' | 'selected' | 'disabled';
type Icon = 'chat' | 'book' | 'replay' | 'previous' | 'next' | 'music' | 'music-muted';

const fills: Record<ButtonVariant, string> = {
  quiet: theme.surface,
  primary: 'rgba(136, 94, 64, .75)',
  activity: theme.surface,
  selected: theme.selection,
  disabled: 'rgba(26, 23, 26, .3)',
};

export function uiSurface(c: CanvasRenderingContext2D, rect: Rect, fill: string): void {
  c.save();
  c.beginPath(); c.roundRect(rect.x, rect.y, rect.w, rect.h, theme.radius);
  c.fillStyle = fill; c.fill();
  c.restore();
}

function buttonSurface(c: CanvasRenderingContext2D, rect: Rect, variant: ButtonVariant): void {
  uiSurface(c, rect, fills[variant]);
  if (variant !== 'activity') return;
  const light = c.createLinearGradient(0, rect.y, 0, rect.y + rect.h);
  light.addColorStop(0, `rgba(${theme.glow}, .58)`);
  light.addColorStop(.15, `rgba(${theme.glow}, .33)`);
  light.addColorStop(.54, `rgba(${theme.glow}, .06)`);
  light.addColorStop(.76, `rgba(${theme.glow}, 0)`);
  light.addColorStop(1, `rgba(${theme.glow}, .19)`);
  c.save(); c.beginPath(); c.roundRect(rect.x, rect.y, rect.w, rect.h, theme.radius);
  c.fillStyle = light; c.fill(); c.restore();
}

export function uiButton(c: CanvasRenderingContext2D, rect: Rect, label: string,
  variant: ButtonVariant = 'quiet', size = 23): void {
  buttonSurface(c, rect, variant);
  uiText(c, uiEllipsis(c, label, rect.w - chromeGap * 2, size),
    rect.x + rect.w / 2, rect.y + rect.h / 2 + uiSize(size) * .33,
    size, variant === 'disabled' ? theme.disabled : theme.ink, 'center', false, true);
}

export function uiIconButton(c: CanvasRenderingContext2D, rect: Rect, icon: Icon, enabled = true): void {
  if (icon === 'chat') uiSurface(c, rect, theme.overlay);
  else buttonSurface(c, rect, enabled ? 'quiet' : 'disabled');
  const x = rect.x + rect.w / 2, y = rect.y + rect.h / 2;
  const scale = uiSize(25) / 25;
  c.save(); c.translate(x, y); c.scale(scale, scale);
  c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = 2.5;
  c.strokeStyle = enabled ? theme.ink : theme.disabled;
  c.beginPath();
  if (icon === 'previous' || icon === 'next') {
    const side = icon === 'next' ? 1 : -1;
    c.moveTo(-side * 4, -8); c.lineTo(side * 4, 0); c.lineTo(-side * 4, 8);
  } else if (icon === 'chat') {
    c.moveTo(-7, 7); c.lineTo(-7, 12); c.lineTo(0, 7); c.lineTo(7, 7);
    c.quadraticCurveTo(14, 7, 14, 0); c.lineTo(14, -3);
    c.quadraticCurveTo(14, -10, 7, -10); c.lineTo(-7, -10);
    c.quadraticCurveTo(-14, -10, -14, -3); c.lineTo(-14, 0);
    c.quadraticCurveTo(-14, 7, -7, 7);
    for (const dx of [-6, 0, 6]) {
      c.moveTo(dx, -1.5); c.lineTo(dx, -1);
    }
  } else if (icon === 'book') {
    c.moveTo(0, -8);
    c.quadraticCurveTo(-6, -12, -13, -10); c.lineTo(-13, 9);
    c.quadraticCurveTo(-6, 7, 0, 11);
    c.quadraticCurveTo(6, 7, 13, 9); c.lineTo(13, -10);
    c.quadraticCurveTo(6, -12, 0, -8);
    c.lineTo(0, 11);
  } else if (icon === 'replay') {
    c.arc(0, 0, 10, -Math.PI * .84, Math.PI * .9);
    c.moveTo(-11, -11); c.lineTo(-11, -4.8); c.lineTo(-5, -4.8);
  } else {
    c.moveTo(2, 6); c.lineTo(2, -11); c.quadraticCurveTo(7, -7, 11, -7);
    c.moveTo(2, 6); c.bezierCurveTo(2, 11, -8, 12, -8, 8);
    c.bezierCurveTo(-8, 4, 2, 2, 2, 6);
    if (icon === 'music-muted') {
      c.moveTo(-11, -11); c.lineTo(11, 11);
    }
  }
  c.stroke(); c.restore();
}
