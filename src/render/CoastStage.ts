import type { Assets, BoardRider, Point } from '../core/types';
import type { Game } from '../core/Game';
import type { GameplaySnapshot } from '../activities/GameplayController';
import { activityContactScale } from '../content/scaleProfiles';
import { ACTIVITY_POSES, CHARACTERS, windBoomContacts } from '../actors/CharacterAppearance';
import { interfaceTokens } from '../ui/tokens';
import { routePoint, surfWave, windsurfCourse } from '../activities/settings';
import { drawSplash, drawWake } from './WaterMotion';

/** The sea and complete contact poses are shared with the authored beach. */
export class CoastStage {
  constructor(private c: CanvasRenderingContext2D, private assets: Assets, private game: Game) {}

  get active(): boolean {
    return this.game.content.activity === 'coast' && this.game.coast.phase !== 'beach';
  }

  render(state: GameplaySnapshot | undefined): void {
    if (!this.active) return;
    const { surf, wind, phase } = this.game.coast;
    if (state?.surf) this.wave(surf, state.surf, state.elapsedMs / 1000);
    if (state?.windsurf) this.windsurfCourse(wind, state);
    if (phase === 'surf') this.rider('nur', surf, state);
    else this.rider('enrico', wind, state);
  }

  private wave(rider: BoardRider, surf: NonNullable<GameplaySnapshot['surf']>, time: number): void {
    const c = this.c;
    const center = rider.x + (surf.wave - surf.position) * surfWave.positionScale;
    const half = surfWave.catchRadius * surfWave.positionScale;
    const y = rider.y + 13;
    c.save();
    // A dark water edge anchors the foam over the brighter painted breakers.
    c.strokeStyle = 'rgba(24,92,118,.72)';
    c.lineWidth = 9;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(center - half - 6, y + 4);
    c.quadraticCurveTo(center, y - 10, center + half + 6, y + 3);
    c.stroke();
    c.strokeStyle = surf.caught ? '#fff4cc' : '#cbedee';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(center - half, y + 1);
    c.quadraticCurveTo(center, y - 12, center + half, y);
    c.stroke();
    for (let i = 0; i < 13; i++) {
      const t = (time * (.7 + surf.speed) + i / 13) % 1;
      const x = center - half + i * (half * 2 / 12) - t * 10;
      c.globalAlpha = .67 * (1 - t);
      c.fillStyle = '#e9fcf5';
      c.fillRect(Math.round(x), Math.round(y - Math.sin(i / 12 * Math.PI) * 5 + t * 12), 3 + i % 3, 2);
    }
    c.restore();
  }

  private windsurfCourse(rider: BoardRider, state: GameplaySnapshot): void {
    const c = this.c, wind = state.windsurf!;
    const goal = routePoint('windsurf', 1);
    const time = state.elapsedMs / 1000;
    const aligned = Math.abs(wind.heading - wind.targetHeading) < windsurfCourse.headingTolerance;
    // Short, spaced glints point to the useful course just ahead of the board.
    const lead = routePoint('windsurf', Math.min(1, state.progress + .22));
    lead.y += wind.targetHeading * 22;
    if (Math.hypot(lead.x - rider.x, lead.y - rider.y) > 46) {
      c.save();
      for (let i = 1; i <= 3; i++) {
        const f = .42 + i * .17;
        const x = rider.x + (lead.x - rider.x) * f, y = rider.y + (lead.y - rider.y) * f;
        c.fillStyle = 'rgba(29,88,103,.74)'; c.fillRect(x - 5, y, 13, 5);
        c.fillStyle = aligned ? '#f5deb1' : '#d7e9e9'; c.fillRect(x - 3, y, 9, 2);
      }
      c.restore();
    }
    this.buoy(goal, time, wind.wind, state.phase === 'complete');
  }

  private buoy(at: Point, time: number, wind: number, arrived: boolean): void {
    const c = this.c;
    c.save();
    c.translate(at.x, at.y + Math.sin(time * 2.2));
    c.strokeStyle = 'rgba(234,254,248,.65)'; c.lineWidth = 1.8;
    c.beginPath(); c.ellipse(0, 3, 19, 5, 0, 0, Math.PI * 2); c.stroke();
    c.fillStyle = '#b26b4c'; c.strokeStyle = '#623e3a';
    c.beginPath(); c.moveTo(-10, 0); c.lineTo(-5, -24); c.lineTo(5, -24);
    c.lineTo(10, 0); c.quadraticCurveTo(0, 5, -10, 0); c.fill(); c.stroke();
    c.fillStyle = arrived ? '#d6f5bf' : '#ffe4a7';
    c.fillRect(-6, -16, 12, 6);
    c.fillStyle = '#fbf2da'; c.fillRect(-1, -35, 2, 12);
    c.fillStyle = arrived ? '#d6f5bf' : '#f5c990';
    const flutter = Math.sin(time * 8) * 2;
    c.beginPath();
    c.moveTo(1, -35); c.lineTo(24, -33 + flutter - (wind - .5) * 20);
    c.lineTo(1, -27); c.closePath(); c.fill();
    c.restore();
  }

  private rider(who: 'nur' | 'enrico', rider: BoardRider, state?: GameplaySnapshot): void {
    const c = this.c, g = this.game;
    const pose = who === 'nur' ? ACTIVITY_POSES.nurSurf : ACTIVITY_POSES.enricoWind;
    const k = activityContactScale(g.location.id, 'board', rider.y) * CHARACTERS[who].adultHeight / pose.adultHeight;
    const time = g.coast.elapsed;
    const surf = state?.surf, wind = state?.windsurf;
    const falling = surf?.falling || wind?.falling;
    const fall = falling ? Math.min(1, (state?.fallSeconds ?? 0) / .42) : 0;
    const speed = surf?.speed ?? wind?.speed ?? 0;
    const balance = surf?.balance ?? wind?.heel ?? 0;
    // The complete rider rotates around the board contact with feet and grips intact.
    const tilt = surf ? balance * .23 + surf.lean * .07 : balance * .22;
    const fallTilt = Math.sign(balance || 1) * (1 - (1 - fall) ** 2) * 1.1;
    const bob = Math.sin(time * (surf ? 2.6 : 1.6)) * (1.3 + speed * 1.4);
    c.save();
    c.translate(rider.x, rider.y);
    c.scale(k, k);
    c.imageSmoothingEnabled = false;
    c.save();
    if (rider.direction === 'left') c.scale(-1, 1);
    drawWake(c, time, falling ? 0 : speed, who === 'nur' ? 66 : 78);
    c.restore();
    if (!falling) this.boardContact(who === 'nur' ? 73 : 81, bob, tilt, speed);
    c.save();
    c.translate(0, bob + fall * 32);
    c.rotate(tilt + fallTilt);
    c.globalAlpha *= 1 - fall * .38;
    if (who === 'nur') {
      c.scale(rider.direction === 'left' ? -1 : 1, 1);
    } else {
      c.scale(rider.direction === 'right' ? -1 : 1, 1);
      this.windBoard();
      const trim = (wind?.sail ?? .5) - .5;
      this.sail(trim * 2, speed, time);
    }
    c.drawImage(this.assets[pose.asset], -pose.pivotX, -pose.pivotY, pose.width, pose.height);
    c.restore();
    if (falling) drawSplash(c, 0, 3, (state?.fallSeconds ?? 0) - .12, 61);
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
    // Trim changes the sail belly. A luff flutters at low speed, while the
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
