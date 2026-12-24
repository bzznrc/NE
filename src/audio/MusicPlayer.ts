import { GAME_SLUG } from '../core/identity';
import type { SceneTransition } from '../core/Game';
import type { Mode, StorageLike } from '../core/types';
import type { worlds } from '../content/worlds';
import type { Region } from './score';
import { renderScore } from './renderScore';

export const MUSIC_MUTE_KEY = `${GAME_SLUG}.music-muted`;

const regions = {
  'italian-roots': 'italy',
  turin: 'italy',
  england: 'uk',
  vietnam: 'vietnam',
  japan: 'japan',
  islands: 'tenerife',
  amsterdam: 'amsterdam',
} as const satisfies Record<(typeof worlds)[number]['id'], Region>;

const mix = { title: .45, world: .68, dialogue: .36, journey: .45 } satisfies Record<Mode, number>;
const crossfade = .13;
const blackFrameLevel = .12;
const silenceFade = .045;
const retainedScores = 2;

export function scoreRegion(worldId: string): Region | undefined {
  return Object.hasOwn(regions, worldId) ? regions[worldId as keyof typeof regions] : undefined;
}

interface Voice {
  region: Region;
  source: AudioBufferSourceNode;
  gain: GainNode;
  startedAt: number;
  duration: number;
}

// On iPadOS, the default Web Audio route can run silently in Silent Mode.
// Request the media channel for the score and release it on mute or blur.
function playbackSession(active: boolean): void {
  try {
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    const type = active ? 'playback' : 'auto';
    if (session && session.type !== type) session.type = type;
  } catch { /* The browser may restrict Audio Session access. Web Audio still works. */ }
}

function fade(param: AudioParam, next: number, when: number, seconds: number, eased = false): void {
  const level = param.value;
  if (typeof param.cancelAndHoldAtTime === 'function') param.cancelAndHoldAtTime(when);
  else {
    param.cancelScheduledValues(when);
    param.setValueAtTime(level, when);
  }
  if (seconds <= 0) { param.setValueAtTime(next, when); return; }
  if (eased) {
    param.linearRampToValueAtTime(level + (next - level) * .15625, when + seconds * .25);
    param.linearRampToValueAtTime(level + (next - level) * .84375, when + seconds * .75);
  }
  param.linearRampToValueAtTime(next, when + seconds);
}

/** Both hosts use one audio clock, independent from scene and activity clocks. */
export class MusicPlayer {
  private context?: AudioContext;
  private volume?: GainNode;
  private sceneVolume?: GainNode;
  private voice?: Voice;
  private region?: Region;
  private loading?: Region;
  private failedRegion?: Region;
  private readonly buffers = new Map<Region, AudioBuffer>();
  private mode: Mode = 'world';
  private transition?: SceneTransition;
  private appliedArrival?: boolean;
  private silent = false;
  private foreground = true;
  private disposed = false;
  private unavailable = false;
  private isMuted = false;
  private mixLevel = 0;

  constructor(private readonly storage?: StorageLike) {
    try { this.isMuted = storage?.getItem(MUSIC_MUTE_KEY) === '1'; }
    catch { /* An isolated or offline browser can deny preferences. */ }
  }

  get muted(): boolean { return this.isMuted; }

  setScene(worldId: string, mode: Mode, silent: boolean, transition?: SceneTransition): void {
    const region = scoreRegion(worldId);
    const previousTransition = this.transition;
    this.transition = transition;
    if (region === this.region && mode === this.mode && silent === this.silent &&
      transition?.arriving === previousTransition?.arriving && transition?.destinationWorld === previousTransition?.destinationWorld) return;
    if (region !== this.region) this.failedRegion = undefined;
    this.region = region;
    this.mode = mode;
    this.silent = silent;
    this.synchronize();
    if (this.voice && silent) {
      this.retire(this.voice, silenceFade);
      this.voice = undefined;
    }
  }

  /** Called directly from a trusted pointer or keyboard event. */
  unlock(): void {
    if (this.disposed || this.unavailable || this.muted || document.hidden) return;
    // A visible tap can precede Safari's focus event after an interruption.
    if (!this.foreground) {
      this.setForeground(true);
      if (this.context) return;
    }
    if (!this.context) {
      playbackSession(true);
      try {
        this.context = new AudioContext();
        this.context.onstatechange = () => {
          if (this.context?.state === 'running') this.synchronize();
        };
        this.volume = this.context.createGain();
        this.sceneVolume = this.context.createGain();
        this.volume.gain.value = 0;
        this.volume.connect(this.sceneVolume).connect(this.context.destination);
        this.updateTransition();
      } catch {
        playbackSession(false);
        this.unavailable = true;
        return;
      }
    }
    if (this.context.state === 'running') this.synchronize();
    else this.resume();
  }

