import type { DialogueLine, ScriptInterlude } from '../core/types';

/** A direction holds its own frame. Lines wait for the usual player advance. */
export class Interlude {
  beatIndex = 0;
  remainingMs = 0;
  elapsedMs = 0;
  beatMs = 0;
  finished = false;
  sharedSmile = false;
  destination: string | null = null;
  constructor(readonly source: ScriptInterlude) { this.seek(); }
  get beat() { return this.source.beats[this.beatIndex]; }
  get action() { return this.beat?.type === 'direction' ? this.beat.action : 'dialogue'; }
  get options() { return this.beat?.type === 'direction' ? this.beat.action_options : undefined; }
  get display() { return String(this.options?.display ?? ''); }
  get broadcast() { return String(this.options?.broadcast_caption ?? ''); }
  get line(): DialogueLine | undefined {
    return this.beat?.type === 'dialogue' && this.remainingMs === 0 ? this.beat : undefined;
  }
  get phoneOpacity() {
    return this.action === 'phone-vibrate' ? Math.min(1, this.beatMs / 180, this.remainingMs / 250) : 0;
  }
  advance(): void {
    if (!this.line || this.finished) return;
    this.beatIndex++;
    this.seek();
  }
  update(deltaMs: number): void {
    this.elapsedMs += deltaMs;
    this.beatMs += deltaMs;
    if (this.remainingMs <= 0) return;
    this.remainingMs = Math.max(0, this.remainingMs - deltaMs);
    if (!this.remainingMs && this.beat?.type === 'direction') { this.beatIndex++; this.seek(); }
  }
  private seek(): void {
    this.beatMs = 0;
    this.remainingMs = 0;
    if (!this.beat) { this.finished = true; return; }
    if (this.beat.type === 'dialogue') {
      if (this.beat.stage?.cue === 'shared-smile') this.sharedSmile = true;
      // The first two fragments of the announcement get their own silences.
      this.remainingMs = this.beat.stage?.duration_ms ?? 0;
      return;
    }
    switch (this.action) {
      case 'black-screen': this.remainingMs = this.display ? 1900 : 700; break;
      case 'scenery': this.remainingMs = this.broadcast ? 4500 : 2100; break;
      case 'phone': this.remainingMs = 620; break;
      case 'phone-vibrate': this.remainingMs = 1900; break;
      case 'answer-phone': this.remainingMs = 600; break;
      case 'transition':
        this.destination = String(this.options?.runtime_id);
        this.remainingMs = this.display ? 2100 : 420;
        break;
    }
  }
  snapshot() { return { id: this.source.id, beatIndex: this.beatIndex, display: this.display, phoneOpacity: this.phoneOpacity,
    sharedSmile: this.sharedSmile, elapsedMs: this.elapsedMs, remainingMs: this.remainingMs, action: this.action, broadcast: this.broadcast,
    line: this.line ? { speaker: this.line.speaker, text: this.line.text, delivery: this.line.delivery } : undefined,
    finished: this.finished }; }
}
