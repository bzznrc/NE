import { CHARACTER_ART, spriteFrame } from '../actors/Actor';
import { drawCharacter, type Outfit } from '../actors/CharacterAppearance';
import type { PlatformSessionSnapshot } from '../activities/PlatformSession';
import { VonderPlatformer, vonderCharacterScale, vonderControls, type PlatformerSnapshot,
  type PlatformPlayer, type PlatformSurface } from '../activities/VonderPlatformer';
import type { Assets, Rect } from '../core/types';
import { chromeGap, uiSurface } from '../ui/chrome';
import { playerColors as castColors, touchPlatformer } from '../ui/ActivityInterface';
import { interfaceTokens as theme, uiLines, uiSize, uiText } from '../ui/tokens';

const television: Rect = touchPlatformer
  ? { x: 286, y: 140, w: 1100, h: 616 }
  : { x: 216, y: 144, w: 1240, h: 694 };
export const VONDER_SCREEN = { x: 1433, y: 416, w: 196, h: 170, rightTop: 5, leftBottom: 141 };
const metal = { dark: '#293842', seam: '#394d55', rim: '#93aeb3', shadow: '#192a33' } as const;
const brass = { dim: '#756553', light: '#ffcb82', live: '#b3d9ac' } as const;

const skyline = [
  [0, 112, 338], [118, 59, 304], [181, 108, 330], [294, 74, 364],
  [377, 97, 305], [480, 109, 346], [595, 86, 312], [689, 85, 349],
  [781, 102, 287], [890, 110, 329],
] as const;

function rooftops(c: CanvasRenderingContext2D, width: number, height: number): void {
  const sky = c.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#243949');
  sky.addColorStop(.58, '#557581');
  sky.addColorStop(1, '#a18c79');
  c.fillStyle = sky; c.fillRect(0, 0, width, height);
  c.fillStyle = '#d9b78e';
  c.fillRect(720, 144, 82, 48); c.fillRect(728, 136, 66, 64); c.fillRect(741, 130, 40, 76);
  for (const [x, w, top] of skyline) {
    c.fillStyle = '#4c6874';
    c.fillRect(x, top, w, height - top);
    c.fillRect(x + 12, top - 8, w - 24, 9);
    c.fillStyle = '#526e77';
    for (let window = x + 12; window < x + w - 8; window += 16) {
      c.fillRect(window, top + 16, 5, 9);
      c.fillRect(window, top + 35, 5, 9);
    }
  }
  c.fillStyle = '#283b47';
  c.fillRect(661, 519, 46, height - 519);
}

function surface(c: CanvasRenderingContext2D, p: PlatformSurface): void {
  const movable = p.kind === 'lift';
  c.fillStyle = metal.dark; c.fillRect(p.x, p.y, p.width, p.height);
  c.fillStyle = metal.shadow; c.fillRect(p.x, p.y + p.height - 4, p.width, 4);
  c.fillStyle = movable ? brass.light : metal.rim; c.fillRect(p.x, p.y, p.width, 4);
  c.fillStyle = metal.seam;
  for (let x = p.x + 12; x < p.x + p.width - 6; x += 24) c.fillRect(x, p.y + 9, 4, 3);
  if (movable) return;
  const exposedEdge = p.kind === 'exit' ? p.x : p.x + p.width - 22;
  c.fillStyle = brass.light;
  for (let x = exposedEdge + 2; x < exposedEdge + 20; x += 6) c.fillRect(x, p.y + 1, 3, 3);
  c.fillStyle = metal.seam;
  for (let y = p.y + 30; y < p.y + p.height; y += 25) c.fillRect(p.x + 3, y, p.width - 6, 2);
}

function liftMechanism(c: CanvasRenderingContext2D, s: PlatformerSnapshot, carriage: PlatformSurface, bottom: number): void {
  const { x, width } = carriage, top = s.switch.y;
  const live = s.switch.active ? brass.live : brass.dim;
  // The trace connects the actual switch and lift anchor, with the rail behind
  // their moving platform and a light carried on its front face.
  c.fillStyle = metal.shadow;
  c.fillRect(x + 4, top - 8, width - 8, 8);
  for (const rail of [x + 9, x + width - 13]) {
    c.fillStyle = metal.shadow; c.fillRect(rail, top, 5, bottom - top + 4);
    c.fillStyle = live; c.fillRect(rail + 2, top, 1, bottom - top + 4);
  }
  c.fillStyle = metal.shadow;
  c.fillRect(x + width - 7, top - 6, s.switch.x - x - width + 7, 4);
  c.fillStyle = live;
  c.fillRect(x + width - 7, top - 5, s.switch.x - x - width + 7, 2);
}

