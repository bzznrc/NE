import type { ActionIcon, Rect } from '../core/types';
import { interfaceTokens as theme, uiEllipsis, uiSize, uiText } from './tokens';

export const chromeEdge = 32;
export const chromeGap = 12;

type ButtonVariant = 'quiet' | 'primary' | 'scene' | 'activity' | 'selected' | 'disabled';
type Icon = ActionIcon | 'stroke-left' | 'stroke-right' | 'jump' | 'move-left' | 'move-right' | 'book' | 'replay' | 'previous' | 'next' | 'music' | 'music-muted';

const fills: Record<ButtonVariant, string> = {
  quiet: theme.surface,
  primary: 'rgba(136, 94, 64, .75)',
  scene: theme.overlay,
  activity: theme.overlay,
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
  c.fillStyle = light; c.fill();
  c.strokeStyle = theme.accent; c.lineWidth = 2.5; c.stroke(); c.restore();
}

export function uiButton(c: CanvasRenderingContext2D, rect: Rect, label: string,
  variant: ButtonVariant = 'quiet', size = 23): void {
  buttonSurface(c, rect, variant);
  uiText(c, uiEllipsis(c, label, rect.w - chromeGap * 2, size),
    rect.x + rect.w / 2, rect.y + rect.h / 2 + uiSize(size) * .33,
    size, variant === 'disabled' ? theme.disabled : theme.ink, 'center', false, true);
}

