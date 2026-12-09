import { regions, type Instrument, type Region, type ScoreNote } from './score';

const sampleRate = 24000;
const roomSeconds = 1.65;

interface Voice {
  partials: readonly number[];
  ratios?: readonly number[];
  attack: number;
  decay: number;
  release: number;
  stiffness: number;
  spread: number;
  hammer: number;
  level: number;
}

const instruments: Record<Instrument, Voice> = {
  felt: {
    partials: [1, .49, .30, .215, .13, .09, .055, .042, .027, .015],
    attack: .005, decay: .77, release: .27,
    stiffness: .00022, spread: .0018, hammer: .065, level: .64,
  },
  'warm-keys': {
    partials: [1, .14, .25, .055, .045, .023],
    attack: .017, decay: 1.12, release: .39,
    stiffness: .00002, spread: .0013, hammer: .018, level: .57,
  },
  pluck: {
    partials: [1, .68, .25, .21, .075, .082, .039, .035],
    attack: .004, decay: .46, release: .20,
    stiffness: .00003, spread: .0008, hammer: .042, level: .42,
  },
  chime: {
    partials: [1, .10, .20, .08, .031, .016],
    ratios: [1, 2, 2.74, 4.12, 5.38, 6.66],
    attack: .008, decay: .67, release: .34,
    stiffness: 0, spread: .0018, hammer: .024, level: .47,
  },
  nylon: {
    partials: [1, .53, .24, .26, .12, .077, .042, .027, .014],
    attack: .003, decay: .46, release: .18,
    stiffness: .000045, spread: .0026, hammer: .058, level: .55,
  },
  air: {
    partials: [1, .14, .23, .052, .017],
    attack: .24, decay: 2.45, release: .69,
    stiffness: 0, spread: .0038, hammer: 0, level: .39,
  },
};

function randomNoise(seed: number) {
  return () => {
    seed = Math.imul(1664525, seed) + 1013904223 | 0;
    return (seed >>> 0) / 0x80000000 - 1;
  };
}

/** Repeated notes share one modeled strike per pitch and instrument. */
function strike(pitch: number, name: ScoreNote['instrument'], duration: number): Float32Array {
  const voice = instruments[name];
  const frames = Math.ceil((duration + voice.release) * sampleRate);
  const wave = new Float32Array(frames);
  const fundamental = 440 * 2 ** ((pitch - 69) / 12);
  const registerDecay = Math.min(1.7, (235 / fundamental) ** .23);
  for (const [index, weight] of voice.partials.entries()) {
    const partial = voice.ratios?.[index] ?? index + 1;
    const hz = fundamental * partial * Math.sqrt(1 + voice.stiffness * partial ** 2);
    if (hz >= sampleRate * .46) break;
    const decay = voice.decay * registerDecay / (1 + index * .57);
    const step = 2 * Math.PI * hz / sampleRate;
    const spread = step * (1 + voice.spread * (index % 2 ? -1 : 1));
    const attenuation = Math.exp(-1 / (decay * sampleRate));
    const cos = Math.cos(step) * attenuation, sin = Math.sin(step) * attenuation;
    const cosSecond = Math.cos(spread) * attenuation, sinSecond = Math.sin(spread) * attenuation;
    const strength = weight * voice.level * (1 + index * fundamental / 5200) ** -.85;
    // Two close resonances give soft beating as the hammer's brighter partials fade.
    let a = strength * .76, b = 0, x = strength * .18, y = strength * .16;
    const stop = Math.min(frames, Math.ceil(decay * 9 * sampleRate));
    for (let frame = 0; frame < stop; frame++) {
      wave[frame] += b + y;
      const next = a * cos - b * sin, nextSecond = x * cosSecond - y * sinSecond;
      b = a * sin + b * cos; y = x * sinSecond + y * cosSecond;
      a = next; x = nextSecond;
    }
  }
  const noise = randomNoise(pitch * 733 + 51);
  const attack = Math.exp(-1 / (voice.attack * sampleRate));
  const hammerDecay = Math.exp(-1 / (.012 * sampleRate));
  let onset = 1, hammer = voice.hammer, felt = 0;
  for (let frame = 0; frame < frames; frame++) {
    felt += (noise() - felt) * .32;
    const fade = Math.min(1, (frames - 1 - frame) / (.15 * sampleRate));
    wave[frame] = (wave[frame] + felt * hammer) * (1 - onset) * fade;
    onset *= attack; hammer *= hammerDecay;
  }
  return wave;
}