function pressureSwitch(c: CanvasRenderingContext2D, p: PlatformerSnapshot['switch']): void {
  c.fillStyle = metal.shadow; c.fillRect(p.x - 19, p.y - 6, 38, 6);
  c.fillStyle = p.active ? brass.live : brass.light;
  c.fillRect(p.x - 15, p.y - (p.active ? 8 : 13), 30, p.active ? 3 : 7);
  c.fillRect(p.x - 10, p.y - 23, 3, 3);
  c.fillRect(p.x + 7, p.y - 23, 3, 3);
}

function exitGate(c: CanvasRenderingContext2D, s: PlatformerSnapshot): void {
  const door = s.exit, top = door.y - door.height;
  const arrived = s.players.filter(p => p.atExit).length;
  c.fillStyle = metal.shadow;
  c.fillRect(door.x - 3, top + 5, door.width + 6, door.height - 5);
  c.fillRect(door.x + 1, top, door.width - 2, 6);
  c.fillStyle = arrived ? '#d9b88c' : '#40525b'; c.fillRect(door.x + 5, top + 11, door.width - 10, door.height - 11);
  s.players.forEach((p, index) => {
    const side = index ? 1 : -1;
    const middle = door.x + door.width / 2;
    const shutter = p.atExit ? 8 : (door.width - 10) / 2 - 1;
    c.fillStyle = '#263d46';
    c.fillRect(side < 0 ? door.x + 5 : door.x + door.width - shutter - 5, top + 11, shutter, door.height - 11);
    const x = middle + side * 13, y = top + 4;
    c.strokeStyle = castColors[p.id]; c.lineWidth = 1.5; c.strokeRect(x - 5, y - 4, 10, 8);
    if (p.atExit) { c.fillStyle = castColors[p.id]; c.fillRect(x - 3, y - 2, 6, 4); }
  });
}

function landingDust(c: CanvasRenderingContext2D, p: PlatformPlayer, elapsedMs: number): void {
  if (!p.landing) return;
  const age = (elapsedMs - p.landing.atMs) / 280;
  if (age >= 1) return;
  c.save();
  c.globalAlpha = (1 - age) * .65;
  c.fillStyle = castColors[p.id];
  for (const side of [-1, 1]) {
    c.fillRect(Math.round(p.landing.x + side * (11 + age * 12)), Math.round(p.landing.y - 3 - age * 3), 4, 2);
    c.fillRect(Math.round(p.landing.x + side * (16 + age * 12)), Math.round(p.landing.y - 5 - age * 7), 2, 2);
  }
  c.restore();
}

function avatar(c: CanvasRenderingContext2D, assets: Assets, outfit: Outfit, p: PlatformPlayer): void {
  const running = Math.abs(p.vx) > 4;
  const strides = p.grounded ? p.walkDistance : CHARACTER_ART.distancePerFrame * (p.vy < 0 ? 2 : 6);
  const frame = spriteFrame({ pose: 'idle', moving: p.grounded ? running : true, walkDistance: strides }).col;
  const onPlatform = p.grounded && p.standingOn === null;
  if (onPlatform) {
    c.fillStyle = metal.shadow;
    c.fillRect(Math.round(p.x) - 13, Math.round(p.y) - 2, 26, 4);
    c.fillStyle = castColors[p.id];
    c.fillRect(Math.round(p.x) - 8, Math.round(p.y) + 1, 16, 2);
  }
  drawCharacter(c, assets, { who: p.id, outfit, frame, x: p.x, y: p.y, scale: vonderCharacterScale, direction: p.direction });
  if (!onPlatform) {
    c.fillStyle = castColors[p.id];
    c.fillRect(Math.round(p.x) - 1, Math.round(p.y - p.height) - 8, 3, 4);
  }
}

function objective(state: PlatformSessionSnapshot, s: PlatformerSnapshot): string {
  if (state.failed) return s.checkpoint ? 'Back to the ledge together' : 'Back to the start together';
  if (state.phase === 'complete') return 'Both at the exit';
  const waiting = s.players.findIndex(p => p.atExit);
  if (waiting >= 0) return `Waiting for ${vonderControls[1 - waiting].name} at the exit`;
  if (s.checkpoint) return 'Jump the gap and meet at the exit';
  if (s.switch.active) return 'Bring your partner up on the lift';
  if (s.players.some(p => p.y === s.switch.y && p.grounded)) return 'Step on the switch to raise the lift';
  if (s.players.some(p => p.standingOn !== null)) return 'Jump up to the ledge';
  return 'Jump onto your partner first';
}

