import type { Assets, Point } from '../core/types';
import type { Game } from '../core/Game';
import { activityContactScale } from '../content/scaleProfiles';
import { ACTIVITY_POSES, CHARACTERS, windBoomContacts } from '../actors/CharacterAppearance';
import { interfaceTokens } from '../ui/tokens';
import { rideDuration } from '../content/StageDirections';
import { drawWake } from './WaterMotion';

/** The sea and complete contact poses are shared with the authored beach. */
export class CoastStage {
  constructor(private c: CanvasRenderingContext2D, private assets: Assets, private game: Game) {}

  get active(): boolean {
    return this.game.content.activity === 'coast' && this.game.coast.phase !== 'beach';
  }

  render(): void {
    if (!this.active) return;
    const { phase, position, elapsed } = this.game.coast;
    const t = elapsed / rideDuration;
    const swell = Math.sin(Math.PI * t);
    if (phase === 'surf') this.breaker(position, t, swell);
    this.rider(phase === 'surf' ? 'nur' : 'enrico', position, t, swell);
  }

  private breaker(rider: Point, t: number, swell: number): void {
    const c = this.c;
    // The curling lip catches up with the tail and dissolves behind the board.
    c.save();
    c.translate(rider.x - 86 + 32 * t, rider.y + 9);
    c.globalAlpha *= swell;
    c.lineCap = 'round';
    c.strokeStyle = 'rgba(27,102,126,.64)'; c.lineWidth = 6;
    c.beginPath(); c.moveTo(-67, 5); c.quadraticCurveTo(-15, -12, 42, -4); c.stroke();
    c.strokeStyle = '#d7eeee'; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(-63, 2); c.quadraticCurveTo(-12, -14, 43, -6); c.stroke();
    for (let i = 0; i < 10; i++) {
      const age = (t * 3.8 + i / 10) % 1;
      c.globalAlpha = swell * .66 * (1 - age);
      c.fillStyle = '#e9fcf5';
      c.fillRect(Math.round(-62 + i * 10 - age * 10), Math.round(-Math.sin(i / 10 * Math.PI) * 7 + age * 10), 3 + i % 3, 2);
    }
    c.restore();
  }

  private rider(who: 'nur' | 'enrico', rider: Point, t: number, swell: number): void {
    const c = this.c, g = this.game;
    const surfing = who === 'nur';
    const pose = surfing ? ACTIVITY_POSES.nurSurf : ACTIVITY_POSES.enricoWind;
    const k = activityContactScale(g.location.id, 'board', rider.y) * CHARACTERS[who].adultHeight / pose.adultHeight;
    const time = g.coast.elapsed;
    const speed = .12 + .85 * swell;
    const tilt = surfing ? -.08 * Math.sin(t * Math.PI * 2) : .035 * Math.sin(t * Math.PI * 2);
    const bob = Math.sin(time * (surfing ? 2.6 : 1.6)) * (1.3 + speed * 1.4);
    c.save();
    c.translate(rider.x, rider.y);
    c.scale(k, k);
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    c.save();
    if (!surfing) c.scale(-1, 1);
    drawWake(c, time, speed, surfing ? 66 : 78);
    c.restore();
    this.boardContact(surfing ? 73 : 81, bob, tilt, speed);
    c.save();
    c.translate(0, bob);
    c.rotate(tilt);
    if (!surfing) {
      this.windBoard();
      // The sailor and boom bank together around the board's mast foot.
      c.translate(-27, -2);
      c.rotate(.024 * Math.sin(t * Math.PI * 2));
      c.translate(27, 2);
      this.sail(.7 * Math.sin(t * Math.PI), speed, time);
    }
    c.drawImage(this.assets[pose.asset], -pose.pivotX, -pose.pivotY, pose.width, pose.height);
    c.restore();
    c.restore();
    if (g.state.scaleGuide) {
      const height = activityContactScale(g.location.id, 'board', rider.y) * CHARACTERS[who].adultHeight;
      c.save(); c.strokeStyle = '#9fe7d8'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(rider.x + 95, rider.y); c.lineTo(rider.x + 95, rider.y - height); c.stroke();
      c.fillStyle = '#f8f1e7'; c.font = `17px ${interfaceTokens.font}`; c.textAlign = 'center';
      c.fillText(`${who} / board contact`, rider.x, rider.y + 35); c.restore();
    }
  }

