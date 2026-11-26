export type ActivityKind = 'climb' | 'canoe' | 'surf' | 'windsurf';
export type CueKey = 'left' | 'up' | 'right' | 'down';
export type Judgment = 'Great' | 'Good' | 'Miss';
export type ActivityPhase = 'practice' | 'running' | 'complete';

export interface TimingCue { atMs: number; key: CueKey }
export interface TimingSettings {
  kind: ActivityKind;
  title: string;
  instruction: string;
  cues: readonly TimingCue[];
  greatWindowMs: number;
  goodWindowMs: number;
  minimumPressGapMs: number;
  greatImpulse: number;
  goodImpulse: number;
  assistImpulse: number;
  flowGain: number;
  flowLoss: number;
  comboProgressBonus: number;
  wrongKeyPenalty: number;
  missedCuePenalty: number;
  offbeatPenalty: number;
}

export interface TimingSnapshot {
  kind: ActivityKind;
  phase: ActivityPhase;
  elapsedMs: number;
  progress: number;
  flow: number;
  combo: number;
  score: number;
  bestEligible: boolean;
  cueIndex: number;
  cues: TimingCue[];
  lastJudgment: Judgment | null;
  lastKey: CueKey;
  stroke: number;
  assisted: boolean;
  paused: boolean;
}

const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value));

/** One timestamp clock and judgment policy for every activity. All units are ms.
 * Paused wall time never enters elapsedMs. Presentation consumes the same progress
 * and stroke as the adapter; no independent success bar or frame-count chart. */
export class TimingController {
  phase: ActivityPhase = 'practice';
  elapsedMs = 0;
  progress = 0;
  flow = 0;
  combo = 0;
  score = 0;
  cueIndex = 0;
  assisted = false;
  paused = false;
  lastJudgment: Judgment | null = null;
  lastKey: CueKey = 'left';
  private lastTimestampMs: number;
  private lastPressMs = -Infinity;
  private lastSuccessMs = -Infinity;
  private held = new Set<CueKey>();

  constructor(readonly settings: TimingSettings, timestampMs = 0) {
    if (!settings.cues.length || settings.greatWindowMs < 0 || settings.goodWindowMs < settings.greatWindowMs) {
      throw new Error('Timing activity requires ordered windows and a non-empty cue sequence.');
    }
    let previous = 0;
    for (const cue of settings.cues) {
      if (cue.atMs <= previous || cue.atMs - previous <= settings.goodWindowMs * 2) {
        throw new Error('Timing cues must be ordered with non-overlapping windows.');
      }
      previous = cue.atMs;
    }
    this.lastTimestampMs = timestampMs;
  }

  setPaused(paused: boolean, timestampMs: number): void {
    this.update(timestampMs);
    if (paused !== this.paused) this.held.clear();
    this.paused = paused;
  }

  /** Ignoring an older timestamp prevents event/frame ordering from rewinding. */
  update(timestampMs: number): void {
    if (!Number.isFinite(timestampMs)) return;
    const monotonicMs = Math.max(timestampMs, this.lastTimestampMs);
    const deltaMs = monotonicMs - this.lastTimestampMs;
    this.lastTimestampMs = monotonicMs;
    if (this.paused || this.phase !== 'running') return;
    this.elapsedMs += deltaMs;
    // Flow is feedback, while progress is awarded only by a judged cue.
    this.flow = clamp(this.flow - deltaMs * .000018);
    const { cues, goodWindowMs } = this.settings;
    while (this.cueIndex < cues.length) {
      const cue = cues[this.cueIndex];
      if (this.assisted && this.elapsedMs >= cue.atMs) this.judge('Good', cue.key, true, cue.atMs);
      else if (this.elapsedMs > cue.atMs + goodWindowMs) this.judge('Miss', cue.key);
      else break;
    }
    if (this.cueIndex === cues.length && this.elapsedMs >= cues[cues.length - 1].atMs + goodWindowMs + 650) {
      this.phase = 'complete';
    }
  }

