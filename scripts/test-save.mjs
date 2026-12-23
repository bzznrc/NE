import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { bundle } from './build-portable.mjs';
const { SaveStore, SAVE_KEY, decodeSave } = vm.runInNewContext(bundle('src/systems/SaveStore.ts'));
const { Game } = vm.runInNewContext(bundle('src/core/Game.ts'));
const { sceneList, memories } = vm.runInNewContext(bundle('src/content/scenes.ts'));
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
test('Schema6 round trip uses only ne.v06 for all memories, visits, sections and records', () => {
  assert.equal(SAVE_KEY, 'ne.v06');
  const storage = memoryStorage(), store = new SaveStore(storage), value = completeSave();
  assert.equal(value.memories.length, 18);
  assert.equal(value.visited.length, 17);
  assert.equal(store.save(plain(value)), true);
  assert.deepEqual(plain(store.load()), value);
  assert.deepEqual(storage.reads, [SAVE_KEY, SAVE_KEY]);
  assert.deepEqual(storage.writes, [SAVE_KEY]);
  assert.deepEqual(storage.removals, []);
});
test('Missing, malformed and wrong-version saves fail safely', () => {
  for (const value of [null, {}, [], { ...save(), version: 99 }, { ...save(), scenes: [] }, { ...save(), memories: [3] }]) assert.equal(decodeSave(value), null);
  for (const raw of [null, '', '{bad', 'null', '{}', JSON.stringify({ ...save(), version: 99 })]) {
    const storage = memoryStorage([[SAVE_KEY, raw]]);
    assert.equal(new SaveStore(storage).load(), null);
    assert.deepEqual(storage.reads, [SAVE_KEY]);
    assert.deepEqual(storage.writes, []);
    assert.deepEqual(storage.removals, []);
  }
});
test('A bad scene cannot erase other valid progress', () => {
  const data = save(); data.scenes.bad = { completedConversation: true, observations: 7 };
  assert.ok(decodeSave(data).scenes['tenerife-coast']); assert.equal(decodeSave(data).scenes.bad, undefined);
});
test('Invalid positions are discarded and duplicate IDs normalized', () => {
  const data = save(); data.scenes['tenerife-coast'].player.x = Infinity; data.memories.push('modena-evenings');
  const result = decodeSave(data); assert.equal(result.scenes['tenerife-coast'].player, undefined); assert.equal(result.memories.length, 2);
});
test('Unavailable storage fails safely', () => {
  const store = new SaveStore();
  assert.equal(store.load(), null);
  assert.equal(store.save(save()), false);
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
  assert.deepEqual(plain(store.load()),plain(value));
  assert.equal(store.load().version,6);
});

