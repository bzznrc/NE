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
  catch (error) { results.push({ name, pass: false, error: String(error) }); console.error('FAIL', name, error.message); }
}
const loaded = readMasterScriptSource();
const document = loaded.document;
const scriptedScenes = document.acts.flatMap(act => act.scenes);
const sections = scriptedScenes.flatMap(scene => scene.sections);
const beats = sections.flatMap(section => section.beats);
const runtime = () => vm.runInNewContext(bundle('src/content/scenes.ts'));
const normalize = value => JSON.parse(JSON.stringify(value));

test('The canonical kebab-case YAML is the only live script file', () => {
  assert.equal(path.basename(MASTER_SCRIPT_PATH), 'story-script.yaml');
  assert.equal(fs.existsSync('src/content/NO_EXPIRATION_DATE_SCRIPT_V2.yaml'), false);
  const legacy = fs.readdirSync('src/content').filter(name => /script.*\.(?:ya?ml|json)$/i.test(name));
  assert.deepEqual(legacy, ['story-script.yaml']);
  assert.equal(document.title, GAME_NAME);
  assert.equal(document.schema, SCRIPT_SCHEMA);
});

test('Only archival import accepts the former script namespace', () => {
  const legacy = structuredClone(document);
  legacy.schema = 'no-expiration-date/dialogue-script/v1';
  const source = stringify(legacy);
  assert.throws(() => parseMasterScript(source), /unsupported script schema/);
  assert.equal(parseMasterScript(source, 'archived master', { requireBindings: false }).schema, legacy.schema);
});
test('Every one of the17 existing settings has a unique runtime binding', () => {
  assert.equal(scriptedScenes.length, 17);
  assert.equal(new Set(scriptedScenes.map(scene => scene.runtime_id)).size, 17);
  assert.deepEqual(scriptedScenes.map(scene => scene.number), Array.from({ length: 17 }, (_, index) => index + 1));
});
test('All authored beats retain one monolingual text field and exact presentation metadata', () => {
  for (const beat of beats) {
    assert.equal(typeof beat.text, 'string');
    assert.ok(beat.text.length);
    assert.equal(Object.hasOwn(beat, 'it'), false);
    assert.equal(Object.hasOwn(beat, 'en'), false);
    if (beat.type === 'dialogue') assert.equal(typeof beat.speaker, 'string');
    if (beat.delivery !== undefined) assert.equal(typeof beat.delivery, 'string');
  }
});
test('Source fingerprint follows the actual UTF8 master bytes', () => {
  assert.equal(loaded.sourceHash, scriptSourceHash(fs.readFileSync(MASTER_SCRIPT_PATH, 'utf8')));
  assert.equal(loaded.sourceHash.length, 64);
});
test('Strict YAML parsing rejects duplicate keys instead of silently replacing text', () => {
  assert.throws(() => parseMasterScript(loaded.source + '\ntitle: Conflicting duplicate\n'), /unique|same key|duplicate/i);
});
test('Missing runtime IDs fail at the build boundary', () => {
  const bad = structuredClone(document); delete bad.acts[0].scenes[0].runtime_id;
  assert.throws(() => parseMasterScript(stringify(bad)), /runtime_id/);
});
test('A malformed spoken value cannot be silently coerced into dialogue', () => {
  const bad = structuredClone(document);
  bad.acts[0].scenes[0].sections[0].beats.find(beat => beat.type === 'dialogue').text = 42;
  assert.throws(() => parseMasterScript(stringify(bad)), /invalid beat/);
});
test('Invalid event cue timing and meal phases fail at the shared source boundary', () => {
  for (const stage of [{ meal: 'invented-phase' }, { cue: 'shout', duration_ms: -10 }, { cue: 'shout', duration_ms: 'fast' }]) {
    const bad = structuredClone(document);
    bad.acts[0].scenes[0].sections[0].beats.find(beat => beat.type === 'dialogue').stage = stage;
    assert.throws(() => parseMasterScript(stringify(bad)), /invalid meal phase|invalid stage duration_ms/);
  }
});
test('Dropping a setting fails the master-script build check', () => {
  const bad = structuredClone(document); bad.acts.at(-1).scenes.pop();
  assert.throws(() => parseMasterScript(stringify(bad)), /17 existing settings/);
});
test('Raw location modules contain no fallback dialogue dictionaries or writer helper', () => {
  for (const file of fs.readdirSync('src/content/worlds', { recursive: true }).filter(file => file.endsWith('.ts'))) {
    const source = fs.readFileSync(path.join('src/content/worlds', file), 'utf8');
    assert.ok(!/\bdialogues\s*[:=]|\blines\s*\(/.test(source), file);
  }
  assert.ok(!/export function lines\(/.test(fs.readFileSync('src/content/sceneHelpers.ts', 'utf8')));
});
test('All runtime scenes receive exactly their master sections and beat references', () => {
  const { sceneList } = runtime();
  assert.equal(sceneList.length, scriptedScenes.length);
  for (const scene of sceneList) {
    const source = scriptedScenes.find(item => item.runtime_id === scene.location.id);
    assert.ok(source, scene.location.id);
    assert.deepEqual(normalize(scene.script), source);
    assert.deepEqual(Object.keys(scene.dialogues), source.sections.map(section => section.id));
    for (const section of source.sections) {
      const sequence = scene.dialogues[section.id];
      assert.deepEqual(normalize(sequence.beats), section.beats);
      assert.deepEqual(normalize(sequence.lines), section.beats.filter(beat => beat.type === 'dialogue'));
    }
  }
});
test('Every section trigger and all18 stable memories map to existing runtime content', () => {
  const { sceneList, memories } = runtime();
  assert.equal(memories.length, 18);
  assert.equal(new Set(memories.map(memory => memory.id)).size, 18);
  for (const scene of sceneList) {
    for (const section of scene.script.sections) {
      assert.ok(section.interactions.length, `${scene.location.id}/${section.id}`);
      for (const id of section.interactions) assert.ok(scene.location.interactions.some(interaction => interaction.id === id), id);
      for (const id of section.memory_ids) assert.ok(scene.memories.some(memory => memory.id === id), id);
    }
  }
});

/** One-time migration audit. Ordinary future script edits are permitted: the
 * default regression suite validates the current master, not frozen old prose.
 */
if (process.argv.includes('--verify-import')) {
  const original = fs.readFileSync('.tools/script-master-original.yaml', 'utf8');
  const before = parseMasterScript(original, 'original supplied master', { requireBindings: false });
  // NE is the full project name. Only document branding/namespace changes here;
  // every spoken beat and direction remains part of the exact recursive audit.
  before.title = GAME_NAME;
  before.schema = SCRIPT_SCHEMA;
  // Explicit author decisions from the scripted-event pass. These are the ONLY
  // authored-source exceptions; every spoken value and all other beats remain
  // recursively compared with the supplied master.
  const birthday = before.acts.flatMap(act => act.scenes).find(scene => scene.id === 'london-vonder-common-room');
  assert.equal(birthday.sections[0].title, "Scene: Nur's birthday party, January 2026.");
  birthday.sections[0].title = "Scene: Nur's birthday party, January 2025.";
  const apartment = before.acts.flatMap(act => act.scenes).find(scene => scene.id === 'amsterdam-apartment');
  const lastBox = apartment.sections.find(section => section.title === 'Scene B: The last box.');
  const photographIndex = lastBox.beats.findIndex(beat => beat.text === 'They put the photograph somewhere in the apartment.');
  const [photograph] = lastBox.beats.splice(photographIndex, 1);
  const keepsakesIndex = lastBox.beats.findIndex(beat => beat.text === 'The player finishes arranging the remaining keepsakes.');
  lastBox.beats.splice(keepsakesIndex + 1, 0, photograph);
  const project = data => {
    const result = structuredClone(data);
    for (const act of result.acts) for (const scene of act.scenes) {
      delete scene.runtime_id;
      for (const section of scene.sections) {
        delete section.id; delete section.interactions; delete section.memory_ids;
        for (const beat of section.beats) { delete beat.action; delete beat.action_options; delete beat.stage; }
      }
    }
    return result;
  };
  test('One-time import preserves all source content except NE metadata, the authorized birthday year and photograph-last staging order', () => {
    assert.deepEqual(project(document), before);
  });
  test('One-time import keeps location/catalog content outside authorized date, Castle targets and Amsterdam navigation', () => {
    const beforeLayout = JSON.parse(fs.readFileSync('.tools/script-layout-before.json', 'utf8'));
    const common = beforeLayout.find(scene => scene.location.id === 'vonder-common');
    common.location.date = 'January 2025';
    common.memories.find(memory => memory.id === 'vonder-birthday').subtitle = 'Wembley / January 2025';
    // The new in-room events rebind only these inspect targets. The walking
    // corridor, collision geometry, travel links and all other targets stay exact.
    const hall = beforeLayout.find(scene => scene.location.id === 'castle-top-rope').location;
    hall.obstacles.push({ x: 1234, y: 796, w: 68, h: 42 });
    for (const interaction of hall.interactions) {
      if (interaction.id === 'ropes') Object.assign(interaction, { position: { x: 920, y: 850 }, marker: { x: 916, y: 338 }, hit: { x: 835, y: 285, w: 165, h: 250 } });
      if (interaction.id === 'group' || interaction.id === 'progress') Object.assign(interaction, { position: { x: 1000, y: 875 }, marker: { x: 1162, y: 425 }, hit: { x: 1080, y: 340, w: 165, h: 235 } });
    }
    const { sceneList } = runtime();
    const comparable = scene => {
      const location = normalize(scene.location);
      // The current user explicitly opened Amsterdam's foreground promenade.
      // Its measured geometry has its own navigation/contact regressions; this
      // historical source audit still compares every label, ID, link and caption.
      if (location.id === 'amsterdam-canal') {
        delete location.walkArea; delete location.spawn; delete location.companionSpawn;
        for (const interaction of location.interactions) {
          if (interaction.id === 'canal' || interaction.id === 'bicycles') {
            delete interaction.position; delete interaction.marker; delete interaction.hit;
          }
        }
      }
      for (const interaction of location.interactions) {
        delete interaction.sequence;
        // The original generic Toya control contradicted the master's wasp.
        // Only its superseded UI label is exempt; its stable ID and geometry stay exact.
        if (location.id === 'toya-lake' && interaction.id === 'bees' && interaction.label === 'Remember the bees') {
          interaction.label = 'Replay scene';
        }
      }
      return { location, protagonist: scene.protagonist, companion: scene.companion,
        activity: scene.activity, coast: normalize(scene.coast ?? null), memories: normalize(scene.memories),
        observations: (Array.isArray(scene.observations) ? scene.observations : Object.keys(scene.observations)).sort(),
        nextScene: scene.nextScene };
    };
    assert.deepEqual(normalize(sceneList.map(comparable)), normalize(beforeLayout.map(comparable)));
  });
  fs.mkdirSync('tests/results/script-integration', { recursive: true });
  fs.writeFileSync('tests/results/script-integration/source-preservation.json', JSON.stringify({
    originalSha256: scriptSourceHash(original), finalSha256: loaded.sourceHash,
    method: 'Parsed complete original document compared recursively after removing technical bindings/actions/staging metadata. Only NE title/schema branding, the author-approved birthday2025 date and photograph-last direction order are applied to the baseline; all spoken content and all other authored fields remain exact.',
    authorizedChanges: ['NE document title/header and ne/dialogue-script/v1 technical namespace.', 'Birthday section January2026 toJanuary2025 and corresponding location/memory chronology metadata.', 'Amsterdam remaining-keepsakes direction before photograph placement so the photograph completes the sequence.', 'Castle ropes/group/progress inspect targets rebound to staged wall actors and safe existing-floor approach points; one small Namrata foot-space obstacle is added. All travel links stay exact. The current art-refinement request additionally opens Amsterdam foreground walkArea/spawns and canal/bicycles approach/marker geometry; all labels, stable IDs, links and memory copy stay exact.'],
    counts: { scenes: scriptedScenes.length, sections: sections.length,
      dialogue: beats.filter(beat => beat.type === 'dialogue').length,
      directions: beats.filter(beat => beat.type === 'direction').length },
    checks: results.filter(result => result.name.startsWith('One-time')),
  }, null, 2));
}
fs.mkdirSync('tests/results', { recursive: true });
fs.writeFileSync('tests/results/script-source-report.json', JSON.stringify({
  total: results.length, passed: results.filter(result => result.pass).length, results,
  sourceHash: loaded.sourceHash,
}, null, 2));
if (results.some(result => !result.pass)) process.exitCode = 1;
