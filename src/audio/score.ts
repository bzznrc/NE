/** Original music for NE. Pitch values are MIDI notes. Timing is in the written subdivision. */
export type Region = 'italy' | 'uk' | 'vietnam' | 'japan' | 'tenerife' | 'amsterdam';
export type Instrument = 'felt' | 'warm-keys' | 'pluck' | 'chime' | 'nylon' | 'air';

export interface ScoreNote {
  pitch: number;
  start: number;
  duration: number;
  velocity: number;
  instrument: Instrument;
  pan: number;
}

export interface RegionScore {
  secondsPerBeat: number;
  beatsPerBar: number;
  loopBeats: number;
  notes: readonly ScoreNote[];
}

type MelodyNote = readonly [onset: number, interval: number, duration: number, velocity: number];
type RhythmNote = readonly [onset: number, chordNote: 0 | 1 | 2 | 3, duration: number, velocity: number];
type Chord = readonly [bass: number, lower: number, middle: number, upper: number];

export const melodyPan = .04;

// A short question, followed by the same opening with an answer. Intervals
// are relative to the tonic so the whole tune can travel to another key.
const call = [[0, 4, .86, .70], [1, 7, .43, .73], [1.50, 4, .41, .65],
  [2, 0, .85, .66], [3, 2, .79, .61]] as const satisfies readonly MelodyNote[];
const echo = [[0, 4, 1.77, .68], [2, 2, .84, .63], [3, 0, .80, .62]] as const satisfies readonly MelodyNote[];
const theme: readonly (readonly MelodyNote[])[] = [
  call,
  echo,
  [[0, 5, .82, .68], [1, 9, .43, .74], [1.50, 7, .43, .66], [2, 5, .85, .67], [3, 4, .79, .61]],
  [[0, 2, 2.85, .65]],
  call,
  echo,
  [[0, 5, .83, .67], [1, 4, .83, .62], [2, 2, 1.68, .64]],
  [[0, 0, 3.28, .65]],
];

// Bass and three upper voices, in semitones from the tonic. Each accented
// melody note is voiced into its chord. Neighbor notes connect those accents.
const major: readonly Chord[] = [
  [-24, -12, -8, -5], [-15, -12, -8, -5], [-19, -12, -7, -3], [-17, -10, -7, -1],
  [-20, -12, -8, -5], [-15, -12, -8, -5], [-17, -10, -7, -1], [-24, -12, -8, -5],
];
const minor: readonly Chord[] = [
  [-24, -12, -9, -5], [-16, -12, -9, -5], [-19, -12, -7, -4], [-17, -10, -7, -1],
  [-21, -12, -9, -5], [-16, -12, -9, -5], [-17, -10, -7, -1], [-24, -12, -9, -5],
];
const open: readonly Chord[] = [
  [-24, -12, -5, -8], [-15, -8, -5, -12], [-19, -12, -7, -3], [-17, -10, -5, -1],
  [-24, -12, -5, -8], [-15, -8, -5, -12], [-17, -10, -7, -1], [-24, -12, -5, -8],
];

const piano = [[.02, 0, .98, .51], [.18, 1, 1.47, .31], [.22, 2, 1.46, .32], [.26, 3, 1.41, .28],
  [2.03, 1, .95, .40], [2.23, 2, 1.28, .30], [2.28, 3, 1.21, .29]] as const satisfies readonly RhythmNote[];
const pianoReprise = [[.02, 0, 1.33, .47], [.24, 1, 1.72, .29], [.30, 2, 1.60, .32], [.37, 3, 1.52, .29],
  [2.03, 1, 1.56, .38], [2.22, 3, 1.28, .30]] as const satisfies readonly RhythmNote[];
const waltz = [[.03, 0, 1.02, .50], [1.03, 1, .73, .31], [1.07, 2, .70, .31], [1.10, 3, .67, .28],
  [2.02, 1, .71, .29], [2.06, 3, .70, .29]] as const satisfies readonly RhythmNote[];
const stillWater = [[.05, 0, 3.26, .47], [.56, 1, 1.89, .26], [.65, 2, 1.82, .26],
  [3.04, 2, 1.39, .33], [3.30, 3, 1.35, .29]] as const satisfies readonly RhythmNote[];
const chimePulse = [[.04, 0, 2.46, .45], [1.04, 1, .92, .28], [2.05, 2, .80, .29],
  [3.07, 3, 1.04, .35], [4.08, 2, .86, .27], [5.06, 1, .79, .23]] as const satisfies readonly RhythmNote[];
const nylon = [[.015, 0, .94, .50], [.28, 1, .45, .29], [.76, 2, .54, .34], [1.46, 3, .64, .31],
  [2.26, 1, .77, .39], [2.80, 2, .44, .29], [3.30, 3, .56, .30]] as const satisfies readonly RhythmNote[];
const broadChords = [[.02, 0, 3.11, .43], [.15, 1, 3.00, .29], [.23, 2, 2.89, .29], [.31, 3, 2.73, .25],
  [2.71, 2, 1.03, .22]] as const satisfies readonly RhythmNote[];
