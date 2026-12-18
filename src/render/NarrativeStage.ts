import type { Game } from '../core/Game';
import type { Actor, Assets } from '../core/types';
import { actorScale } from '../actors/Actor';
import { drawRegisteredPose, storyPose } from '../actors/supportingArt';
import { PROTAGONIST_HEIGHT } from '../actors/castProportions';
import { REFERENCE_BODY_HEIGHT } from '../systems/SceneScale';
import { uiLineLayout, uiText, uiSize, interfaceTokens as theme } from '../ui/tokens';

type Context = CanvasRenderingContext2D;
const centre = 836;
const unit = (value: number) => Math.min(1, Math.max(0, value));

/** Keep the two callers in the same seats across line changes. Only the
 * incoming call starts with one person. Windsor retains its street view. */
export function drawCall(c: Context, assets: Assets, g: Game) {
  const call = g.interlude, line = g.line;
  c.save();
  c.imageSmoothingEnabled = false;
  if (call) {
    c.fillStyle = '#08090b';
    c.fillRect(0, 0, 1672, 941);
    if (call.broadcast) {
      c.globalAlpha = unit(Math.min(call.beatMs, call.remainingMs) / 320);
      // The speaker is a still. The stress belongs to the subtitle.
      c.drawImage(assets.cutaways, 0, 256, 384, 256, centre - 192, 248, 384, 256);
      const credit = [call.options?.broadcast_speaker, call.options?.broadcast_date].join('   ·   ');
      uiText(c, credit, centre, 568, 20, theme.accent, 'center');
      const word = 'congiunti';
      const emphasis = call.broadcast.indexOf(word);
      if (emphasis >= 0 && call.beatMs > 1450 && call.beatMs < 3500) {
        const pulse = Math.sin(Math.PI * unit((call.beatMs - 1450) / 460));
        uiText(c, call.broadcast.slice(0, emphasis).trim(), centre, 638, 30, theme.ink, 'center');
        uiText(c, call.broadcast.slice(emphasis).toUpperCase(), centre, 703, 35 + 5 * pulse, theme.accent, 'center');
      } else uiText(c, call.broadcast, centre, 638, 30, theme.ink, 'center');
    } else if (call.action === 'black-screen' || call.action === 'transition') {
      c.globalAlpha = unit(Math.min(call.beatMs, call.remainingMs) / 380);
      uiText(c, call.display, centre, 482, 34, theme.ink, 'center', true);
    } else {
      const incoming = call.action === 'phone-vibrate';
      const answer = call.action === 'answer-phone';
      const release = call.source.id === 'uniqlo-call';
      if (incoming) {
        c.globalAlpha = call.phoneOpacity;
        uiText(c, call.display, centre, 615, 27, theme.accent, 'center');
      }
      const shake = incoming ? Math.sin(call.beatMs * .072) * 3 : 0;
      const progress = answer ? unit(call.beatMs / 550) : incoming ? 0 : 1;
      const moment = call.beatIndex - (call.remainingMs > 0 ? 1 : 0);
      if (progress) portrait(0, centre - 134, 517, 240, progress, release && moment >= 5);
      portrait(1, centre + 134 * progress + shake, 517, 240, 1, release && moment >= 6);
      if (line) {
        uiText(c, [line.speaker, line.delivery].filter(Boolean).join('   ·   '), centre, 588, 22, theme.accent, 'center');
        const size = release && call.beatIndex >= 5 ? 34 : 30;
        uiLineLayout(c, line.text, 1140, size).forEach(({ text, start }, i) => {
          const shown = Array.from(text).slice(0, Math.max(0, Math.floor(g.state.revealed) - start)).join('');
          uiText(c, shown, centre, 656 + i * uiSize(size) * 1.32, size, theme.ink, 'center');
        });
      }
    }
  } else {
    const fade = c.createLinearGradient(0, 445, 0, 815);
    fade.addColorStop(0, 'rgba(23,16,24,0)'); fade.addColorStop(1, 'rgba(23,16,24,.82)');
    c.fillStyle = fade; c.fillRect(0, 445, 1672, 495);
    if (g.scriptPresentation.reactionPortrait) c.drawImage(assets.nurFacepalm, 106, 562, 158, 158);
    else portrait(0, 185, 720, 167, 1, false);
    portrait(1, 362, 720, 167, 1, false);
  }
  c.restore();

  function portrait(index: number, x: number, base: number, size: number, opacity: number, smile: boolean) {
    const active = !line || line.speaker === (index ? 'Enrico' : 'Nur');
    c.save();
    c.globalAlpha *= opacity * (active ? 1 : .68);
    c.drawImage(assets.cutaways, (index + (smile ? 2 : 0)) * 256, 0, 256, 256,
      Math.round(x - size / 2), base - size - (active ? 4 : 0), size, size);
    c.restore();
  }
}

const grades: Record<string, string> = {
  'date-0': '#fa803120', 'date-1': '#21225155', 'date-2': '#cc4e711f', 'date-3': '#15213657',
  interview: '#ffcb7010', waiting: '#38436026', rejection: '#14193655', applications: '#30224445',
};

export function drawAtmosphere(c: Context, g: Game) {
  const grade = grades[g.scriptPresentation.tableau ?? ''];
  if (grade) { c.fillStyle = grade; c.fillRect(0, 0, 1672, 941); }
}

