import type { Game } from '../core/Game';
import type { Actor, Assets } from '../core/types';
import { actorScale } from '../actors/Actor';
import { drawRegisteredPose, storyPose } from '../actors/supportingArt';
import { PROTAGONIST_HEIGHT } from '../actors/castProportions';
import { REFERENCE_BODY_HEIGHT } from '../systems/SceneScale';
import { touchUI, uiLineLayout, uiPortrait, uiText, uiSize, interfaceTokens as theme } from '../ui/tokens';

type Context = CanvasRenderingContext2D;
const centre = 836;
const unit = (value: number) => Math.min(1, Math.max(0, value));

/** Keep the two callers in the same seats across line changes. Only the
 * incoming call starts with one person. Windsor retains its street view. */
export function drawCall(c: Context, assets: Assets, g: Game) {
  const call = g.interlude, line = g.line;
  c.save();
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  if (call) {
    c.fillStyle = '#08090b';
    c.fillRect(0, 0, 1672, 941);
    if (call.action === 'scenery') {
      c.globalAlpha = unit(Math.min(call.beatMs, call.remainingMs) / 320);
      // The speaker is a still. The stress belongs to the subtitle.
      c.drawImage(assets.cutaways, 0, 256, 384, 256, centre - 192, call.broadcast ? 248 : 342, 384, 256);
      if (!call.broadcast) { c.restore(); return; }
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
      if (progress) portrait(0, centre - 134, 517, 240, progress, call.sharedSmile || (release && moment >= 5));
      portrait(1, centre + 134 * progress + shake, 517, 240, 1, call.sharedSmile || (release && moment >= 6));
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
    // Shade the busy shop windows locally, keeping the rest of the street visible.
    c.save(); c.translate(273, 648); c.scale(1.48, 1);
    const shade = c.createRadialGradient(0, 0, 78, 0, 0, 217);
    shade.addColorStop(0, 'rgba(24,16,24,.82)');
    shade.addColorStop(.52, 'rgba(24,16,24,.64)');
    shade.addColorStop(1, 'rgba(24,16,24,0)');
    c.fillStyle = shade; c.fillRect(-217, -217, 434, 434); c.restore();
    if (g.scriptPresentation.reactionPortrait) c.drawImage(assets.nurFacepalm, 106, 562, 158, 158);
    else portrait(0, 185, 720, 167, 1, false);
    portrait(1, 362, 720, 167, 1, false);
  }
  c.restore();

  function portrait(index: number, x: number, base: number, size: number, opacity: number, smile: boolean) {
    const active = !line || line.speaker === (index ? 'Enrico' : 'Nur');
    c.save();
    c.globalAlpha *= opacity * (active ? 1 : call ? .68 : .93);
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

const heart = [
  '  rrr   rrr  ',
  ' rrrrr rrrrr ',
  'rrhhrrrrrrrrr',
  'rhrrrrrrrrrrs',
  'rrrrrrrrrrrrs',
  ' rrrrrrrrrrs ',
  '  rrrrrrrrs  ',
  '   rrrrrss   ',
  '    rrrss    ',
  '     rss     ',
  '      s      ',
];
const heartColors: Record<string, string> = { r: '#ee5058', h: '#ffb9ac', s: '#b92d43' };

function drawClosingPortraits(c: Context, assets: Assets) {
  // Mirror Nur around the heart so the two smiling portraits face each other.
  c.translate(centre, 524);
  c.imageSmoothingEnabled = false;
  uiPortrait(c, assets.enricoPortrait, 1, -220, -91, 2);
  c.save();
  c.scale(-1, 1);
  uiPortrait(c, assets.nurPortrait, 1, -220, -91, 2);
  c.restore();

  const pixel = 4;
  heart.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === ' ') continue;
      c.fillStyle = heartColors[row[x]];
      c.fillRect((x - row.length / 2) * pixel, (y - heart.length / 2) * pixel, pixel, pixel);
    }
  });
}

