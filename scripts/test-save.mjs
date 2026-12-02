import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { bundle } from './build-portable.mjs';
const { SaveStore, SAVE_KEY, decodeSave, migrateLegacySave } = vm.runInNewContext(bundle('src/systems/SaveStore.ts'));
const { Game } = vm.runInNewContext(bundle('src/core/Game.ts'));
const { sceneList, memories } = vm.runInNewContext(bundle('src/content/scenes.ts'));
const LEGACY_SCHEMA6_KEY = 'no-expiration-date.v06';
const LEGACY_SCHEMA4_KEY = 'no-expiration-date.v04';
const checks = [];
function test(name, run) {
  try { run(); checks.push({ name, pass: true }); console.log('PASS', name); }
  catch (error) { checks.push({ name, pass: false, error: String(error) }); console.error('FAIL', name, error); }
}
const save = () => ({ version: 6, sceneId: 'tenerife-coast', visited: ['modena-2019', 'tenerife-coast'], memories: ['modena-evenings', 'future-stable-memory'], scenes: { 'tenerife-coast': { completedConversation: true, observations: ['boards'], player: { x: 600, y: 800 } } } });
const plain = value => JSON.parse(JSON.stringify(value));
function memoryStorage(entries = []) {
  const data = new Map(entries), reads = [], writes = [], removals = [];
  return {
    data, reads, writes, removals,
    getItem(key) { reads.push(key); return data.get(key) ?? null; },
    setItem(key, value) { writes.push(key); data.set(key, value); },
    removeItem(key) { removals.push(key); data.delete(key); },
  };
}
function completeSave() {
  return plain({
    version: 6,
    sceneId: 'amsterdam-apartment',
    visited: sceneList.map(scene => scene.location.id),
    memories: memories.map(memory => memory.id),
    scenes: Object.fromEntries(sceneList.map(scene => [scene.location.id, {
      completedConversation: true,
      observations: Object.keys(scene.observations),
      player: scene.location.spawn,
      scriptSections: scene.script.sections.map(section => section.id),
    }])),
    activityBests: { climb: 41000, canoe: 22000, surf: 13000, windsurf: 34000 },
  });
}
test('Schema6 round trip preserves all memories, visits and observations', () => {
  const map = new Map(); const storage = { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value), removeItem: key => map.delete(key) };
  const store = new SaveStore(storage); assert.equal(store.save(save()), true);
  assert.deepEqual(JSON.parse(JSON.stringify(store.load())), save());
});
test('Missing, malformed and wrong-version saves fail safely', () => {
  for (const value of [null, {}, [], { ...save(), version: 99 }, { ...save(), scenes: [] }, { ...save(), memories: [3] }]) assert.equal(decodeSave(value), null);
  assert.equal(new SaveStore().load(), null);
  assert.equal(new SaveStore(memoryStorage()).load(), null);
  assert.equal(new SaveStore({ getItem: () => '{broken' }).load(), null);
});
test('A bad scene cannot erase other valid progress', () => {
  const data = save(); data.scenes.bad = { completedConversation: true, observations: 7 };
  assert.ok(decodeSave(data).scenes['tenerife-coast']); assert.equal(decodeSave(data).scenes.bad, undefined);
});
test('Invalid positions are discarded and duplicate IDs normalized', () => {
  const data = save(); data.scenes['tenerife-coast'].player.x = Infinity; data.memories.push('modena-evenings');
  const result = decodeSave(data); assert.equal(result.scenes['tenerife-coast'].player, undefined); assert.equal(result.memories.length, 2);
});
test('Legacy v4 completion explicitly migrates to schema6', () => {
  const result = migrateLegacySave({ version: 4, sceneId: 'modena-2019', completedConversation: true, observations: ['board'], player: { x: 340, y: 835 } });
  assert.equal(result.version, 6); assert.equal(result.memories[0], 'modena-evenings'); assert.equal(result.scenes['modena-2019'].player.x, 340);
});
test('Corrupt current save recovers a valid legacy save', () => {
  const store = new SaveStore({ getItem: key => key.endsWith('v06') ? '{bad' : JSON.stringify({ version: 4, sceneId: 'modena-2019', completedConversation: true }) });
  assert.equal(store.load().memories[0], 'modena-evenings');
});
test('Denied storage and quota errors remain safe', () => {
  const store = new SaveStore({ getItem() { throw Error(); }, setItem() { throw Error(); }, removeItem() { throw Error(); } });
  assert.equal(store.load(), null); assert.equal(store.save(save()), false);
  assert.equal(new SaveStore().save(save()), false);
});
test('Transient activity and UI state never enters schema6', () => {
  assert.equal(decodeSave({ ...save(), timing: { progress: .7 }, journey: {} }).timing, undefined);
});
test('Unknown and inherited scene names recover in Modena without losing memories', () => {
  for (const sceneId of ['unknown-future-place', '__proto__', 'constructor']) {
    const data = { ...save(), sceneId };
    const game = new Game({ getItem: key => key.endsWith('v06') ? JSON.stringify(data) : null, setItem() {} });
    assert.equal(game.location.id, 'modena-2019');
    assert.ok(game.progress.memories.includes('future-stable-memory'));
    game.travel('__proto__'); assert.equal(game.isTransitioning, false);
  }
});
test('Retired preferences are dropped while schema6 memories and visits survive', () => {
  const value = { ...save(), reducedMotion: true, muted: false };
  const result = decodeSave(value);
  assert.equal(result.version, 6);
  assert.equal(Object.hasOwn(result, 'reducedMotion'), false);
  assert.equal(Object.hasOwn(result, 'muted'), false);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), save());
});