function mixNote(channels: readonly [Float32Array, Float32Array], wave: Float32Array,
  note: ScoreNote, secondsPerBeat: number): void {
  const [left, right] = channels;
  const start = Math.round(note.start * secondsPerBeat * sampleRate);
  const held = Math.round(note.duration * secondsPerBeat * sampleRate);
  const release = Math.round(instruments[note.instrument].release * sampleRate);
  const end = Math.min(held + release, wave.length, left.length - start);
  const angle = (note.pan + 1) * Math.PI / 4;
  const leftPan = Math.cos(angle), rightPan = Math.sin(angle);
  let gain = Math.max(.001, note.velocity ** 1.42);
  const damper = (.0001 / gain) ** (1 / release);

  // Softer strikes damp the upper partials, even at the same written pitch.
  const cutoff = 1400 + 8400 * note.velocity ** 1.3;
  const step = 2 * Math.PI * cutoff / sampleRate;
  const cos = Math.cos(step), alpha = Math.sin(step) / 2;
  const b0 = (1 - cos) / (2 * (1 + alpha));
  const a1 = -2 * cos / (1 + alpha), a2 = (1 - alpha) / (1 + alpha);
  let previous = 0, previous2 = 0, filtered = 0, filtered2 = 0;
  for (let frame = 0; frame < end; frame++) {
    const sample = wave[frame];
    const output = b0 * (sample + 2 * previous + previous2) - a1 * filtered - a2 * filtered2;
    previous2 = previous; previous = sample;
    filtered2 = filtered; filtered = output;
    if (frame >= held) gain *= damper;
    const value = output * gain;
    left[start + frame] += value * leftPan;
    right[start + frame] += value * rightPan;
  }
}

function audioWorkBudget() {
  let started = performance.now();
  return async () => {
    if (performance.now() - started > 8) {
      await new Promise<void>(resolve => setTimeout(resolve, 0));
      started = performance.now();
    }
  };
}

/** Uneven stereo reflection times and damped returns soften the chord tails. */
async function addRoom(channels: readonly [Float32Array, Float32Array],
  yieldToGame: () => Promise<void>): Promise<Float32Array[]> {
  const wet = channels.map(channel => channel.slice());
  const reflections = [[.019, .054], [.039, -.035], [.059, .037], [.083, .032], [.127, .018]];
  for (const [speaker, output] of wet.entries()) {
    const dry = channels[speaker], other = channels[1 - speaker];
    for (const [index, [time, level]] of reflections.entries()) {
      const seconds = time + speaker * (index % 2 ? .011 : -.004);
      const delay = new Float32Array(Math.round(seconds * sampleRate));
      const feedback = Math.exp(-seconds * 8.1);
      let head = 0, damped = 0;
      for (let offset = 0; offset < output.length; offset += 65536) {
        const end = Math.min(output.length, offset + 65536);
        for (let frame = offset; frame < end; frame++) {
          const echo = delay[head];
          output[frame] += level * echo;
          damped += (echo - damped) * .39;
          delay[head] = dry[frame] * .83 + other[frame] * .17 + damped * feedback;
          if (++head === delay.length) head = 0;
        }
        await yieldToGame();
      }
    }
  }
  return wet;
}

/** Fold the room tail around the edit so playing a repeat cannot cut off a note. */
function makeLoop(context: AudioContext, rendered: readonly Float32Array[], frames: number): AudioBuffer {
  const loop = context.createBuffer(2, frames, sampleRate);
  let peak = 0, energy = 0;
  for (let ch = 0; ch < 2; ch++) {
    const source = rendered[ch], output = loop.getChannelData(ch);
    for (let i = 0; i < frames; i++) {
      const value = source[i] + (source[i + frames] ?? 0);
      output[i] = value;
      peak = Math.max(peak, Math.abs(value));
      energy += value * value;
    }
  }
  const rms = Math.sqrt(energy / (2 * frames));
  const gain = Math.min(.09 / Math.max(rms, .001), .76 / Math.max(peak, .001), 4);
  for (let ch = 0; ch < 2; ch++) {
    const output = loop.getChannelData(ch);
    for (let i = 0; i < output.length; i++) output[i] *= gain;
  }
  return loop;
}

export async function renderScore(context: AudioContext, region: Region): Promise<AudioBuffer> {
  const score = regions[region];
  const frames = Math.round(score.loopBeats * score.secondsPerBeat * sampleRate);
  const tail = Math.round((roomSeconds + .90) * sampleRate);
  const channels = [new Float32Array(frames + tail), new Float32Array(frames + tail)] as const;
  const samples = new Map<string, Float32Array>();
  const holds = new Map<string, number>();
  const yieldToGame = audioWorkBudget();

  for (const note of score.notes) {
    const key = `${note.instrument}:${note.pitch}`;
    holds.set(key, Math.max(holds.get(key) ?? 0, note.duration * score.secondsPerBeat));
  }

  for (const note of score.notes) {
    const key = `${note.instrument}:${note.pitch}`;
    let sample = samples.get(key);
    if (!sample) {
      sample = strike(note.pitch, note.instrument, holds.get(key)!);
      samples.set(key, sample);
    }
    mixNote(channels, sample, note, score.secondsPerBeat);

    // Sample generation yields while navigation and captions continue to run.
    await yieldToGame();
  }
  return makeLoop(context, await addRoom(channels, yieldToGame), frames);
}
