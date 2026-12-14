import { VonderPlatformer, vonderControls } from './VonderPlatformer';

export const platformerInstructions = 'Boost each other to the switch, ride the lift and reach the door together. Nur: A/D and W. Enrico: arrow keys.';
type Phase = 'practice' | 'running' | 'complete';

/** The television's clock, keys and short checkpoint recovery. */
export class PlatformSession {
  phase: Phase = 'practice';
  elapsedMs = 0;
  paused = false;
  private recoverAtMs = 0;
  private readonly held = new Set<string>();
  private readonly level = new VonderPlatformer();

  constructor(private timestampMs = 0) {}

  get failed(): boolean { return this.recoverAtMs > 0; }

  start(timestampMs: number): void {
    this.update(timestampMs);
    if (this.phase === 'practice' && !this.paused) this.phase = 'running';
  }

  setPaused(paused: boolean, timestampMs: number): void {
    this.update(timestampMs);
    if (paused !== this.paused) {
      this.held.clear();
      this.level.clearJumps();
    }
    this.paused = paused;
  }

  pressKey(rawKey: string, timestampMs: number, repeat = false): boolean {
    const key = rawKey.toLowerCase();
    const control = vonderControls.find(player => player.left === key || player.right === key || player.jump === key);
    if (!control && key !== 'enter') return false;
    this.update(timestampMs);
    if (repeat || this.paused || this.failed || this.phase === 'complete' || this.held.has(key)) return true;
    this.held.add(key);
    this.phase = 'running';
    if (key === control?.jump) this.level.queueJump(vonderControls.indexOf(control), this.elapsedMs);
    return true;
  }

  releaseKey(key: string): void { this.held.delete(key.toLowerCase()); }

  update(timestampMs: number): void {
    if (!Number.isFinite(timestampMs) || timestampMs < this.timestampMs) return;
    let remaining = Math.min(.25, (timestampMs - this.timestampMs) / 1000);
    this.timestampMs = timestampMs;
    if (remaining === 0 || this.paused || this.phase !== 'running') return;
    const [nur, enrico] = vonderControls;
    const axis = (controls: typeof nur | typeof enrico) =>
      Number(this.held.has(controls.right)) - Number(this.held.has(controls.left));
    const axes = [axis(nur), axis(enrico)] as const;
    while (remaining > .000001) {
      const step = Math.min(1 / 120, remaining);
      remaining -= step;
      this.elapsedMs += step * 1000;
      if (this.failed) {
        if (this.elapsedMs >= this.recoverAtMs) {
          this.level.resetAfterFall();
          this.recoverAtMs = 0;
        }
        continue;
      }
      const event = this.level.step(step, this.elapsedMs, axes);
      if (event === 'finish') {
        this.phase = 'complete';
        this.held.clear();
        return;
      }
      if (event === 'fall') {
        this.recoverAtMs = this.elapsedMs + 900;
        this.held.clear();
        this.level.clearJumps();
        return;
      }
    }
  }

  snapshot() {
    return { phase: this.phase, elapsedMs: this.elapsedMs, paused: this.paused, failed: this.failed,
      ...this.level.snapshot() };
  }
}

export type PlatformSessionSnapshot = ReturnType<PlatformSession['snapshot']>;