const cadence = [[.04, 0, 2.82, .42], [.25, 1, 2.65, .25], [.34, 2, 2.50, .26], [.42, 3, 2.39, .22]] as const satisfies readonly RhythmNote[];

interface Arrangement {
  tonic: number;
  secondsPerBeat: number;
  beatsPerBar: number;
  /** Written half-beat positions. This keeps the melody's phrasing through the meter change. */
  grid: readonly [number, number, number, number, number, number, number, number, number];
  lead: Instrument;
  accompaniment: Instrument;
  harmony: readonly Chord[];
  rhythm: readonly RhythmNote[];
  reprise?: readonly RhythmNote[];
  air?: { level: number; onReprise?: true };
  minorMode?: true;
}

function arrange(profile: Arrangement): RegionScore {
  const { secondsPerBeat, beatsPerBar } = profile;
  const loopBeats = beatsPerBar * theme.length * 2;
  const end = loopBeats - .44 / secondsPerBeat;
  const notes: ScoreNote[] = [];
  function add(bar: number, onset: number, interval: number, duration: number,
    velocity: number, instrument: Instrument, pan: number): void {
    const start = bar * beatsPerBar + onset;
    const available = Math.min(duration, end - start);
    if (available > 0) notes.push({ pitch: profile.tonic + interval, start, duration: available, velocity, instrument, pan });
  }
  function position(beat: number): number {
    const half = beat * 2, step = Math.min(7, Math.floor(half));
    return profile.grid[step] + (profile.grid[step + 1] - profile.grid[step]) * (half - step);
  }

  for (let bar = 0; bar < theme.length * 2; bar++) {
    const measure = bar % theme.length, reprise = bar >= theme.length;
    const chord = profile.harmony[measure];
    for (const [onset, interval, duration, velocity] of theme[measure]) {
      const start = position(onset);
      const note = profile.minorMode && (interval === 4 || interval === 9) ? interval - 1 : interval;
      add(bar, start, note, position(onset + duration) - start, velocity * (reprise ? .96 : 1), profile.lead, melodyPan);
    }

    const ending = measure === theme.length - 1;
    const rhythm = ending ? cadence : reprise && profile.reprise ? profile.reprise : profile.rhythm;
    const meterScale = ending ? beatsPerBar / 4 : 1;
    for (const [onset, tone, duration, velocity] of rhythm) {
      add(bar, onset * meterScale, chord[tone], duration * meterScale, velocity, profile.accompaniment, tone === 0 ? -.14 : -.09);
    }

    if (profile.air && (!profile.air.onReprise || reprise)) {
      add(bar, .25, chord[1], beatsPerBar - .5, profile.air.level, 'air', -.27);
      add(bar, .42, chord[2], beatsPerBar - .64, profile.air.level * .78, 'air', .28);
    }
  }

  notes.sort((a, b) => a.start - b.start);
  return { secondsPerBeat, beatsPerBar, loopBeats, notes };
}

export const regions: Readonly<Record<Region, RegionScore>> = {
  italy: arrange({ tonic: 65, secondsPerBeat: .67, beatsPerBar: 4, grid: [.04, .51, 1.01, 1.51, 2.02, 2.52, 3.02, 3.52, 4],
    lead: 'felt', accompaniment: 'felt', harmony: major, rhythm: piano, reprise: pianoReprise }),
  uk: arrange({ tonic: 64, secondsPerBeat: .89, beatsPerBar: 3, grid: [.06, .48, 1.01, 1.27, 1.55, 1.80, 2.03, 2.54, 3],
    lead: 'felt', accompaniment: 'warm-keys', harmony: minor, rhythm: waltz, air: { level: .19, onReprise: true }, minorMode: true }),
  vietnam: arrange({ tonic: 60, secondsPerBeat: .66, beatsPerBar: 5, grid: [.18, .63, 1.24, 1.90, 3.01, 3.52, 4.12, 4.63, 5],
    lead: 'pluck', accompaniment: 'warm-keys', harmony: open, rhythm: stillWater, air: { level: .25 } }),
  japan: arrange({ tonic: 74, secondsPerBeat: .405, beatsPerBar: 6, grid: [.07, .75, 1.55, 2.27, 3.06, 3.84, 4.55, 5.27, 6],
    lead: 'chime', accompaniment: 'felt', harmony: major, rhythm: chimePulse }),
  tenerife: arrange({ tonic: 69, secondsPerBeat: .646, beatsPerBar: 4, grid: [.19, .58, 1.12, 1.64, 2.19, 2.66, 3.18, 3.61, 4],
    lead: 'nylon', accompaniment: 'nylon', harmony: major, rhythm: nylon }),
  amsterdam: arrange({ tonic: 63, secondsPerBeat: .91, beatsPerBar: 4, grid: [.11, .63, 1.19, 1.70, 2.11, 2.65, 3.12, 3.64, 4],
    lead: 'warm-keys', accompaniment: 'felt', harmony: open, rhythm: broadChords, air: { level: .27 } }),
};