test('Optional activity Best records round trip without changing schema or story data',()=>{
  const value={...save(),activityBests:{climb:40000,canoe:1200,surf:0,windsurf:7300}};
  const map=new Map(),storage={getItem:key=>map.get(key)??null,setItem:(key,data)=>map.set(key,data)};
  const store=new SaveStore(storage);assert.equal(store.save(value),true);
  assert.deepEqual(JSON.parse(JSON.stringify(store.load())),value);
  assert.equal(store.load().version,6);
});

test('Missing old Best fields remain optional and never erase existing schema6 progress',()=>{
  const value=save(),decoded=decodeSave(value);assert.equal(decoded.activityBests,undefined);
  assert.deepEqual(JSON.parse(JSON.stringify(decoded)),value);
});

test('Corrupt, inherited and unknown Best entries are ignored independently',()=>{
  for(const activityBests of [null,[],true,{climb:-1,canoe:NaN,surf:1.5,windsurf:Infinity},
    {climb:1000001,canoe:40000,other:9000,__proto__:{surf:8800}}]){
    const decoded=decodeSave({...save(),activityBests});assert.ok(decoded);
    assert.deepEqual(JSON.parse(JSON.stringify(decoded.memories)),save().memories);
    assert.equal(decoded.activityBests?.canoe,activityBests?.canoe===40000?40000:undefined);
    assert.equal(decoded.activityBests?.surf,undefined);assert.equal(decoded.activityBests?.other,undefined);
  }
});
test('Optional script section completion round trips with stable IDs in schema6',()=>{
  const value=save();value.scenes['tenerife-coast'].scriptSections=['water-intro','future-section','water-intro'];
  const decoded=decodeSave(value);assert.equal(decoded.version,6);
  assert.deepEqual(JSON.parse(JSON.stringify(decoded.scenes['tenerife-coast'].scriptSections)),['water-intro','future-section']);
  assert.deepEqual(JSON.parse(JSON.stringify(decoded.memories)),value.memories);
});
test('Malformed optional section fields cannot erase valid old scene progress',()=>{
  for(const scriptSections of [null,{},[3],['greet',false]]){
    const value=save();value.scenes['tenerife-coast'].scriptSections=scriptSections;
    const decoded=decodeSave(value);assert.ok(decoded);assert.equal(decoded.scenes['tenerife-coast'].scriptSections,undefined);
    assert.equal(decoded.scenes['tenerife-coast'].completedConversation,true);
    assert.deepEqual(JSON.parse(JSON.stringify(decoded.memories)),value.memories);
  }
});

test('NE saves write only the canonical ne.v06 key', () => {
  assert.equal(SAVE_KEY, 'ne.v06');
  const storage = memoryStorage([
    [LEGACY_SCHEMA6_KEY, 'original schema6 backup'],
    [LEGACY_SCHEMA4_KEY, 'original schema4 backup'],
  ]);
  assert.equal(new SaveStore(storage).save(save()), true);
  assert.deepEqual(storage.writes, [SAVE_KEY]);
  assert.deepEqual(JSON.parse(storage.data.get(SAVE_KEY)), save());
  assert.equal(storage.data.get(LEGACY_SCHEMA6_KEY), 'original schema6 backup');
  assert.equal(storage.data.get(LEGACY_SCHEMA4_KEY), 'original schema4 backup');
  assert.deepEqual(storage.removals, []);
});

