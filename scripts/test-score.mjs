import assert from 'node:assert/strict';
import { melodyPan, regions } from '../src/audio/score.ts';

const expected = ['italy', 'uk', 'vietnam', 'japan', 'tenerife', 'amsterdam'];
const voices = new Set(['felt', 'warm-keys', 'pluck', 'chime', 'nylon', 'air']);
assert.deepEqual(Object.keys(regions).sort(), [...expected].sort());

function phrase(score, bar) {
  const startsAt = bar * score.beatsPerBar;
  const endsAt = startsAt + score.beatsPerBar * 8;
  const lead = score.notes.filter(note => note.pan === melodyPan && note.start >= startsAt && note.start < endsAt);
  const tonic = lead.at(-1).pitch;
  return lead.map(note => note.pitch - tonic);
}

const original = phrase(regions.italy, 0);
assert.deepEqual(original.slice(0, 5), [4, 7, 4, 0, 2], 'The Italy theme begins with the recurring question');
assert.ok(original.every(note => note >= 0 && note <= 9), 'The complete tune fits within a sixth');
const openingProfiles = new Set();
const meters = new Set();
for (const region of expected) {
  const score = regions[region];
  const { beatsPerBar, loopBeats, secondsPerBeat, notes } = score;
  assert.equal(loopBeats / beatsPerBar, 16, `${region} plays the whole eight-bar tune twice`);
  assert.ok(loopBeats * secondsPerBeat >= 38 && loopBeats * secondsPerBeat <= 60, region);
  meters.add(beatsPerBar);
  for (const [index, note] of notes.entries()) {
    assert.ok(note.start >= (notes[index - 1]?.start ?? 0), `${region} starts in musical order`);
    assert.ok(note.duration > 0 && (loopBeats - note.start - note.duration) * secondsPerBeat > .43,
      `${region} leaves room for the loop tail`);
    assert.ok(Number.isInteger(note.pitch) && note.pitch >= 36 && note.pitch <= 96, region);
    assert.ok(voices.has(note.instrument) && note.velocity > 0 && note.velocity <= 1 && Math.abs(note.pan) <= 1, region);
  }

  for (const bar of [0, 8]) {
    const written = phrase(score, bar);
    const normalized = region === 'uk' ? written.map(note => note === 3 || note === 8 ? note + 1 : note) : written;
    assert.deepEqual(normalized, original, `${region} carries the complete Italy melody into its own key and meter`);
  }

  for (let bar = 0; bar < 8; bar++) {
    const first = bar * beatsPerBar;
    const measure = notes.filter(note => note.start >= first && note.start < first + beatsPerBar);
    const downbeat = measure.find(note => note.pan === melodyPan);
    assert.ok(measure.some(note => note.pan !== melodyPan && note.pitch % 12 === downbeat.pitch % 12),
      `${region} introduces bar ${bar + 1} with a melody note supported by its chord`);
  }

  const opening = notes.filter(note => note.start < beatsPerBar * 2);
  openingProfiles.add(JSON.stringify(opening.map(note => [note.pitch, note.start, note.instrument])));
}
assert.equal(openingProfiles.size, expected.length, 'The same tune opens with different rhythm, voicing and instruments');
assert.ok(meters.size >= 4, 'Regional arrangements change the beat grouping');
assert.ok(regions.italy.secondsPerBeat < .7, 'Italy opens with a gentle upbeat piano pulse');
console.log('PASS One complete Italy theme and six harmonized arrangements across four beat groupings.');