  private boardContact(halfWidth: number, bob: number, tilt: number, speed: number): void {
    const c = this.c;
    c.save(); c.translate(0, bob); c.rotate(tilt);
    // Break the bright hull edge into the painted blue-green water at its
    // actual contact. The wake remains on the water plane behind the rider.
    const shade = c.createLinearGradient(0, 3, 0, 15);
    shade.addColorStop(0, 'rgba(20,66,79,.62)');
    shade.addColorStop(.52, 'rgba(24,93,105,.26)');
    shade.addColorStop(1, 'rgba(24,93,105,0)');
    c.fillStyle = shade; c.beginPath();
    c.ellipse(-2, 8, halfWidth, 7, 0, 0, Math.PI * 2); c.fill();
    c.lineWidth = 1.4; c.lineCap = 'round';
    c.strokeStyle = `rgba(198,234,228,${.32 + speed * .2})`;
    c.beginPath();
    for (const sign of [-1, 1]) {
      c.moveTo(sign * halfWidth * .66, 9);
      c.quadraticCurveTo(sign * halfWidth * .86, 8, sign * (halfWidth + 3), 5);
    }
    c.stroke(); c.restore();
  }

  private windBoard(): void {
    const c = this.c;
    c.fillStyle = '#f3e6c3'; c.strokeStyle = '#775d4a'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(-94, 3); c.quadraticCurveTo(-55, -5, 30, -2);
    c.quadraticCurveTo(76, 0, 80, 4); c.quadraticCurveTo(10, 14, -72, 10); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = '#8faaa1'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-65, 4); c.lineTo(52, 5); c.stroke();
  }

  private sail(trim: number, speed: number, time: number): void {
    const c = this.c;
    c.save();
    // A gust fills the sail. The luff flutters as it eases, while the
    // fixed boom keeps its measured hand contacts throughout the movement.
    const belly = trim * 13 + speed * 11 + (1 - speed) * Math.sin(time * 11) * 6;
    c.beginPath(); c.moveTo(-61, -218); c.quadraticCurveTo(-110 - belly, -163, -126, -62);
    c.lineTo(-29, -15); c.closePath();
    c.fillStyle = `rgba(248,237,212,${.23 + speed * .24})`; c.fill();
    c.strokeStyle = '#714f42'; c.lineWidth = 2.3; c.stroke();
    c.fillStyle = '#d88748'; c.beginPath(); c.moveTo(-61, -218); c.lineTo(-80, -184); c.lineTo(-55, -178); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(-126, -62); c.lineTo(-115, -86); c.lineTo(-36, -40); c.lineTo(-29, -15); c.closePath(); c.fill();
    c.strokeStyle = '#d59353'; c.lineWidth = 3;
    for (const y of [-174, -137, -99]) {
      const x = -61 - (y + 218) * .43 - belly * .2;
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 24, y - speed * 10, -61 + (y + 218) * .16, y + 12); c.stroke();
    }
    c.strokeStyle = '#3a4148'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-61, -218); c.lineTo(-27, -2); c.stroke();
    const boom = windBoomContacts();
    c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(boom.clew.x, boom.clew.y);
    c.quadraticCurveTo(boom.outer.x, boom.outer.y, boom.front.x, boom.front.y);
    c.lineTo(boom.rear.x, boom.rear.y);
    c.quadraticCurveTo(boom.inner.x, boom.inner.y, boom.clew.x, boom.clew.y); c.stroke();
    c.restore();
  }
}