export function drawPassage(c: Context, assets: Assets, g: Game) {
  const { passage, photo } = g.scriptPresentation;
  c.save();
  if (photo) {
    const image = assets[photo.id];
    // Keep a trace of the place where the memory began around the print.
    const shade = c.createRadialGradient(centre, 430, 280, centre, 430, 940);
    shade.addColorStop(0, 'rgba(24,18,19,.68)');
    shade.addColorStop(1, 'rgba(12,10,14,.95)');
    c.fillStyle = shade; c.fillRect(0, 0, 1672, 941);
    const height = photo.year ? 768 : 818;
    // The party already reaches the left edge. Leave out just the strip of
    // empty wall on the right so the friends sit at the centre of the print.
    const sourceWidth = photo.id === 'vonder-group' ? Math.round(image.width * .965) : image.width;
    // Keep wide prints below the larger tablet controls.
    const scale = Math.min((touchUI ? 1160 : 1280) / sourceWidth, height / image.height);
    const w = sourceWidth * scale, h = image.height * scale;
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    const x = centre - w / 2, y = (photo.year ? 432 : 459) - h / 2;
    c.save();
    c.shadowColor = 'rgba(0,0,0,.58)'; c.shadowBlur = 32; c.shadowOffsetY = 10;
    c.fillStyle = theme.ink;
    c.fillRect(x - 6, y - 6, w + 12, h + 12);
    c.restore();
    c.drawImage(image, 0, 0, sourceWidth, image.height, x, y, w, h);
    if (photo.year) uiText(c, photo.year, centre, 877, 28, theme.ink, 'center', true, true);
    if (photo.count > 1) {
      for (let i = 0; i < photo.count; i++) {
        c.fillStyle = photo.index === i ? theme.accent : 'rgba(255,244,235,.42)';
        c.beginPath(); c.arc(centre + (i - (photo.count - 1) / 2) * 25, 906, 5, 0, 2 * Math.PI); c.fill();
      }
    }
  } else if (passage?.kind === 'ending') {
    const elapsed = passage.elapsedMs - passage.holdMs;
    const ease = (t: number) => t * t * (3 - 2 * t);
    c.globalAlpha = ease(unit(elapsed / 1400));
    const shade = c.createRadialGradient(centre, 470, 0, centre, 470, 945);
    shade.addColorStop(0, '#1f171c');
    shade.addColorStop(1, '#08070b');
    c.fillStyle = shade; c.fillRect(0, 0, 1672, 941);
    if (elapsed > 1400) {
      c.globalAlpha = ease(unit((elapsed - 1400) / 1000));
      uiText(c, passage.title, centre, 388, 72, theme.ink, 'center', true, true);
      c.globalAlpha = ease(unit((elapsed - 1740) / 660));
      drawClosingPortraits(c, assets);
    }
  } else if (passage?.kind === 'hanoi') {
    const out = 880;
    const remaining = passage.durationMs - passage.elapsedMs;
    c.globalAlpha = unit(Math.min((out + 750 - remaining) / out, remaining / 650));
    c.fillStyle = '#060609'; c.fillRect(0, 0, 1672, 941);
  }
  c.restore();
}

export const storyFrames = Array.from({ length: 30 }, (_, i) => storyPose(i).frames[0]);
export function drawStoryActor(c: Context, assets: Assets, g: Game, actor: Actor) {
  const { tableau, pointing } = g.scriptPresentation, nur = actor.id === 'nur';
  let index: number;
  if (g.supporting.lastCue === 'cover-ears') index = nur ? 12 : 13;
  else if (pointing && !nur) index = 16;
  else if (nur && tableau === 'waiting') index = 24;
  else if (nur && tableau === 'check-phone') index = 17;
  else return false;
  const frame = storyFrames[index];
  const scale = actorScale(actor) * PROTAGONIST_HEIGHT[nur ? 'nur' : 'enrico'] / REFERENCE_BODY_HEIGHT;
  drawRegisteredPose(c, assets.storyPoses, frame, actor, frame.pins.feet!, scale, actor.direction === 'right' ? 1 : -1);
  return true;
}

// Furniture and both appliances belong to the paintings. Only the heat,
// steam and power light change during the Wembley cooking montage.
export function drawCooking(c: Context, game: Game) {
  if (game.state.sequence !== 'home-routine') return;
  c.save();
  if (game.scriptPresentation.tableau === 'oven') {
    c.fillStyle = '#da6e285a'; c.fillRect(144, 406, 125, 48);
    c.fillStyle = '#5c3428'; c.fillRect(157, 432, 99, 10);
    for (let i = 0; i < 10; i++) {
      c.fillStyle = ['#fa9e43', '#a8a948', '#c35526'][i % 3];
      c.fillRect(160 + i * 9, 426 - i % 3 * 3, 10, 9);
    }
  } else if (game.scriptPresentation.tableau === 'air-fryer') {
    c.fillStyle = '#fdc680';
    c.fillRect(113, 509, 2, 2);
    c.fillRect(116, 508, 2, 2);
  }
  for (let i = 0; i < 3; i++) {
    const t = (game.state.elapsed * .65 + i / 3) % 1;
    c.globalAlpha = .55 * (1 - t); c.fillStyle = '#fff9e9';
    c.fillRect(62 + Math.sin(9 * t) * 6, 543 - t * 38, 4, 9);
  }
  c.restore();
}