test('Old schema6 key migrates all 18 memories, 17 visits, sections and activity Bests intact', () => {
  const value = completeSave();
  assert.equal(value.memories.length, 18);
  assert.equal(value.visited.length, 17);
  const legacyRaw = JSON.stringify(value, null, 2);
  const oldestRaw = JSON.stringify({ version: 4, sceneId: 'modena-2019', completedConversation: false });
  const storage = memoryStorage([[LEGACY_SCHEMA6_KEY, legacyRaw], [LEGACY_SCHEMA4_KEY, oldestRaw]]);
  assert.deepEqual(plain(new SaveStore(storage).load()), value);
  assert.deepEqual(JSON.parse(storage.data.get(SAVE_KEY)), value);
  assert.deepEqual(storage.writes, [SAVE_KEY]);
  assert.equal(storage.data.get(LEGACY_SCHEMA6_KEY), legacyRaw);
  assert.equal(storage.data.get(LEGACY_SCHEMA4_KEY), oldestRaw);
  assert.deepEqual(storage.removals, []);
});

test('Valid non-empty canonical progress wins without reading or rewriting older saves', () => {
  const current = { ...save(), activityBests: { climb: 123 } };
  const canonicalRaw = JSON.stringify(current, null, 2);
  const storage = memoryStorage([
    [SAVE_KEY, canonicalRaw], [LEGACY_SCHEMA6_KEY, JSON.stringify(completeSave())],
  ]);
  assert.deepEqual(plain(new SaveStore(storage).load()), current);
  assert.deepEqual(storage.reads, [SAVE_KEY]);
  assert.deepEqual(storage.writes, []);
  assert.equal(storage.data.get(SAVE_KEY), canonicalRaw);
});

test('A valid fresh canonical save also takes precedence over an older completed game', () => {
  const current = { version: 6, sceneId: 'modena-2019', memories: [], visited: [], scenes: {} };
  const storage = memoryStorage([
    [SAVE_KEY, JSON.stringify(current)], [LEGACY_SCHEMA6_KEY, JSON.stringify(completeSave())],
  ]);
  assert.deepEqual(plain(new SaveStore(storage).load()), current);
  assert.deepEqual(storage.writes, []);
});

test('Missing, empty, corrupt and unsupported canonical saves recover the old schema6 key', () => {
  const legacyRaw = JSON.stringify(save(), null, 2);
  for (const raw of [undefined, '', '{bad', 'null', '{}', JSON.stringify({ ...save(), version: 99 })]) {
    const storage = memoryStorage([[LEGACY_SCHEMA6_KEY, legacyRaw]]);
    if (raw !== undefined) storage.data.set(SAVE_KEY, raw);
    assert.deepEqual(plain(new SaveStore(storage).load()), save());
    assert.deepEqual(JSON.parse(storage.data.get(SAVE_KEY)), save());
    assert.equal(storage.data.get(LEGACY_SCHEMA6_KEY), legacyRaw);
    assert.deepEqual(storage.removals, []);
  }
});

test('Schema4 fallback migrates only its original progress when both schema6 keys are unusable', () => {
  const original = {
    version: 4, sceneId: 'modena-2019', completedConversation: true,
    observations: ['board'], player: { x: 340, y: 835 },
  };
  const originalRaw = JSON.stringify(original, null, 2);
  for (const schema6Raw of [undefined, '{bad', JSON.stringify({ ...save(), version: 5 })]) {
    const storage = memoryStorage([[SAVE_KEY, '{bad'], [LEGACY_SCHEMA4_KEY, originalRaw]]);
    if (schema6Raw !== undefined) storage.data.set(LEGACY_SCHEMA6_KEY, schema6Raw);
    const result = new SaveStore(storage).load();
    assert.deepEqual(plain(result), plain(migrateLegacySave(original)));
    assert.deepEqual(JSON.parse(storage.data.get(SAVE_KEY)), plain(result));
    assert.equal(result.scenes['modena-2019'].scriptSections, undefined);
    assert.equal(result.activityBests, undefined);
    assert.equal(storage.data.get(LEGACY_SCHEMA4_KEY), originalRaw);
    assert.deepEqual(storage.removals, []);
  }
});

test('An old schema6 save takes precedence over the older single-scene schema4 save', () => {
  const storage = memoryStorage([
    [LEGACY_SCHEMA6_KEY, JSON.stringify(save())],
    [LEGACY_SCHEMA4_KEY, JSON.stringify({ version: 4, sceneId: 'modena-2019', completedConversation: true })],
  ]);
  assert.deepEqual(plain(new SaveStore(storage).load()), save());
  assert.equal(storage.reads.includes(LEGACY_SCHEMA4_KEY), false);
});