export function uiIconButton(c: CanvasRenderingContext2D, rect: Rect, icon: Icon, enabled = true,
  variant: 'quiet' | 'scene' | 'activity' = 'quiet'): void {
  buttonSurface(c, rect, enabled ? variant : 'disabled');
  const x = rect.x + rect.w / 2, y = rect.y + rect.h / 2;
  const scale = Math.max(variant === 'quiet' ? 1 : 1.35, uiSize(25) / 25);
  c.save(); c.translate(x, y); c.scale(scale, scale);
  c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = 2.5;
  c.strokeStyle = enabled ? theme.ink : theme.disabled;
  c.beginPath();
  if (icon === 'jump') {
    c.moveTo(0, 14); c.lineTo(0, -14);
    c.moveTo(-12, -2); c.lineTo(0, -14); c.lineTo(12, -2);
  } else if (icon === 'move-left' || icon === 'move-right') {
    const side = icon === 'move-left' ? -1 : 1;
    c.moveTo(-14 * side, 0); c.lineTo(14 * side, 0);
    c.moveTo(2 * side, -12); c.lineTo(14 * side, 0); c.lineTo(2 * side, 12);
  } else if (icon === 'previous' || icon === 'next') {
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
  } else if (icon === 'phone') {
    c.moveTo(-12, -9); c.lineTo(-8, -13); c.lineTo(-2, -7); c.lineTo(-5, -3);
    c.quadraticCurveTo(-3, 2, 3, 5); c.lineTo(7, 2); c.lineTo(13, 8); c.lineTo(9, 12);
    c.quadraticCurveTo(4, 14, -5, 5); c.quadraticCurveTo(-13, -3, -12, -9);
  } else if (icon === 'read') {
    c.moveTo(-9, 9); c.lineTo(-9, -9); c.quadraticCurveTo(-9, -12, -6, -12);
    c.lineTo(9, -12); c.lineTo(9, 6); c.lineTo(-6, 6);
    c.quadraticCurveTo(-12, 9, -6, 12); c.lineTo(9, 12);
    c.moveTo(3, -12); c.lineTo(3, -3); c.lineTo(0, -6); c.lineTo(-3, -3); c.lineTo(-3, -12);
  } else if (icon === 'dinner') {
    c.moveTo(-11, -11); c.lineTo(-11, -3); c.quadraticCurveTo(-7, 2, -3, -3); c.lineTo(-3, -11);
    c.moveTo(-7, -11); c.lineTo(-7, 12);
    c.moveTo(10, 12); c.lineTo(10, -12); c.quadraticCurveTo(4, -10, 4, 2); c.lineTo(10, 2);
  } else if (icon === 'pan') {
    c.moveTo(-14, 2); c.lineTo(6, 2); c.quadraticCurveTo(5, 10, 0, 10);
    c.lineTo(-8, 10); c.quadraticCurveTo(-13, 10, -14, 2);
    c.moveTo(6, 3); c.lineTo(15, -1);
    for (const dx of [-8, -1]) {
      c.moveTo(dx, -3); c.quadraticCurveTo(dx + 2, -5, dx, -7); c.quadraticCurveTo(dx - 2, -9, dx, -11);
    }
  } else if (icon === 'gamepad') {
    c.moveTo(-7, -8); c.lineTo(7, -8);
    c.quadraticCurveTo(13, -8, 14, 7); c.quadraticCurveTo(13, 13, 6, 5);
    c.lineTo(-6, 5); c.quadraticCurveTo(-13, 13, -14, 7); c.quadraticCurveTo(-13, -8, -7, -8);
    c.moveTo(-9, -1); c.lineTo(-3, -1); c.moveTo(-6, -4); c.lineTo(-6, 2);
    c.moveTo(4, 0); c.lineTo(4, .5); c.moveTo(8, -3); c.lineTo(8, -2.5);
  } else if (icon === 'climb') {
    c.moveTo(-14, 10); c.lineTo(-2, -12); c.lineTo(10, 10); c.lineTo(-14, 10);
    c.moveTo(-7, -2); c.lineTo(-3, 1); c.lineTo(2, -4);
    c.moveTo(5, 0); c.lineTo(9, -5); c.lineTo(15, 10); c.lineTo(10, 10);
  } else if (icon === 'stroke-left' || icon === 'stroke-right') {
    // A broad blade, T-grip and waterline. The two blades point outwards.
    c.translate(0, -21 / scale);
    if (icon === 'stroke-right') c.scale(-1, 1);
    c.moveTo(9, -18); c.lineTo(15, -12);
    c.moveTo(12, -15); c.lineTo(-2, -1);
    c.lineTo(-7, 0); c.lineTo(-15, 8); c.lineTo(-9, 14);
    c.lineTo(-1, 6); c.lineTo(-2, -1);
    c.moveTo(-17, 18); c.quadraticCurveTo(-13, 15, -9, 18);
    c.quadraticCurveTo(-5, 21, -1, 18); c.quadraticCurveTo(3, 15, 7, 18);
    c.quadraticCurveTo(11, 21, 15, 18);
  } else if (icon === 'paddle') {
    c.moveTo(-14, 1); c.quadraticCurveTo(0, 5, 14, 1);
    c.quadraticCurveTo(12, 10, 6, 10); c.lineTo(-6, 10); c.quadraticCurveTo(-12, 10, -14, 1);
    c.moveTo(8, -12); c.lineTo(-4, 2); c.moveTo(6, -14); c.lineTo(10, -10);
  } else if (icon === 'surf') {
    c.moveTo(-14, 8); c.quadraticCurveTo(-9, 7, -6, -2); c.quadraticCurveTo(0, -17, 13, -6);
    c.quadraticCurveTo(3, -7, 5, 0); c.quadraticCurveTo(6, 5, 14, 5);
    c.moveTo(-4, 10); c.quadraticCurveTo(-1, 10, 1, 7); c.quadraticCurveTo(4, 11, 12, 11);
  } else if (icon === 'windsurf') {
    c.moveTo(-11, 10); c.lineTo(6, 10); c.quadraticCurveTo(11, 10, 13, 6);
    c.moveTo(-4, 10); c.lineTo(3, -13); c.quadraticCurveTo(-6, -10, -11, 2); c.lineTo(-2, 4);
    c.moveTo(-7, -5); c.lineTo(0, -3);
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
