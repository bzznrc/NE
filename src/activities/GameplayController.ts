import type { Point } from '../core/types';
import { activityContactScale } from '../content/scaleProfiles';
import { activitySettings, surfWave, type ActivitySettings } from './settings';
import type { ActivityKind, ActivityPhase, CueKey, Judgment } from './types';
import { climbingBody, climbingReachable, fitClimbingPelvis, relaxedClimbingContact, climbWallPoint, CLIMB_PLANE } from '../actors/ContactClimber';
import { CLIMB_HOLDS, CLIMB_START_HOLDS, CLIMB_FINISH_HOLDS, CLIMB_HOLD_HIT_RADIUS } from './climbingHolds';

const clamp = (n: number, min = 0, max = 1) => Math.max(min, Math.min(max, n));
const JUMP_BUFFER_MS = 90, LEDGE_GRACE_MS = 65;
const onClimbWall = ({ x, y }: Point) => Number.isFinite(x) && Number.isFinite(y)
  && x >= 0 && x <= 1 && y >= 0 && y <= 1;
export interface PlatformPlayer {
  id: 'nur' | 'enrico'; x: number; y: number; vx: number; vy: number;
  width: number; height: number; grounded: boolean; standingOn: number | null; atExit: boolean;
}
export interface PlatformSurface { x: number; y: number; width: number; height: number; kind: 'ground' | 'ledge' | 'lift' | 'exit' }
export interface ClimbHold extends Point { id: number }
export interface ClimbLimb extends Point {
  id: 'left-hand' | 'right-hand' | 'left-foot' | 'right-foot'; hold: number | null;
  contact: 'hold' | 'wall' | 'free';
  depth?: number; grip?: number; loose?: number; releasedFrom?: number; wallTimeMs?: number;
}
export interface ClimbMotion {
  limb: number; from: Point; to: Point; targetHold: number | null; elapsedMs: number; durationMs: number;
  kind: 'reach' | 'release' | 'regrip' | 'wall'; fromDepth: number; toDepth: number;
  fromGrip: number; fromLoose: number;
}
type ClimbCommand = { limb:number;direction:CueKey } | { limb:number;grip:true };
export interface GameplaySnapshot {
  kind: ActivityKind; phase: ActivityPhase; elapsedMs: number; progress: number; flow: number; score: number;
  bestEligible: boolean; assisted: boolean; paused: boolean; failed: boolean; feedback: string;
  combo: number; lastJudgment: Judgment | null; lastKey: CueKey; stroke: number;
  platformer?: { width: number; height: number; players: PlatformPlayer[]; platforms: PlatformSurface[];
    switch: { x: number; y: number; active: boolean }; exit: { x: number; y: number; width: number; height: number }; lift: number };
  climb?: { holds: ClimbHold[]; limbs: ClimbLimb[]; selected: number; lastLimb: number; body: Point;
    balance: number; grip: number; falling: boolean; ropeTension: number; fall: number; moves: number; motion?: ClimbMotion };
  canoe?: { speed: number; wobble: number; streak: number; lastPlayer: 'enrico' | 'nur' | null;
    strokes: { enrico: number; nur: number }; capsized: boolean; distance: number };
  surf?: { balance: number; lean: number; position: number; wave: number; target: number; caught: boolean; falling: boolean; speed: number };
  windsurf?: { sail: number; heading: number; wind: number; targetTrim: number; targetHeading: number;
    speed: number; heel: number; falling: boolean; buoy: Point };
}

/** Five simulations share only their clock and lifecycle. No cue sequence or
 * automatic route progress drives these activities. */
export class GameplayController {
  readonly settings: ActivitySettings;
  phase: ActivityPhase = 'practice';
  elapsedMs = 0; progress = 0; flow = 0; score = 0; combo = 0;
  assisted = false; paused = false; failed = false; feedback = '';
  lastJudgment: Judgment | null = null;
  lastKey: CueKey = 'left';
  private lastTimestampMs: number;
  private readonly held = new Set<string>();
  private lastStrokeMs = -Infinity;
  private failureSeconds = 0;
  private readonly platformJumps = Array.from({ length: 2 }, () => ({ queuedUntil: -Infinity, supportedUntil: -Infinity }));
  private platformer = this.newPlatformer();
  private climb = this.newClimb();
  private canoe = this.newCanoe();
  private surf = this.newSurf();
  private windsurf = this.newWindsurf();
  private readonly climbQueue: ClimbCommand[] = [];
  private unsupportedClimbMs = 0;

