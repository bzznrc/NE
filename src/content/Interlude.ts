import type { DialogueLine, ScriptInterlude } from '../core/types';
import { effectOpacity, holdEffect, releaseEffect, updateEffects, type SceneEffects } from '../systems/SceneEffects';

/** Non-explorable source beats. No map, synthetic dialogue or memory is added. */
export class Interlude {
  beatIndex = 0;
  remainingMs = 0;
  elapsedMs = 0;
  display = '';
  private readonly effects: SceneEffects<'caller'> = {};
  finished = false;
  destination: string | null = null;
  constructor(readonly source: ScriptInterlude) { this.seek(); }
  get line(): DialogueLine | undefined {
    const beat = this.source.beats[this.beatIndex];
    return beat?.type === 'dialogue' ? beat : undefined;
  }
  get phoneOpacity(): number { return effectOpacity(this.effects, 'caller'); }
  advance(): void {
    if (!this.line || this.finished) return;
    this.beatIndex++;
    this.seek();
  }
  update(deltaMs: number): void {
    this.elapsedMs += deltaMs;
    updateEffects(this.effects, deltaMs);
    if (this.effects.caller === undefined) this.display = '';
    if (this.remainingMs <= 0) return;
    this.remainingMs = Math.max(0, this.remainingMs - deltaMs);
    if (this.remainingMs === 0) { this.beatIndex++; this.seek(); }
  }
  private seek(): void {
    while (this.beatIndex < this.source.beats.length) {
      const beat = this.source.beats[this.beatIndex];
      if (beat.type === 'dialogue') return;
      switch (beat.action) {
        case 'black-screen': this.remainingMs = 700; return;
        case 'phone-vibrate':
          this.display = String(beat.action_options?.display ?? '');
          if (this.display) holdEffect(this.effects, 'caller');
          this.remainingMs = 1600; return;
        case 'answer-phone':
          releaseEffect(this.effects, 'caller');
          this.remainingMs = 500; return;
        case 'transition': this.destination = String(beat.action_options?.runtime_id ?? ''); break;
      }
      this.beatIndex++;
    }
    this.finished = true;
  }
  snapshot() { return { id: this.source.id, beatIndex: this.beatIndex, display: this.display, phoneOpacity: this.phoneOpacity,
    elapsedMs: this.elapsedMs, remainingMs: this.remainingMs,
    line: this.line ? { speaker: this.line.speaker, text: this.line.text, delivery: this.line.delivery } : undefined,
    finished: this.finished }; }
}