test('Missing Best fields remain optional and never erase existing schema6 progress',()=>{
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
test('Malformed optional section fields cannot erase valid scene progress',()=>{
  for(const scriptSections of [null,{},[3],['greet',false]]){
    const value=save();value.scenes['tenerife-coast'].scriptSections=scriptSections;
    const decoded=decodeSave(value);assert.ok(decoded);assert.equal(decoded.scenes['tenerife-coast'].scriptSections,undefined);
    assert.equal(decoded.scenes['tenerife-coast'].completedConversation,true);
    assert.deepEqual(JSON.parse(JSON.stringify(decoded.memories)),value.memories);
  }
});

test('A failed save preserves the current slot and a later write can retry', () => {
  const storage = memoryStorage([[SAVE_KEY, JSON.stringify(save())]]);
  const store = new SaveStore(storage), setItem = storage.setItem;
  storage.setItem = () => { throw Error('quota exceeded'); };
  assert.equal(store.save(completeSave()), false);
  assert.deepEqual(plain(store.load()), save());
  storage.setItem = setItem;
  assert.equal(store.save(completeSave()), true);
  const merged = store.load();
  assert.ok(merged.memories.includes('future-stable-memory'));
  assert.equal(merged.activityBests.climb, 41000);
});

test('Route, interlude and platformer records round trip', () => {
  const data = { ...save(), storyFlowIndex: 17, completedInterludes: ['uniqlo-call', 'future-interlude'], activityBests: { platformer: 1234 } };
  const decoded = plain(decodeSave(data));
  assert.equal(decoded.storyFlowIndex, 17); assert.deepEqual(decoded.completedInterludes, data.completedInterludes);
  assert.equal(decoded.activityBests.platformer, 1234); assert.deepEqual(decoded.memories, data.memories);
  for (const bad of [null, -1, 1.5, 1000, '14']) {
    const recovered = decodeSave({ ...data, storyFlowIndex: bad, completedInterludes: [4] });
    assert.equal(recovered.storyFlowIndex, undefined); assert.equal(recovered.completedInterludes, undefined);
    assert.deepEqual([...recovered.memories], data.memories); assert.deepEqual([...recovered.visited], data.visited);
  }
});
test('Interleaved writers retain both sets of stable IDs, completed sections and maximum records',()=>{
  const storage=memoryStorage([[SAVE_KEY,JSON.stringify(save())]]),a=new SaveStore(storage),b=new SaveStore(storage);
  const one=a.load(),two=b.load();
  one.memories.push('future-a');one.visited.push('unknown-a');one.completedInterludes=['interlude-a'];
  one.scenes['tenerife-coast'].scriptSections=['section-a'];one.scenes['tenerife-coast'].observations.push('observation-a');
  one.scenes['tenerife-coast'].completedActions=['activity:surf'];
  one.activityBests={surf:7000,climb:300};a.save(one);
  two.memories.push('future-b');two.visited.push('unknown-b');two.completedInterludes=['interlude-b'];
  two.scenes['tenerife-coast'].completedConversation=false;two.scenes['tenerife-coast'].scriptSections=['section-b'];
  two.scenes['tenerife-coast'].completedActions=['activity:windsurf'];
  two.scenes['tenerife-coast'].observations.push('observation-b');two.activityBests={surf:100,climb:800};b.save(two);
  const merged=a.load();
  for(const id of ['future-a','future-b'])assert.ok(merged.memories.includes(id));
  for(const id of ['unknown-a','unknown-b'])assert.ok(merged.visited.includes(id));
  assert.deepEqual(plain(merged.completedInterludes),['interlude-a','interlude-b']);
  assert.deepEqual(plain(merged.scenes['tenerife-coast'].scriptSections),['section-a','section-b']);
  assert.deepEqual(plain(merged.scenes['tenerife-coast'].completedActions),['activity:surf','activity:windsurf']);
  assert.deepEqual(plain(merged.scenes['tenerife-coast'].observations),['boards','observation-a','observation-b']);
  assert.equal(merged.scenes['tenerife-coast'].completedConversation,true);
  assert.deepEqual(plain(merged.activityBests),{surf:7000,climb:800});
  assert.ok(two.memories.includes('future-a'),'the writer also imports the merged progress');
});

test('A stale scene save cannot replace checkpoints in a different scene',()=>{
  const value=save();value.scenes['amsterdam-apartment']={completedConversation:false,observations:[],player:{x:700,y:800}};
  const storage=memoryStorage([[SAVE_KEY,JSON.stringify(value)]]),a=new SaveStore(storage),b=new SaveStore(storage);
  const one=a.load(),two=b.load();one.sceneId='amsterdam-apartment';one.storyFlowIndex=20;
  one.scenes['amsterdam-apartment'].player={x:1000,y:800};a.save(one);
  two.scenes['tenerife-coast'].player={x:640,y:830};b.save(two);
  const result=b.load();assert.deepEqual(plain(result.scenes['amsterdam-apartment'].player),{x:1000,y:800});
  assert.deepEqual(plain(result.scenes['tenerife-coast'].player),{x:640,y:830});
});

test('A stale page-close save merges progress while retaining the latest place, visit and positions',()=>{
  const storage=memoryStorage([[SAVE_KEY,JSON.stringify(save())]]),a=new SaveStore(storage),b=new SaveStore(storage);
  const one=a.load(),two=b.load();one.sceneId='vonder-apartment';one.storyFlowIndex=13;
  one.scenes['vonder-apartment']={completedConversation:false,observations:[],player:{x:420,y:850}};a.save(one);
  two.memories.push('closed-tab-memory');two.scenes['tenerife-coast'].player={x:900,y:830};
  b.save(two,{preservePlace:true});b.save(two,{preservePlace:true});
  const result=a.load();assert.equal(result.sceneId,'vonder-apartment');assert.equal(result.storyFlowIndex,13);
  assert.deepEqual(plain(result.scenes['vonder-apartment'].player),{x:420,y:850});
  assert.deepEqual(plain(result.scenes['tenerife-coast'].player),save().scenes['tenerife-coast'].player);
  assert.ok(result.memories.includes('closed-tab-memory'));
});

test('A denied read prevents overwriting unseen progress', () => {
  const raw = JSON.stringify(completeSave()), storage = memoryStorage([[SAVE_KEY, raw]]);
  const store = new SaveStore(storage), session = store.load();
  session.memories.push('session-only');
  storage.getItem = () => { throw Error('read denied'); };
  assert.equal(store.load(), null);
  assert.equal(store.save(session), false);
  assert.equal(storage.data.get(SAVE_KEY), raw);
  assert.deepEqual(storage.writes, []);
});

test('Repeating an already converged merge emits no new storage write',()=>{
  const storage=memoryStorage([[SAVE_KEY,JSON.stringify(save())]]),store=new SaveStore(storage),value=store.load();
  assert.equal(store.save(value,{preservePlace:true}),true);assert.equal(storage.writes.length,0);
  value.memories.push('new-stable-id');assert.equal(store.save(value,{preservePlace:true}),true);assert.equal(storage.writes.length,1);
  for(let i=0;i<4;i++)assert.equal(store.save(value,{preservePlace:true}),true);
  assert.equal(storage.writes.length,1);
});

test('Opening the title preserves the slot, Continue resumes the checkpoint and Replay restores the arrival',()=>{
  for(const review of [false,true]){
    const data=completeSave();data.storyFlowIndex=20;data.completedInterludes=['uniqlo-call'];
    data.scenes['modena-2019'].player={x:1100,y:800};
    const raw=JSON.stringify(data),storage=memoryStorage([[SAVE_KEY,raw]]),game=new Game(storage,review,'title');
    assert.equal(game.state.mode,'title');
    assert.equal(game.newGame(),'confirm');
    game.openJourney();game.closeJourney();game.persist(true);
    assert.equal(storage.data.get(SAVE_KEY),raw);
    game.continueGame();for(let i=0;i<50;i++)game.tick(20);
    assert.equal(game.location.id,'amsterdam-apartment');assert.equal(game.flowIndex,20);
    assert.deepEqual(plain(game.progress.activityBests),data.activityBests);
    game.travel('modena-2019');for(let i=0;i<50;i++)game.tick(20);
    game.replayScene();for(let i=0;i<50;i++)game.tick(20);
    assert.equal(game.state.sequence,'greet','replay restores the automatic greeting');
    assert.equal(game.state.stage,'arrive');
    assert.ok(game.state.player.x>=340&&game.state.player.x<520);assert.equal(game.state.player.y,850);
    assert.deepEqual(plain(game.progress.memories),data.memories);
  }
});

fs.mkdirSync('tests/results', { recursive: true });
fs.writeFileSync('tests/results/save-report.json', JSON.stringify({ total: checks.length, passed: checks.filter(x => x.pass).length, checks }, null, 2));
if (checks.some(x => !x.pass)) process.exitCode = 1;