  press(key: CueKey, timestampMs: number, repeat = false): Judgment | null {
    if (!Number.isFinite(timestampMs)) return null;
    this.update(timestampMs);
    if (repeat || this.paused || this.phase === 'complete' || this.held.has(key)) return null;
    this.held.add(key);
    const pressAtMs = this.lastTimestampMs;
    const sincePreviousPressMs = pressAtMs - this.lastPressMs;
    // Every physical press extends the quiet interval. Fast alternating spam
    // cannot bypass the guard by waiting for every second/fourth press to count.
    this.lastPressMs = pressAtMs;
    if (sincePreviousPressMs < this.settings.minimumPressGapMs) return null;
    if (this.phase === 'practice') {
      if (key !== 'left') return null;
      this.start(timestampMs);
      this.lastKey = key;
      this.lastSuccessMs = 0;
      this.lastJudgment = 'Good';
      return 'Good';
    }
    const cue = this.settings.cues[this.cueIndex];
    if (!cue) return null;
    const errorMs = Math.abs(this.elapsedMs - cue.atMs);
    if (errorMs > this.settings.goodWindowMs) {
      this.penalize(this.settings.offbeatPenalty, key);
      return 'Miss';
    }
    const judgment = key !== cue.key ? 'Miss' : errorMs <= this.settings.greatWindowMs ? 'Great' : 'Good';
    this.judge(judgment, key, false, this.elapsedMs, errorMs, key !== cue.key);
    return judgment;
  }

  release(key: CueKey): void { this.held.delete(key); }

  start(timestampMs: number): void {
    if (this.phase !== 'practice') return;
    this.phase = 'running';
    this.elapsedMs = 0;
    this.lastTimestampMs = Math.max(timestampMs, this.lastTimestampMs);
  }

  assist(timestampMs: number): void {
    this.update(timestampMs);
    this.assisted = true;
    this.start(timestampMs);
  }

  skip(timestampMs: number): void {
    this.update(timestampMs);
    this.assisted = true;
    this.progress = 1;
    this.phase = 'complete';
    this.flow = .5;
    this.lastJudgment = null;
    this.held.clear();
  }

  private penalize(points: number, key: CueKey): void {
    this.lastJudgment = 'Miss';
    this.lastKey = key;
    // A miss must not redirect the previous success's still-active paddle/lean.
    this.lastSuccessMs = -Infinity;
    this.combo = 0;
    this.flow = clamp(this.flow - this.settings.flowLoss);
    if (!this.assisted) this.score = Math.max(0, this.score - points);
  }

  private judge(judgment: Judgment, key: CueKey, assisted = false, judgedAtMs = this.elapsedMs,
    errorMs = 0, wrongKey = false): void {
    this.cueIndex++;
    this.lastJudgment = judgment;
    this.lastKey = key;
    if (judgment === 'Miss') {
      this.penalize(wrongKey ? this.settings.wrongKeyPenalty : this.settings.missedCuePenalty, key);
      return;
    }
    if (!assisted && !this.assisted) {
      // Only an exact hit receives1000. Integer points fall with timestamp error,
      // so a centred Great is worth more than either edge of the Great window.
      const { greatWindowMs, goodWindowMs } = this.settings;
      const points = judgment === 'Great'
        ? 1000 - Math.ceil(200 * errorMs / Math.max(1, greatWindowMs))
        : 799 - Math.ceil(449 * (errorMs - greatWindowMs) / Math.max(1, goodWindowMs - greatWindowMs));
      this.score += Math.max(350, points);
    }
    this.combo++;
    this.lastSuccessMs = judgedAtMs;
    this.flow = clamp(this.flow + this.settings.flowGain * (judgment === 'Great' ? 1.3 : 1));
    const impulse = assisted ? this.settings.assistImpulse : judgment === 'Great' ? this.settings.greatImpulse : this.settings.goodImpulse;
    this.progress = clamp(this.progress + impulse * (1 + Math.min(4, this.combo - 1) * this.settings.comboProgressBonus));
  }

  snapshot(): TimingSnapshot {
    return {
      kind: this.settings.kind, phase: this.phase, elapsedMs: this.elapsedMs,
      progress: this.progress, flow: this.flow, combo: this.combo, score: this.score,
      bestEligible: !this.assisted, cueIndex: this.cueIndex,
      cues: this.settings.cues.slice(this.cueIndex, this.cueIndex + 3).map(cue => ({ ...cue })),
      lastJudgment: this.lastJudgment, lastKey: this.lastKey,
      stroke: this.phase === 'running' ? clamp(1 - (this.elapsedMs - this.lastSuccessMs) / 650) : 0,
      assisted: this.assisted, paused: this.paused,
    };
  }
}

export function timingKey(key: string): CueKey | null {
  if (key === 'arrowleft' || key === 'a') return 'left';
  if (key === 'arrowup' || key === 'w') return 'up';
  if (key === 'arrowright' || key === 'd') return 'right';
  if (key === 'arrowdown' || key === 's') return 'down';
  return null;
}