test('An inaccessible canonical key can recover legacy progress without replacing unseen data', () => {
  const canonicalRaw = JSON.stringify(completeSave());
  const storage = memoryStorage([[SAVE_KEY, canonicalRaw], [LEGACY_SCHEMA6_KEY, JSON.stringify(save())]]);
  const getItem = storage.getItem;
  storage.getItem = key => {
    if (key === SAVE_KEY) throw Error('read denied');
    return getItem(key);
  };
  assert.deepEqual(plain(new SaveStore(storage).load()), save());
  assert.equal(storage.data.get(SAVE_KEY), canonicalRaw);
  assert.deepEqual(storage.writes, []);
});

test('A denied old schema6 read does not prevent independent schema4 recovery', () => {
  const original = { version: 4, sceneId: 'modena-2019', completedConversation: false };
  const storage = memoryStorage([[LEGACY_SCHEMA4_KEY, JSON.stringify(original)]]);
  const getItem = storage.getItem;
  storage.getItem = key => {
    if (key === LEGACY_SCHEMA6_KEY) throw Error('read denied');
    return getItem(key);
  };
  assert.deepEqual(plain(new SaveStore(storage).load()), plain(migrateLegacySave(original)));
  assert.deepEqual(JSON.parse(storage.data.get(SAVE_KEY)), plain(migrateLegacySave(original)));
});

test('A failed migration write still returns all recovered progress and can retry later', () => {
  const value = completeSave(), legacyRaw = JSON.stringify(value);
  const storage = memoryStorage([[SAVE_KEY, '{bad'], [LEGACY_SCHEMA6_KEY, legacyRaw]]);
  const setItem = storage.setItem;
  storage.setItem = () => { throw Error('quota exceeded'); };
  const store = new SaveStore(storage);
  assert.deepEqual(plain(store.load()), value);
  assert.equal(storage.data.get(SAVE_KEY), '{bad');
  assert.equal(storage.data.get(LEGACY_SCHEMA6_KEY), legacyRaw);
  storage.setItem = setItem;
  assert.deepEqual(plain(store.load()), value);
  assert.deepEqual(JSON.parse(storage.data.get(SAVE_KEY)), value);
  assert.deepEqual(storage.removals, []);
});

test('A failed ordinary save preserves the last canonical value and all legacy backups', () => {
  const canonicalRaw = JSON.stringify(save()), legacyRaw = JSON.stringify(completeSave());
  const storage = memoryStorage([[SAVE_KEY, canonicalRaw], [LEGACY_SCHEMA6_KEY, legacyRaw]]);
  storage.setItem = () => { throw Error('quota exceeded'); };
  const store = new SaveStore(storage);
  assert.equal(store.save(completeSave()), false);
  assert.equal(storage.data.get(SAVE_KEY), canonicalRaw);
  assert.equal(storage.data.get(LEGACY_SCHEMA6_KEY), legacyRaw);
  assert.deepEqual(plain(store.load()), save());
});

test('After migration, canonical saves stay authoritative across later loads and writes', () => {
  const legacyRaw = JSON.stringify(completeSave());
  const storage = memoryStorage([[LEGACY_SCHEMA6_KEY, legacyRaw]]);
  const store = new SaveStore(storage);
  store.load();
  assert.equal(store.save(save()), true);
  assert.deepEqual(plain(new SaveStore(storage).load()), save());
  assert.equal(storage.data.get(LEGACY_SCHEMA6_KEY), legacyRaw);
  assert.equal(storage.writes.every(key => key === SAVE_KEY), true);
  assert.deepEqual(storage.removals, []);
});
test('V2 route, interlude and platformer records are additive schema6 data', () => {
  const data = { ...save(), storyFlowIndex: 14, completedInterludes: ['uniqlo-call', 'future-interlude'], activityBests: { platformer: 1234 } };
  const decoded = plain(decodeSave(data));
  assert.equal(decoded.storyFlowIndex, 14); assert.deepEqual(decoded.completedInterludes, data.completedInterludes);
  assert.equal(decoded.activityBests.platformer, 1234); assert.deepEqual(decoded.memories, data.memories);
  for (const bad of [null, -1, 1.5, 1000, '14']) {
    const recovered = decodeSave({ ...data, storyFlowIndex: bad, completedInterludes: [4] });
    assert.equal(recovered.storyFlowIndex, undefined); assert.equal(recovered.completedInterludes, undefined);
    assert.deepEqual([...recovered.memories], data.memories); assert.deepEqual([...recovered.visited], data.visited);
  }
});
fs.mkdirSync('tests/results', { recursive: true });
fs.writeFileSync('tests/results/save-report.json', JSON.stringify({ total: checks.length, passed: checks.filter(x => x.pass).length, checks }, null, 2));
if (checks.some(x => !x.pass)) process.exitCode = 1;