  toggle(): void {
    this.applyStoredPreference(this.muted ? null : '1');
    try { this.storage?.setItem(MUSIC_MUTE_KEY, this.muted ? '1' : '0'); }
    catch { /* Continue to honor the preference for this session. */ }
    // The input handler unlocks on keydown, click or touchend. A touch
    // pointerdown that changes the preference may lack user activation.
    if (!this.muted) this.failedRegion = undefined;
  }

  applyStoredPreference(value: string | null): void {
    this.isMuted = value === '1';
    if (this.context) playbackSession(this.foreground && !this.muted);
    this.synchronize();
  }

  setForeground(active: boolean): void {
    if (this.disposed || active === this.foreground) return;
    this.foreground = active;
    if (this.context) playbackSession(active && !this.muted);
    if (active) this.resume();
    else {
      this.updateVolume(0);
      void this.context?.suspend().catch(() => undefined);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.buffers.clear();
    if (this.context) {
      this.context.onstatechange = null;
      playbackSession(false);
    }
    if (this.voice) this.retire(this.voice, 0);
    this.voice = undefined;
    void this.context?.close().catch(() => undefined);
  }

  snapshot() {
    const context = this.context;
    const voice = this.voice;
    const phase = this.muted ? 'muted'
      : this.silent ? 'silent'
      : this.unavailable || (this.region && this.failedRegion === this.region) ? 'unavailable'
      : !context ? 'locked'
      : !this.foreground || context.state !== 'running' ? 'paused'
      : voice && voice.region === this.region ? 'playing' : 'loading';
    return {
      region: this.region ?? null,
      playingRegion: voice?.region ?? null,
      phase,
      muted: this.muted,
      level: this.mixLevel,
      loopPosition: context && voice ? Math.max(0, context.currentTime - voice.startedAt) % voice.duration : null,
    };
  }

  private resume(): void {
    if (!this.context) return;
    void this.context.resume().then(() => this.synchronize()).catch(() => undefined);
  }

  private updateVolume(seconds: number): void {
    if (!this.context || !this.volume) return;
    const level = this.foreground && !this.muted && !this.silent && this.region ? mix[this.mode] : 0;
    if (level === this.mixLevel) return;
    this.mixLevel = level;
    fade(this.volume.gain, level, this.context.currentTime, seconds);
  }

  /** One eased envelope per half of the visual fade. Audio continues smoothly between frames. */
  private updateTransition(): void {
    if (!this.context || !this.sceneVolume || this.appliedArrival === this.transition?.arriving) return;
    const transition = this.transition;
    this.appliedArrival = transition?.arriving;
    fade(this.sceneVolume.gain, transition?.arriving === false ? blackFrameLevel : 1,
      this.context.currentTime, transition?.secondsRemaining ?? .07, true);
  }

  private synchronize(): void {
    if (this.disposed) return;
    this.updateTransition();
    this.updateVolume(this.silent ? silenceFade : this.muted ? .1 : .3);
    const { context, region } = this;
    if (!context || context.state !== 'running' || !this.foreground || this.muted) return;
    if (region && !this.silent && this.voice?.region !== region) {
      const buffer = this.buffers.get(region);
      if (buffer) {
        this.cache(region, buffer);
        this.play(region, buffer);
      } else {
        // A delayed render must not bring the former country's music into the new room.
        if (this.voice) this.retire(this.voice, silenceFade);
        this.voice = undefined;
        this.preload(region, context);
      }
    }
    if (this.transition?.arriving === false) this.preload(scoreRegion(this.transition.destinationWorld), context);
  }

  private preload(region: Region | undefined, context: AudioContext): void {
    if (region && !this.loading && this.failedRegion !== region && !this.buffers.has(region)) {
      void this.prepare(region, context);
    }
  }

  private async prepare(region: Region, context: AudioContext): Promise<void> {
    this.loading = region;
    try {
      const buffer = await renderScore(context, region);
      if (!this.disposed) this.cache(region, buffer);
    } catch {
      this.failedRegion = region;
    } finally {
      this.loading = undefined;
      this.synchronize();
    }
  }

  private cache(region: Region, buffer: AudioBuffer): void {
    this.buffers.delete(region);
    this.buffers.set(region, buffer);
    if (this.buffers.size <= retainedScores) return;
    const oldest = this.buffers.keys().next().value;
    if (oldest) this.buffers.delete(oldest);
  }

  private play(region: Region, buffer: AudioBuffer): void {
    const context = this.context!;
    const source = context.createBufferSource();
    const gain = context.createGain();
    const now = context.currentTime;
    const previous = this.voice;
    const seconds = previous ? crossfade : .28;
    source.buffer = buffer;
    source.loop = true;
    source.connect(gain);
    gain.connect(this.volume!);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(1, now + seconds);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
    source.start(now);
    this.voice = { region, source, gain, startedAt: now, duration: buffer.duration };
    if (previous) this.retire(previous, crossfade);
  }

  private retire(voice: Voice, seconds: number): void {
    const now = this.context!.currentTime;
    fade(voice.gain.gain, 0, now, seconds);
    voice.source.stop(now + seconds);
  }
}