export function drawPassage(c: Context, assets: Assets, g: Game) {
  const { passage, photo } = g.scriptPresentation;
  c.save();
  if (photo) {
    const image = assets[photo.id], t = photo.elapsedMs;
    c.globalAlpha = unit(Math.min(t, 3400 - t) / 470);
    c.fillStyle = '#08090b'; c.fillRect(0, 0, 1672, 941);
    const scale = Math.min(1480 / image.width, 760 / image.height);
    c.imageSmoothingEnabled = true;
    c.drawImage(image, centre - image.width * scale / 2, 436 - image.height * scale / 2,
      image.width * scale, image.height * scale);
    if (photo.year) uiText(c, photo.year, centre, 873, 26, theme.ink, 'center');
    if (g.location.id === 'vonder-common' && t < 300) {
      c.globalAlpha = .68 * (1 - t / 300); c.fillStyle = '#fffceb'; c.fillRect(0, 0, 1672, 941);
    }
  } else if (passage && passage.kind !== 'montage') {
    const out = passage.kind === 'ending' ? 1400 : 880;
    const remaining = passage.durationMs - passage.elapsedMs;
    c.globalAlpha = unit(Math.min((out + 750 - remaining) / out, remaining / 650));
    c.fillStyle = '#060609'; c.fillRect(0, 0, 1672, 941);
  }
  c.restore();
}

export const storyFrames = Array.from({ length: 20 }, (_, i) => storyPose(i).frames[0]);
export function drawStoryActor(c: Context, assets: Assets, g: Game, actor: Actor) {
  const { tableau, pointing } = g.scriptPresentation, nur = actor.id === 'nur';
  let index: number;
  if (g.supporting.lastCue === 'cover-ears') index = nur ? 12 : 13;
  else if (pointing && !nur) index = 16;
  else if (nur && (tableau === 'waiting' || tableau === 'check-phone')) index = 17;
  else return false;
  const frame = storyFrames[index];
  const scale = actorScale(actor) * PROTAGONIST_HEIGHT[nur ? 'nur' : 'enrico'] / REFERENCE_BODY_HEIGHT;
  drawRegisteredPose(c, assets.storyPoses, frame, actor, frame.pins.feet!, scale, actor.direction === 'right' ? 1 : -1);
  return true;
}

export function drawPartyCostume(c: Context, actor: Actor) {
  const s = actorScale(actor);
  c.save();
  c.translate(actor.x, actor.y);
  c.scale(s * (actor.direction === 'right' ? 1 : -1), s);
  if (actor.id === 'enrico') {
    c.translate(-3, -216);
    c.rotate(.1);
    c.fillStyle = '#713c22'; c.fillRect(-21, -11, 42, 15);
    c.fillStyle = '#eaa43e'; c.fillRect(-20, -12, 40, 13);
    c.fillStyle = '#ffe494';
    for (const x of [-18, 0, 18]) {
      c.fillRect(x - 3, -21, 6, 12); c.fillRect(x - 5, -24, 10, 5);
    }
    c.fillRect(-20, -4, 40, 3);
    c.fillStyle = '#b23849'; c.fillRect(-3, -12, 6, 6);
  } else {
    // Host's ribbon and gold rosette.
    c.fillStyle = '#963449'; c.fillRect(-10, -118, 10, 20);
    c.fillStyle = '#f4b859'; c.fillRect(-13, -124, 16, 11); c.fillRect(-10, -127, 10, 17);
    c.fillStyle = '#fff3ba'; c.fillRect(-8, -122, 6, 7);
  }
  c.restore();
}

export function drawKitchen(c: Context, assets: Assets, game: Game) {
  const home = game.location.id === 'amsterdam-apartment';
  const oven = game.scriptPresentation.tableau === 'oven';
  c.save();
  c.imageSmoothingEnabled = false;
  if (home) {
    for (const [x, y, w, h] of [[548, 631, 116, 87], [628, 650, 102, 75], [556, 546, 92, 83]]) {
      c.fillStyle = '#724533'; c.fillRect(x - 2, y - 2, w + 4, h + 4);
      c.fillStyle = '#bf8558'; c.fillRect(x, y, w, h);
      c.fillStyle = '#99603f'; c.fillRect(x, y, w * .3, h);
      c.fillStyle = '#e0b680'; c.fillRect(x + w * .55, y, 14, 26); c.fillRect(x, y, w, 5);
      c.fillStyle = '#f8dbaf'; c.fillRect(x + w - 33, y + 34, 24, 16);
    }
  }
  const cookerX = home ? 1575 : 279, y = home ? 585 : 478;
  c.drawImage(assets.cutaways, 384, 320, 192, 192, cookerX, y - 71, 72, 72);
  if (oven) {
    c.fillStyle = '#da6e285a'; c.fillRect(144, 406, 125, 48);
    c.fillStyle = '#5c3428'; c.fillRect(157, 432, 99, 10);
    for (let i = 0; i < 10; i++) {
      c.fillStyle = ['#fa9e43', '#a8a948', '#c35526'][i % 3];
      c.fillRect(160 + i * 9, 426 - i % 3 * 3, 10, 9);
    }
  } else c.drawImage(assets.cutaways, 576, 320, 192, 192, home ? 1330 : 437, home ? 420 : 378, 88, 88);
  if (game.state.sequence === 'home-routine') {
    for (let i = 0; i < 3; i++) {
      const t = (game.state.elapsed * .65 + i / 3) % 1;
      c.globalAlpha = .55 * (1 - t); c.fillStyle = '#fff9e9';
      c.fillRect(cookerX + 28 + Math.sin(9 * t) * 7, y - 66 - t * 38, 6, 12);
    }
  }
  c.restore();
}