  constructor(readonly kind: ActivityKind, timestampMs = 0) {
    this.settings = activitySettings[kind]; this.lastTimestampMs = timestampMs;
  }
  private newPlatformer(): NonNullable<GameplaySnapshot['platformer']> {
    return { width: 1000, height: 560,
      players: ['nur', 'enrico'].map((id, i) => ({ id: id as PlatformPlayer['id'], x: 190 + i * 70, y: 500,
        vx: 0, vy: 0, width: 30, height: 42, grounded: true, standingOn: null, atExit: false })),
      platforms: [], switch: { x: 562, y: 385, active: false },
      exit: { x: 925, y: 315, width: 55, height: 65 }, lift: 500 };
  }
  private newClimb(): NonNullable<GameplaySnapshot['climb']> {
    const holds: ClimbHold[] = CLIMB_HOLDS.map(hold => ({ ...hold }));
    const body = { x: 0, y: 0 };
    for (const id of CLIMB_START_HOLDS) { body.x += holds[id].x / 4; body.y += holds[id].y / 4; }
    return { holds, limbs: CLIMB_START_HOLDS.map((hold, i) => ({
      id: (['left-hand', 'right-hand', 'left-foot', 'right-foot'] as const)[i],
      x: holds[hold].x, y: holds[hold].y, hold, contact: 'hold', releasedFrom:hold, grip:1,loose:0 })), selected: 0, lastLimb: 0,
      body, balance: 0, grip: 1, falling: false, ropeTension: .25, fall: 0, moves: 0 };
  }
  private newCanoe(): NonNullable<GameplaySnapshot['canoe']> {
    return { speed: 0, wobble: 0, streak: 0, lastPlayer: null, strokes: { enrico: 0, nur: 0 }, capsized: false, distance: 0 };
  }
  private newSurf(): NonNullable<GameplaySnapshot['surf']> {
    return { balance: 0, lean: 0, position: .5, wave: .5, target: 0, caught: false, falling: false, speed: 0 };
  }
  private newWindsurf(): NonNullable<GameplaySnapshot['windsurf']> {
    return { sail: .5, heading: 0, wind: .5, targetTrim: .5, targetHeading: 0, speed: 0, heel: 0,
      falling: false, buoy: { x: 1, y: .5 } };
  }
  start(timestampMs: number): void {
    this.update(timestampMs);
    if (this.phase !== 'practice') return;
    this.phase = 'running'; this.elapsedMs = 0; this.feedback = '';
  }
  setPaused(paused: boolean, timestampMs: number): void {
    this.update(timestampMs);
    if (paused !== this.paused) {
      this.held.clear();
      this.clearPlatformJumps();
    }
    this.paused = paused;
  }
  update(timestampMs: number): void {
    if (!Number.isFinite(timestampMs)) return;
    const next = Math.max(this.lastTimestampMs, timestampMs);
    let remaining = Math.min(.25, (next - this.lastTimestampMs) / 1000);
    this.lastTimestampMs = next;
    if (this.paused || this.phase !== 'running') return;
    while (remaining > .000001 && this.phase === 'running') {
      const dt = Math.min(1 / 120, remaining); remaining -= dt; this.elapsedMs += dt * 1000;
      if (this.failed) {
        this.failureSeconds += dt;
        if (this.kind === 'climb') { this.climb.fall = clamp(this.failureSeconds / .7); this.climb.ropeTension = 1; }
        if (this.failureSeconds > 1.35) this.resetAfterFall();
        continue;
      }
      if (this.kind === 'platformer') this.updatePlatformer(dt);
      else if (this.kind === 'climb') this.updateClimb(dt);
      else if (this.kind === 'canoe') this.updateCanoe(dt);
      else if (this.kind === 'surf') this.updateSurf(dt);
      else this.updateWindsurf(dt);
    }
  }
  /** Raw keys keep the two platformer players and both canoe paddlers distinct.
   * Browser repeat never makes another jump, limb placement or paddle stroke. */
  pressKey(rawKey: string, timestampMs: number, repeat = false): boolean {
    const key = rawKey.toLowerCase(); this.update(timestampMs);
    const accepted = this.accepts(key);
    if (!accepted || repeat || this.paused || this.phase === 'complete' || this.held.has(key)) return accepted;
    this.held.add(key);
    if (this.phase === 'practice') this.start(timestampMs);
    if (this.failed) return true;
    if (this.kind === 'canoe' && (key === 'a' || key === 'l')) this.paddle(key === 'a' ? 'enrico' : 'nur');
    else if (this.kind === 'climb') {
      if (/^[1-4]$/.test(key)) this.climb.selected = Number(key) - 1;
      else if (key === ' ' || key === 'space') this.toggleGrip();
      else if (key.startsWith('arrow')) this.moveLimb(key.slice(5) as CueKey);
    } else if (this.kind === 'platformer') {
      if (key === 'w') this.queueJump(0); else if (key === 'arrowup') this.queueJump(1);
    }
    return true;
  }
  releaseKey(key: string): void { this.held.delete(key.toLowerCase()); }
  private accepts(key: string): boolean {
    if (key === 'enter') return true;
    if (this.kind === 'canoe') return key === 'a' || key === 'l';
    if (this.kind === 'climb') return /^([1-4]|arrow(left|right|up|down)| |space)$/.test(key);
    return ['a', 'd', 'w', 's', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(key);
  }
  assist(timestampMs: number): void { this.skip(timestampMs); }
  skip(timestampMs: number): void {
    this.update(timestampMs); this.assisted = true; this.phase = 'complete'; this.held.clear(); this.feedback = 'Finished';
  }
  private axis(negative: string, positive: string, negativeAlt?: string, positiveAlt?: string): number {
    return Number(this.held.has(positive) || !!positiveAlt && this.held.has(positiveAlt))
      - Number(this.held.has(negative) || !!negativeAlt && this.held.has(negativeAlt));
  }
  private success(points: number): void { this.lastJudgment = 'Good'; this.score += points; this.combo++; }
  private fail(message: string): void {
    if (this.failed) return;
    this.failed = true; this.failureSeconds = 0; this.feedback = message;
    this.lastJudgment = 'Miss'; this.combo = 0; this.score = Math.max(0, this.score - 100); this.held.clear();
    this.clearPlatformJumps();
    if (this.kind === 'climb') {
      this.climb.falling = true; this.climb.motion = undefined; this.climbQueue.length = 0;
      for (const limb of this.climb.limbs) { limb.releasedFrom = limb.hold ?? limb.releasedFrom; limb.hold = null; limb.contact = 'free'; }
    }
    if (this.kind === 'canoe') this.canoe.capsized = true;
    if (this.kind === 'surf') this.surf.falling = true;
    if (this.kind === 'windsurf') this.windsurf.falling = true;
  }
  private resetAfterFall(): void {
    this.failed = false; this.progress = 0; this.flow = 0; this.failureSeconds = 0; this.feedback = 'Try again';
    if (this.kind === 'platformer') { this.platformer = this.newPlatformer(); this.clearPlatformJumps(); }
    else if (this.kind === 'climb') { this.climb = this.newClimb(); this.climbQueue.length = 0; this.unsupportedClimbMs = 0; }
    else if (this.kind === 'canoe') this.canoe = this.newCanoe();
    else if (this.kind === 'surf') this.surf = this.newSurf(); else this.windsurf = this.newWindsurf();
  }
  private finish(): void {
    this.progress = 1; this.phase = 'complete'; this.held.clear(); this.feedback = 'Together, done.';
    this.score += Math.max(100, Math.round(3000 - this.elapsedMs / 100));
  }
  private platformSurfaces(): PlatformSurface[] {
    return [ { x: 0, y: 500, width: 660, height: 60, kind: 'ground' },
      { x: 400, y: 385, width: 230, height: 22, kind: 'ledge' },
      { x: 305, y: this.platformer.lift, width: 76, height: 18, kind: 'lift' },
      { x: 708, y: 315, width: 292, height: 245, kind: 'exit' } ];
  }
  private clearPlatformJumps(): void {
    for (const jump of this.platformJumps) { jump.queuedUntil = -Infinity; jump.supportedUntil = -Infinity; }
  }
  private queueJump(index: number): void {
    this.platformJumps[index].queuedUntil = this.elapsedMs + JUMP_BUFFER_MS;
    this.tryJump(index);
  }
  private tryJump(index: number): void {
    const p = this.platformer.players[index], jump = this.platformJumps[index];
    if (jump.queuedUntil < this.elapsedMs || !p.grounded && jump.supportedUntil < this.elapsedMs) return;
    jump.queuedUntil = -Infinity; jump.supportedUntil = -Infinity;
    p.vy = -450; p.grounded = false; p.standingOn = null; p.atExit = false;
  }
  private updatePlatformer(dt: number): void {
    const state = this.platformer, oldLift = state.lift;
    if (state.switch.active) state.lift = Math.max(385, state.lift - 76 * dt);
    state.platforms = this.platformSurfaces();
    for (let i = 0; i < 2; i++) {
      const p = state.players[i], oldY = p.y;
      if (p.grounded && p.standingOn === null && Math.abs(p.y - oldLift) < .05 && p.x > 292 && p.x < 392) p.y += state.lift - oldLift;
      const input = i === 0 ? this.axis('a', 'd') : this.axis('arrowleft', 'arrowright');
      p.vx += clamp(input * 245 - p.vx, -1800 * dt, 1800 * dt); p.x = clamp(p.x + p.vx * dt, 15, 985);
      p.vy += 1200 * dt; p.y += p.vy * dt; p.grounded = false; p.standingOn = null;
      for (const surface of state.platforms) {
        if (p.vy >= 0 && oldY <= surface.y + 2 && p.y >= surface.y && p.x + 14 > surface.x && p.x - 14 < surface.x + surface.width) {
          p.y = surface.y; p.vy = 0; p.grounded = true;
        }
      }
      const other = state.players[1 - i], head = other.y - other.height;
      if (p.vy >= 0 && oldY <= head + 2 && p.y >= head && Math.abs(p.x - other.x) < 27) {
        p.y = head; p.vy = 0; p.grounded = true; p.standingOn = 1 - i;
      }
      if (p.grounded && Math.abs(p.y - 385) < 1 && Math.abs(p.x - state.switch.x) < 34 && !state.switch.active) {
        state.switch.active = true; this.feedback = 'Lift raised — bring your partner up'; this.success(750);
      }
      // Remember only real support. A consumed jump clears its grace, so a
      // second press in midair can never become an extra jump.
      if (p.grounded) this.platformJumps[i].supportedUntil = this.elapsedMs + LEDGE_GRACE_MS;
      p.atExit = p.x > 922 && p.y <= 316 && p.grounded;
      this.tryJump(i);
      if (p.y > 650) { this.fail('Back together — try the jump again'); return; }
    }
    this.progress = clamp((Math.min(...state.players.map(p => p.x)) - 190) / 735); this.flow = state.switch.active ? 1 : 0;
    if (state.players.every(p => p.atExit)) this.finish();
  }
  private supportCount(): number { return this.climb.limbs.filter(limb => limb.hold !== null).length; }
  private climbPoints(scale: number) {
    return this.climb.limbs.map(limb => ({ ...climbWallPoint(limb), z: (limb.depth ?? 0) * scale,
      grip:limb.grip??1,loose:limb.loose??0 })) as Parameters<typeof climbingBody>[1];
  }
  private climbAnchors(selected = -1, target?: Point & { id?: number }): Point[] {
    const s=this.climb;
    return s.limbs.map((limb,i)=>{
      const anchor=s.holds[limb.releasedFrom??-1]??limb;
      const wallAnchor=(point:Point,weight=.08)=>({x:anchor.x+(point.x-anchor.x)*weight,y:anchor.y+(point.y-anchor.y)*weight});
      if(i===selected&&target)return target.id === undefined ? wallAnchor(target) : target;
      if(s.motion?.limb===i&&s.motion.kind!=='release')return s.motion.kind==='wall'?wallAnchor(s.motion.to):s.motion.to;
      // Bare wall carries very little weight. A slipping palm must not drag
      // the complete torso down or jerk it back when that contact lets go.
      return limb.contact==='wall'?wallAnchor(limb,.08*(1-(limb.loose??0))):limb.contact==='hold'?limb:anchor;
    });
  }
  private climbMotionPoint(motion:ClimbMotion,t:number) {
    const smooth=(t:number)=>{const u=clamp(t);return u*u*u*(u*(u*6-15)+10);};
    const eased=smooth(t),arc=Math.sin(Math.PI*t),side=motion.limb%2?1:-1;
    const opening=smooth(t/.22),closing=smooth((t-.72)/.28);
    const grip=motion.kind==='release'?motion.fromGrip*(1-eased)
      :motion.fromGrip*(1-opening)+closing*(motion.kind==='wall'?.08:1);
    return {x:motion.from.x+(motion.to.x-motion.from.x)*eased+side*arc*(motion.limb<2?.018:.009),
      y:motion.from.y+(motion.to.y-motion.from.y)*eased,
      depth:motion.fromDepth+(motion.toDepth-motion.fromDepth)*eased+arc*(motion.limb<2?9:14),
      grip:clamp(grip),loose:motion.fromLoose+((motion.kind==='release'?1:0)-motion.fromLoose)*eased};
  }
  private canReach(hold: Point & {id?: number}, selected: number): boolean {
    const s = this.climb;
    if (!onClimbWall(hold)) return false;
    if (hold.id !== undefined && s.limbs.some((limb, i) => i !== selected && limb.hold === hold.id)) return false;
    const limb = s.limbs[selected];
    const anchors=this.climbAnchors(selected,hold).map(climbWallPoint);
    const target = { x: anchors.reduce((n, p) => n + p.x, 0) / 4, y: anchors.reduce((n, p) => n + p.y, 0) / 4 + 7 };
    const scale = activityContactScale('castle-top-rope', 'wall', 0);
    const motion:ClimbMotion={limb:selected,from:{x:limb.x,y:limb.y},to:hold,targetHold:hold.id??null,
      kind:hold.id===undefined?'wall':limb.hold===null?'regrip':'reach',elapsedMs:0,durationMs:selected<2?300:350,
      fromDepth:limb.depth??0,toDepth:0,fromGrip:limb.grip??1,fromLoose:limb.loose??0};
    const start=climbWallPoint(s.body);
    for(const fraction of [.2,.4,.6,.8,1]){
      const current=this.climbMotionPoint(motion,fraction),points=this.climbPoints(scale);
      points[selected]={...climbWallPoint(current),z:current.depth*scale,grip:current.grip,loose:current.loose};
      const anticipation=1-Math.exp(-10*motion.durationMs/1000*fraction);
      const preferred={x:start.x+(target.x-start.x)*anticipation,y:start.y+7+(target.y-start.y-7)*anticipation};
      const fitted=fitClimbingPelvis(preferred,points,scale),body=climbingBody(fitted,points,scale);
      if (!climbingReachable(body, .999)) return false;
    }
    return true;
  }
  private moveLimb(direction: CueKey, selected = this.climb.selected): void {
    const s = this.climb, limb = s.limbs[selected];
    if (s.motion) {
      const queued = this.climbQueue.find(item => item.limb === selected&&'direction'in item);
      if (queued&&'direction'in queued) queued.direction = direction;
      else if (this.climbQueue.length < 4) this.climbQueue.push({ limb: selected, direction });
      return;
    }
    const vector = { left: { x: -1, y: 0 }, right: { x: 1, y: 0 }, up: { x: 0, y: -1 }, down: { x: 0, y: 1 } }[direction];
    const candidates = s.holds.filter(hold => {
      const dx = hold.x - limb.x, dy = hold.y - limb.y;
      return dx * vector.x + dy * vector.y > .025 && this.canReach(hold, selected);
    }).sort((a, b) => {
      const cost = (hold: ClimbHold) => {
        const dx = (hold.x - limb.x) * CLIMB_PLANE.width;
        const dy = (hold.y - limb.y) * CLIMB_PLANE.height;
        // Prefer a natural same-side stance on vertical arrow reaches.
        // Horizontal keys and pointer reaches can deliberately cross it.
        const crosses = (hold.x - s.body.x) * (selected % 2 ? 1 : -1) < 0;
        return Math.hypot(dx, dy) + Math.abs(dx * vector.y - dy * vector.x)
          + (vector.y && crosses ? 30 : 0);
      };
      return cost(a) - cost(b);
    });
    this.lastKey = direction;
    if (candidates[0]) { this.placeLimb(candidates[0], selected); return; }
    // A direction without a reachable hold still moves the selected limb.
    const nudge = { x: limb.x + vector.x * 17 / CLIMB_PLANE.width,
      y: limb.y + vector.y * 17 / CLIMB_PLANE.height };
    if (this.canReach(nudge, selected)) this.placeLimb(nudge, selected);
    else this.feedback = 'Out of reach';
  }
  /** Pointer coordinates are normalized to the visible wall; keyboard and pointer
   * placements use the same reach and independent support constraints. */
  pointer(point: Point, timestampMs = this.lastTimestampMs): void {
    this.update(timestampMs);
    if (this.kind !== 'climb' || this.paused || this.failed || this.phase === 'complete' || this.climb.motion) return;
    if (this.phase === 'practice') this.start(timestampMs);
    if (!onClimbWall(point)) return;
    const distance = (hold: Point) => Math.hypot((hold.x-point.x)*CLIMB_PLANE.width,(hold.y-point.y)*CLIMB_PLANE.height);
    const nearest = [...this.climb.holds].sort((a,b)=>distance(a)-distance(b))[0];
    const target = distance(nearest) <= CLIMB_HOLD_HIT_RADIUS ? nearest : point;
    if (this.canReach(target,this.climb.selected)) this.placeLimb(target);
    else this.feedback = 'Out of reach';
  }
  private placeLimb(hold: Point & {id?: number}, selected = this.climb.selected): void {
    const s = this.climb, limb = s.limbs[selected];
    if (hold.id !== undefined && limb.hold === hold.id) return;
    limb.releasedFrom=limb.hold??limb.releasedFrom;
    s.motion = { limb: selected, from: { x: limb.x, y: limb.y }, to: { x: hold.x, y: hold.y },
      targetHold: hold.id??null, elapsedMs: 0, durationMs: selected < 2 ? 300 : 350,
      kind:hold.id===undefined?'wall':limb.hold===null?'regrip':'reach',fromDepth:limb.depth??0,toDepth:0,fromGrip:limb.grip??1,fromLoose:limb.loose??0 };
    limb.hold = null; limb.contact = 'free'; limb.wallTimeMs = 0; s.lastLimb = selected; this.feedback = '';
  }
  private toggleGrip(selected=this.climb.selected): void {
    const s = this.climb, limb = s.limbs[selected];
    if(s.motion){
      if(s.motion.limb===selected&&s.motion.kind!=='release')return;
      const queued=this.climbQueue.findIndex(item=>item.limb===selected&&'grip'in item);
      if(queued>=0)this.climbQueue.splice(queued,1);
      else if(this.climbQueue.length<4)this.climbQueue.push({limb:selected,grip:true});
      return;
    }
    if (limb.hold !== null) {
      const scale=activityContactScale('castle-top-rope','wall',0),pelvis=climbWallPoint(s.body);
      const body=climbingBody({x:pelvis.x,y:pelvis.y+7},this.climbPoints(scale),scale);
      const target=relaxedClimbingContact(body,selected);
      limb.releasedFrom=limb.hold;limb.hold=null;limb.contact='free';
      s.motion={limb:selected,from:{x:limb.x,y:limb.y},to:{x:(target.x-CLIMB_PLANE.x)/CLIMB_PLANE.width,y:(target.y-CLIMB_PLANE.y)/CLIMB_PLANE.height},
        targetHold:null,kind:'release',elapsedMs:0,durationMs:selected<2?260:300,
        fromDepth:limb.depth??0,toDepth:target.z/scale,fromGrip:limb.grip??1,fromLoose:limb.loose??0};
      this.feedback = 'Limb released';
    }
    else {
      const hold=s.holds[limb.releasedFrom??-1];
      if(hold&&this.canReach(hold,selected)){this.placeLimb(hold,selected);this.feedback='';}
    }
  }
  private updateClimb(dt: number): void {
    const s = this.climb, hands = s.limbs.slice(0, 2), feet = s.limbs.slice(2);
    let settled = false;
    if (s.motion) {
      const motion = s.motion, limb = s.limbs[motion.limb];
      motion.elapsedMs = Math.min(motion.durationMs, motion.elapsedMs + dt * 1000);
      const t = motion.elapsedMs / motion.durationMs,current=this.climbMotionPoint(motion,t);
      limb.x=current.x;limb.y=current.y;limb.depth=current.depth;limb.grip=current.grip;limb.loose=current.loose;
      if (t >= 1) {
        limb.hold = motion.targetHold;limb.depth=motion.toDepth;s.motion=undefined;
        if(motion.targetHold!==null){limb.contact='hold';limb.releasedFrom=motion.targetHold;limb.grip=1;limb.loose=0;s.moves++;this.success(125);}
        else if (motion.kind === 'wall') {
          limb.contact = 'wall'; limb.grip = .08; limb.loose = 0; limb.wallTimeMs = 0;
          this.feedback = motion.limb < 2 ? 'Bare wall slips — aim for a hold' : 'Foot slipping — find a foothold';
        }
        else{limb.contact='free';limb.grip=0;limb.loose=1;}
        settled = true;
      }
    }
    const anticipated = this.climbAnchors();
    const target = { x: anticipated.reduce((n, p) => n + p.x, 0) / 4, y: anticipated.reduce((n, p) => n + p.y, 0) / 4 };
    const previousPelvis = climbWallPoint(s.body);
    previousPelvis.y += 7;
    s.body.x += (target.x - s.body.x) * Math.min(1, dt * 10); s.body.y += (target.y - s.body.y) * Math.min(1, dt * 10);
    const scale = activityContactScale('castle-top-rope', 'wall', 0), pelvis = climbWallPoint(s.body);
    let points=this.climbPoints(scale);
    const restBody=climbingBody({x:pelvis.x,y:pelvis.y+7},points,scale);
    const sliding = s.limbs.find(limb => limb.contact === 'wall');
    const beforeSlide = sliding && { ...sliding };
    let footSlip = 0;
    s.limbs.forEach((limb,i)=>{
      if(limb.contact==='wall'){
        // A flat palm or shoe cannot lock onto bare wall. It slides before
        // relaxing; three actual holds still leave time to recover this limb.
        limb.wallTimeMs=(limb.wallTimeMs??0)+dt*1000;
        const foot = i >= 2;
        const relaxation = limb.y >= 1 ? 1
          : foot ? clamp((limb.wallTimeMs - 110) / 300) : clamp((limb.wallTimeMs - 450) / 750);
        limb.y = Math.min(1, limb.y + dt * (foot ? .125 : .025) * (1 - relaxation));
        if (foot) footSlip += .85 * (1 - relaxation);
        // Keep the palm facing up the wall while it is still touching.
        // Turning the wrist into its loose pose here could overextend a fully
        // reached arm before the hand has moved back toward the body.
        limb.grip = .08 * (1 - relaxation);
        if (relaxation < 1) return;
        limb.contact = 'free';
      }
      if (limb.hold !== null || s.motion?.limb === i) return;
      const rest = relaxedClimbingContact(restBody, i), response = 1 - Math.exp(-dt * 14);
      limb.loose = (limb.loose ?? 0) + (1 - (limb.loose ?? 0)) * response;
      limb.grip = (limb.grip ?? 0) * (1 - response);
      limb.x+=((rest.x-CLIMB_PLANE.x)/CLIMB_PLANE.width-limb.x)*response;
      limb.y+=((rest.y-CLIMB_PLANE.y)/CLIMB_PLANE.height-limb.y)*response;
      limb.depth=(limb.depth??0)+(rest.z/scale-(limb.depth??0))*response;
    });
    points=this.climbPoints(scale);
    let fitted = fitClimbingPelvis({ x: pelvis.x, y: pelvis.y + 7 }, points, scale);
    if (sliding && beforeSlide && !climbingReachable(climbingBody(fitted, points, scale), .999)) {
      // The skid reached the end of the limb's travel. Leave the wall from
      // the last valid contact and let the shoulder or hip relax the limb.
      Object.assign(sliding, beforeSlide, { contact: settled ? 'wall' : 'free' });
      const restored = this.climbPoints(scale);
      fitted = fitClimbingPelvis(previousPelvis, restored, scale);
      if (!climbingReachable(climbingBody(fitted, restored, scale), .999)) {
        // A reach at full extension can need the same anchor-centered fit
        // used when the target was accepted, particularly as its arc lands.
        const anchorPelvis = climbWallPoint(target);
        anchorPelvis.y += 7;
        fitted = fitClimbingPelvis(anchorPelvis, restored, scale);
      }
    }
    s.body.x = (fitted.x - CLIMB_PLANE.x) / CLIMB_PLANE.width;
    s.body.y = (fitted.y - 7 - CLIMB_PLANE.y) / CLIMB_PLANE.height;
    const footCentre = (feet[0].x + feet[1].x) / 2, spread = Math.max(...s.limbs.map(p => p.y)) - Math.min(...s.limbs.map(p => p.y));
    s.balance = clamp((s.body.x - footCentre) / .16, -1.5, 1.5);
    const support = this.supportCount(), strain = Math.max(0, spread - .64) * 5 + Math.max(0, Math.abs(s.balance) - .72) * 2;
    this.unsupportedClimbMs=support<3?this.unsupportedClimbMs+dt*1000:0;
    s.grip = clamp(s.grip + dt * (support < 3 ? -3.2 : strain > 0 ? -strain : .16) - dt * footSlip);
    const startY=CLIMB_START_HOLDS.reduce<number>((sum,id)=>sum+s.holds[id].y/4,0);
    s.ropeTension = clamp(.18 + (1 - s.grip) * .7); this.progress = clamp((startY - s.body.y) / .32); this.flow = s.grip;
    if (this.unsupportedClimbMs >= 120 || s.grip <= 0) this.fail('Caught by Enrico — keep three limbs on holds');
    // Secure both top rocks while the feet remain on their supporting rocks.
    else if (hands.every(limb => limb.hold !== null && CLIMB_FINISH_HOLDS.includes(limb.hold as typeof CLIMB_FINISH_HOLDS[number]))
      && feet.every(limb=>limb.hold!==null)) this.finish();
    else if (settled && this.climbQueue.length) {
      const next = this.climbQueue.shift()!;
      if('direction'in next)this.moveLimb(next.direction,next.limb);else this.toggleGrip(next.limb);
    }
  }
  private paddle(player: 'enrico' | 'nur'): void {
    const s = this.canoe;
    s.streak = s.lastPlayer === player ? s.streak + 1 : 1;
    const gap = this.elapsedMs - this.lastStrokeMs; this.lastStrokeMs = this.elapsedMs; this.lastKey = player === 'enrico' ? 'left' : 'right';
    s.lastPlayer = player; s.strokes[player] = this.elapsedMs + 1;
    if (s.streak >= 3) { this.fail('Capsized — A, then L, together'); return; }
    if (s.streak === 2) {
      s.speed *= .48; s.wobble = player === 'enrico' ? -1 : 1; this.score = Math.max(0, this.score - 50);
      this.lastJudgment = 'Miss'; this.feedback = 'Other paddle next'; this.combo = 0;
    } else { s.speed = Math.min(1, s.speed + .15 + (gap < 650 ? .07 : 0)); s.wobble *= -.4; this.success(100); this.feedback = ''; }
  }
  private updateCanoe(dt: number): void {
    const s = this.canoe; s.speed *= Math.exp(-dt * .66); s.wobble *= Math.exp(-dt * 2.8); s.distance += s.speed * dt / 13;
    this.progress = clamp(s.distance); this.flow = s.speed; if (s.distance >= 1) this.finish();
  }
  private updateSurf(dt: number): void {
    const s = this.surf, t = this.elapsedMs / 1000;
    const lean = this.axis('arrowleft', 'arrowright', 'a', 'd'), position = this.axis('arrowup', 'arrowdown', 'w', 's');
    s.lean += (lean - s.lean) * Math.min(1, dt * 9); s.wave = .5 + Math.sin(t * .6) * .18;
    s.position = clamp(s.position + position * dt * .23 - (s.position - .5) * dt * .07, .05, .95);
    s.target = Math.sin(t * 1.15) * .35 + (s.position - s.wave) * .5;
    s.balance += (s.lean * 1.3 + s.target * .65 + s.balance * .22) * dt;
    const inWave = Math.abs(s.position - s.wave) <= surfWave.catchRadius; s.caught = inWave;
    const speedTarget = inWave ? Math.max(.15, 1 - Math.abs(s.balance) * .7 - Math.abs(s.position - s.wave)) : .05;
    s.speed += (speedTarget - s.speed) * Math.min(1, dt * 2);
    this.progress = clamp(this.progress + (inWave ? s.speed * dt / 17 : 0)); this.flow = s.speed;
    this.score = Math.max(this.score, Math.round(this.progress * 4000));
    if (Math.abs(s.balance) > 1) this.fail('Splash — short leans keep the board balanced'); else if (this.progress >= 1) this.finish();
  }
  private updateWindsurf(dt: number): void {
    const s = this.windsurf, t = this.elapsedMs / 1000;
    s.heading = clamp(s.heading + this.axis('arrowleft', 'arrowright', 'a', 'd') * dt * .58, -1, 1);
    s.sail = clamp(s.sail + this.axis('arrowdown', 'arrowup', 's', 'w') * dt * .42, .02, .98);
    s.wind = .5 + Math.sin(t * .23) * .18; s.targetHeading = Math.sin(this.progress * Math.PI * 2) * .3;
    s.targetTrim = clamp(s.wind + s.heading * .23, .15, .85);
    const trimError = Math.abs(s.sail - s.targetTrim), steeringError = Math.abs(s.heading - s.targetHeading);
    const targetSpeed = clamp(1 - trimError * 2.8 - steeringError * .85); s.speed += (targetSpeed - s.speed) * Math.min(1, dt * 1.5);
    const heelTarget = (s.sail - s.targetTrim) * 2.5 + s.heading * .3; s.heel += (heelTarget - s.heel) * Math.min(1, dt * 1.7);
    this.progress = clamp(this.progress + s.speed * dt / 21 * clamp(1 - steeringError * 4.5));
    s.buoy = { x: 1 - this.progress, y: .5 + s.targetHeading * .3 }; this.flow = s.speed; this.score = Math.max(this.score, Math.round(this.progress * 4000));
    if (Math.abs(s.heel) > 1 || steeringError > .95) this.fail('Splash — ease the sail and steer toward the buoy'); else if (this.progress >= 1) this.finish();
  }
  snapshot(): GameplaySnapshot {
    const common: GameplaySnapshot = { kind: this.kind, phase: this.phase, elapsedMs: this.elapsedMs, progress: this.progress,
      flow: this.flow, score: this.score, bestEligible: !this.assisted && !this.failed, assisted: this.assisted, paused: this.paused,
      failed: this.failed, feedback: this.feedback, combo: this.combo, lastJudgment: this.lastJudgment, lastKey: this.lastKey,
      stroke: this.phase === 'running' ? clamp(1 - (this.elapsedMs - this.lastStrokeMs) / 500) : 0 };
    if (this.kind === 'platformer') common.platformer = { ...this.platformer, players: this.platformer.players.map(p => ({ ...p })),
      platforms: this.platformSurfaces(), switch: { ...this.platformer.switch }, exit: { ...this.platformer.exit } };
    else if (this.kind === 'climb') common.climb = { ...this.climb, holds: this.climb.holds.map(p => ({ ...p })),
      limbs: this.climb.limbs.map(p => ({ ...p })), body: { ...this.climb.body },
      motion: this.climb.motion ? { ...this.climb.motion, from: { ...this.climb.motion.from }, to: { ...this.climb.motion.to } } : undefined };
    else if (this.kind === 'canoe') common.canoe = { ...this.canoe, strokes: { ...this.canoe.strokes } };
    else if (this.kind === 'surf') common.surf = { ...this.surf }; else common.windsurf = { ...this.windsurf, buoy: { ...this.windsurf.buoy } };
    return common;
  }
}
