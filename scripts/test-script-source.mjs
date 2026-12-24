import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { stringify } from 'yaml';
import { bundle } from './build-portable.mjs';
import { MASTER_SCRIPT_PATH, parseMasterScript, readMasterScriptSource, scriptSourceHash } from './script-source.mjs';
import { GAME_NAME, SCRIPT_SCHEMA } from '../src/core/identity.ts';

const results = [];
function test(name, run) {
  try { run(); results.push({ name, pass: true }); console.log('PASS', name); }
  catch (error) { results.push({ name, pass: false, error: String(error) }); console.error('FAIL', name, error); }
}
const loaded = readMasterScriptSource(), document = loaded.document;
const sourceScenes = document.acts.flatMap(act => act.scenes);
const sections = sourceScenes.flatMap(scene => scene.sections);
const plain = value => JSON.parse(JSON.stringify(value));
const { sceneList, memories } = vm.runInNewContext(bundle('src/content/scenes.ts'));

test('Both hosts compile the V4 YAML as the sole live dialogue source', () => {
  assert.equal(path.basename(MASTER_SCRIPT_PATH), 'story-script-v4.yaml');
  assert.deepEqual(fs.readdirSync('src/content').filter(name => /\.ya?ml$/i.test(name)), ['story-script-v4.yaml']);
  assert.match(fs.readFileSync('src/content/masterScript.ts', 'utf8'), /from '.\/story-script-v4.yaml'/);
  assert.equal(document.title, GAME_NAME); assert.equal(document.schema, SCRIPT_SCHEMA); assert.equal(document.revision, 'v4');
  assert.equal(loaded.sourceHash, scriptSourceHash(fs.readFileSync(MASTER_SCRIPT_PATH, 'utf8')));
});
test('The television and scripted climb have their authored return and climb line', () => {
  assert.deepEqual(sourceScenes.filter(scene => scene.activity_completion).map(scene => scene.activity_completion), [
    { kind: 'platformer' }, { kind: 'climb', dialogue: { speaker: 'Enrico', text: 'Taaac brava!' } },
  ]);
});
test('All 17 runtime settings bind their exact V4 sections and retain all 18 legacy memory IDs', () => {
  assert.equal(sceneList.length, 17); assert.equal(new Set(sourceScenes.map(scene => scene.runtime_id)).size, 17);
  assert.equal(memories.length, 18); assert.equal(new Set(memories.map(memory => memory.id)).size, 18);
  for (const scene of sceneList) {
    const source = sourceScenes.find(item => item.runtime_id === scene.location.id);
    assert.deepEqual(plain(scene.script), source);
    assert.deepEqual(Object.keys(scene.dialogues), source.sections.map(section => section.id));
    for (const section of source.sections) {
      assert.deepEqual(plain(scene.dialogues[section.id].beats), section.beats);
      assert.deepEqual(plain(scene.dialogues[section.id].lines), section.beats.filter(beat => beat.type === 'dialogue'));
      assert.deepEqual(section.memory_ids, []);
      for (const id of section.interactions) assert.ok(scene.location.interactions.some(item => item.id === id));
    }
  }
});
test('Turin apartment and Castle entry staging are authored separately from player buttons', () => {
  const scene = id => sourceScenes.find(item => item.runtime_id === id);
  assert.deepEqual(scene('turin-square').sections, []);
  const [welcome, stay] = scene('turin-apartment').sections.filter(section => section.trigger === 'entry');
  assert.match(welcome.beats.find(beat => beat.speaker === 'Nur').text, /240 metri quadri/);
  assert.match(stay.beats[0].text, /rimango qualche giorno/);
  assert.ok([welcome, stay].every(section => section.trigger === 'entry' && section.interactions.length === 0));
  const yingruo = scene('castle-top-rope').sections[0];
  assert.equal(yingruo.trigger, 'entry');
  assert.deepEqual(yingruo.interactions, ['ropes']);
  assert.deepEqual(yingruo.beats.filter(beat => beat.entry_only).map(beat => beat.text), ['Trovata.']);
  assert.ok(!loaded.source.includes('arrival-bags'));
});
test('WIP/TBD remains directional and optional activities never become story requirements', () => {
  for (const section of sections.filter(section => ['wip', 'tbd'].includes(section.review_status)))
    assert.ok(section.beats.every(beat => beat.type === 'direction'));
  const beach = sourceScenes.find(scene => scene.runtime_id === 'tenerife-coast');
  assert.equal(beach.sections.find(section => section.id === 'water-intro').beats.some(beat => beat.type === 'dialogue'), true);
  for (const id of ['surf', 'windsurf']) assert.equal(beach.sections.find(section => section.id === id).optional, true);
  assert.equal(sourceScenes.find(scene => scene.runtime_id === 'vonder-common').sections[0].gameplay, undefined);
});
test('Story flow revisits Vonder before Japan then places the call between Tenerife and Amsterdam', () => {
  const flow = document.story_flow;
  const visits = flow.filter(step => step.runtime_id === 'vonder-apartment');
  assert.equal(visits.length, 2); assert.deepEqual(visits[0].sections, ['home-routine', 'games', 'kitchen-photo']); assert.deepEqual(visits[1].sections, ['barilla']);
  const later = flow.indexOf(visits[1]);
  assert.deepEqual(flow.slice(later-4,later+2).map(step=>step.runtime_id),
    ['vonder-common','tokyo-night','castle-garden','castle-top-rope','vonder-apartment','osaka-sushi']);
  assert.equal(flow[later + 5].id, 'uniqlo-call'); assert.equal(flow[later + 6].runtime_id, 'amsterdam-canal');
  assert.equal(document.interludes.length, 3); assert.equal(document.interludes[0].kind, 'non_explorable');
  assert.deepEqual(document.interludes[2].beats.filter(beat => beat.type === 'dialogue').map(beat => beat.text),
    ['Enrico...', 'Uniqlo...', 'MI HANNO PRESAAAHHH!', 'DAAAJEEE!']);
});
test('Eight illustration cues follow the dialogue, visits and dates of the V4 route', () => {
  const cues = sections.flatMap(section => section.beats.filter(beat => beat.action === 'memory-photo')
    .map(beat => [section.id, beat.action_options]));
  assert.deepEqual(cues, [
    ['weekend', { cue: 'sirmione' }],
    ['windsor-photos', { cue: 'windsor' }],
    ['visit', { cue: 'turin' }],
    ['stadium-photo', { cue: 'wembley' }],
    ['kitchen-photo', { cue: 'vonder-kitchen' }],
    ['party-photo', { cue: 'vonder-friends' }],
    ['castle-photo', { cue: 'castle' }],
    ['reunions', { cue: 'osaka', captions: ['2024', '2025', '2026'] }],
  ]);
  const byId = id => sections.find(section => section.id === id);
  assert.deepEqual(document.story_flow[0].sections, ['greet', 'weekend', 'depart']);
  assert.equal(byId('weekend').trigger, 'entry');
  assert.deepEqual(sections.filter(item => item.trigger === 'exit').map(item => item.id),
    ['depart', 'windsor-photos', 'stadium-photo', 'kitchen-photo', 'party-photo', 'castle-photo', 'reunions']);
  for (const id of ['weekend', 'party-photo']) assert.deepEqual(byId(id).interactions, []);
  assert.equal(byId('visit').beats.at(-2).action, 'timelapse');
  assert.equal(byId('party-photo').beats.at(-2).speaker, 'Candice');
  assert.equal(byId('sushi').beats.at(-1).action, 'care');
  assert.equal(document.interludes.some(scene => scene.beats.some(beat => beat.action === 'memory-photo')), false);
});
test('The strict build boundary rejects duplicate keys, malformed speech, missing scenes and broken flow', () => {
  assert.throws(() => parseMasterScript(loaded.source + '\ntitle: Duplicate\n'), /unique|duplicate|same key/i);
  const section = (data, id) => data.acts.flatMap(act => act.scenes).flatMap(scene => scene.sections).find(item => item.id === id);
  for (const mutate of [
    data => data.acts[0].scenes[0].sections[0].beats[1].text = 42,
    data => delete data.acts[0].scenes[0].runtime_id,
    data => data.acts.at(-1).scenes.pop(),
    data => data.story_flow[0].sections = ['unknown-section'],
    data => data.story_flow[0].runtime_id = 'new-map',
    data => section(data, 'weekend').interactions = ['weekend'],
    data => section(data, 'party-photo').interactions = ['photo'],
    data => section(data, 'party-photo').beats.at(-1).action_options.on_exit = true,
    data => section(data, 'windsor-photos').beats.at(-1).action_options.cue = 'unknown-photo',
    data => section(data, 'reunions').beats.at(-1).action_options.captions.reverse(),
    data => data.acts[0].scenes[0].sections[2].interactions = ['exit'],
    data => data.story_flow[0].sections.reverse(),
    data => data.story_flow[1].sections.reverse(),
    data => section(data, 'phone').interactions = ['phone'],
    data => delete section(data, 'home').trigger,
    data => section(data, 'book').beats[0].action_options.duration_ms = 0,
    data => data.revision = 'v3',
    data => data.acts[0].scenes[0].sections[0].beats[1].entry_only = true,
    data => data.interludes[0].beats[3].speaker = '',
  ]) { const bad = structuredClone(document); mutate(bad); assert.throws(() => parseMasterScript(stringify(bad))); }
});
test('No fallback dialogue lives in world geometry modules or translations', () => {
  for (const file of fs.readdirSync('src/content/worlds', { recursive: true }).filter(file => file.endsWith('.ts')))
    assert.ok(!/\bdialogues\s*[:=]|\blines\s*\(/.test(fs.readFileSync(path.join('src/content/worlds', file), 'utf8')), file);
  for (const beat of sections.flatMap(section => section.beats)) {
    assert.equal(typeof beat.text, 'string'); assert.equal(Object.hasOwn(beat, 'it'), false); assert.equal(Object.hasOwn(beat, 'en'), false);
  }
});
test('The spring call cuts straight to Turin and Amsterdam closes on the dinner callback', () => {
  const spring = document.interludes.find(item => item.beats.some(beat => beat.action_options?.runtime_id === 'turin-square'));
  assert.ok(spring.beats.some(beat => beat.text === 'We congiunta, ci ricongiungiamo?'));
  assert.equal(spring.beats.at(-1).action_options.display, undefined);
  const home = sections.find(section => section.id === 'unpack').beats.filter(beat => beat.type === 'dialogue');
  assert.equal(home[0].text, "Mi fa ancora un po' strano essere qua.");
  assert.deepEqual(home.slice(-3).map(line=>line.text), ['Che facciamo da mangiare?', 'Riso e verdure?', 'Yup.']);
});

test('Silent reading, five timelapse frames and the quiet ending are preserved', () => {
  const reading = sourceScenes.find(scene => scene.runtime_id === 'windsor-long-walk').sections.find(section => section.id === 'book');
  assert.ok(reading.beats.every(beat => beat.type === 'direction')); assert.equal(reading.beats[0].action_options.silent, true);
  assert.equal(reading.beats[0].action_options.duration_ms, 5000);
  const lapse = sourceScenes.find(scene => scene.runtime_id === 'turin-apartment').sections.flatMap(section => section.beats).find(beat => beat.action === 'timelapse');
  assert.equal(lapse.action_options.frames, 5);
  const final = sourceScenes.find(scene => scene.runtime_id === 'amsterdam-apartment').sections[0].beats.at(-1);
  assert.equal(final.action, 'pause');
  assert.equal(final.action_options.display, 'to a happy new life');
});
fs.mkdirSync('tests/results/v4', { recursive: true });
const report = { total: results.length, passed: results.filter(result => result.pass).length, sourceHash: loaded.sourceHash,
  authoritativeSource: 'src/content/story-script-v4.yaml', settings: sourceScenes.length, sections: sections.length,
  pendingNarrative: sections.filter(section => ['wip','tbd','provisional'].includes(section.review_status)).map(section => ({id:section.id,status:section.review_status})), results };
fs.writeFileSync('tests/results/v4/source-preservation.json', JSON.stringify(report, null, 2));
fs.writeFileSync('tests/results/script-source-report.json', JSON.stringify(report, null, 2));
if (results.some(result => !result.pass)) process.exitCode = 1;