function board(c: CanvasRenderingContext2D, assets: Assets, outfit: Outfit, s: PlatformerSnapshot, elapsedMs: number): void {
  rooftops(c, s.width, s.height);
  const carriage = s.platforms.find(p => p.kind === 'lift')!;
  const ground = s.platforms.find(p => p.kind === 'ground')!;
  liftMechanism(c, s, carriage, ground.y);
  for (const platform of s.platforms) surface(c, platform);
  c.fillStyle = s.switch.active ? brass.live : brass.dim;
  c.fillRect(carriage.x + carriage.width / 2 - 4, carriage.y + 8, 8, 3);
  pressureSwitch(c, s.switch);
  exitGate(c, s);
  for (const p of s.players) landingDust(c, p, elapsedMs);
  const [nur, enrico] = s.players;
  const stacked = nur.standingOn === 1 ? [enrico, nur] : [nur, enrico];
  for (const p of stacked) avatar(c, assets, outfit, p);
}

/** Fit the opening or the actual final view into the painted TV bezel. */
export function createVonderTelevision(assets: Assets, outfit: Outfit, finished?: PlatformSessionSnapshot): HTMLCanvasElement {
  const screen = VONDER_SCREEN;
  const s = finished ?? new VonderPlatformer().snapshot();
  const level = document.createElement('canvas');
  level.width = screen.w; level.height = Math.round(screen.w * s.height / s.width);
  const game = level.getContext('2d')!;
  game.scale(level.width / s.width, level.height / s.height);
  game.imageSmoothingEnabled = false;
  board(game, assets, outfit, s, finished?.elapsedMs ?? 0);

  const preview = document.createElement('canvas');
  preview.width = screen.w; preview.height = screen.h;
  const c = preview.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  // Fit each column between the screen's sloping edges. The painted bezel
  // stays visible, and the same part of the level reaches both lower corners.
  for (let x = 0; x < screen.w; x++) {
    const across = (x + .5) / screen.w;
    const top = Math.round(screen.rightTop * across);
    const bottom = Math.round(screen.leftBottom + (screen.h - screen.leftBottom) * across);
    c.drawImage(level, x, 0, 1, level.height, x, top, 1, bottom - top);
  }
  c.globalCompositeOperation = 'source-atop';
  const sheen = c.createLinearGradient(0, 0, screen.w, screen.h);
  sheen.addColorStop(0, 'rgba(255,215,179,.16)');
  sheen.addColorStop(.52, 'rgba(255,215,179,.035)');
  sheen.addColorStop(1, 'rgba(36,24,33,.12)');
  c.fillStyle = sheen; c.fillRect(0, 0, screen.w, screen.h);
  return preview;
}

/** The television level uses the same cast and gait as the room. */
export function drawVonderStage(c: CanvasRenderingContext2D, assets: Assets, outfit: Outfit,
  state: PlatformSessionSnapshot): void {
  const s = state;
  c.save();
  c.fillStyle = theme.overlay; c.fillRect(0, 0, 1672, 941);
  uiSurface(c, { x: television.x - chromeGap, y: television.y - chromeGap,
    w: television.w + 2 * chromeGap, h: television.h + 2 * chromeGap }, theme.panel);
  c.translate(television.x, television.y); c.scale(television.w / s.width, television.h / s.height);
  c.beginPath(); c.rect(0, 0, s.width, s.height); c.clip();
  board(c, assets, outfit, s, state.elapsedMs);
  uiText(c, 'Exit', s.exit.x + s.exit.width / 2, s.exit.y - s.exit.height - 12, 16, theme.ink, 'center', false, true);

  const title = state.phase === 'practice' ? 'It Takes Two' : 'Two players, one exit';
  uiText(c, title, 30, 48, 34, theme.ink, 'left', true);
  const objectiveSize = 21;
  const objectiveLines = uiLines(c, objective(state, s), 590, objectiveSize);
  objectiveLines.forEach((line, index) => {
    uiText(c, line, 30, 83 + index * uiSize(objectiveSize) * 1.18, objectiveSize, theme.ink);
  });
  if (touchPlatformer) { c.restore(); return; }
  uiText(c, 'Move', 840, 35, 16, theme.muted, 'center');
  uiText(c, 'Jump', 950, 35, 16, theme.muted, 'center');
  vonderControls.forEach(({ id, name, moveLegend, jumpLegend }, index) => {
    const y = 69 + 33 * index;
    uiText(c, name, 753, y, 19, castColors[id], 'right');
    uiText(c, moveLegend, 840, y, 21, theme.ink, 'center');
    uiText(c, jumpLegend, 950, y, 21, theme.ink, 'center');
  });
  c.restore();
}
