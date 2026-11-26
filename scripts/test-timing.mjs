import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { bundle } from './build-portable.mjs';

const { TimingController, timingKey } = vm.runInNewContext(bundle('src/activities/TimingController.ts'));
const { activitySettings, routePoint } = vm.runInNewContext(bundle('src/activities/settings.ts'));
const { climbingRoutePose } = vm.runInNewContext(bundle('src/activities/climbingRoute.ts'));
const { Game } = vm.runInNewContext(bundle('src/core/Game.ts'));
const { Navigation } = vm.runInNewContext(bundle('src/systems/Navigation.ts'));
const results = [];
function test(name, run) {
  try { run(); results.push({ name, pass: true }); console.log('PASS', name); }
  catch (error) { results.push({ name, pass: false, error: String(error) }); console.error('FAIL', name, error); }
}
const create = () => { const timing = new TimingController(activitySettings.climb, 0); timing.start(0); return timing; };
const firstAt = activitySettings.climb.cues[0].atMs;
const secondAt = activitySettings.climb.cues[1].atMs;
const {greatWindowMs: greatWindow, goodWindowMs: goodWindow} = activitySettings.climb;

for (const [offset, judgment] of [[-goodWindow, 'Good'], [-greatWindow, 'Great'], [0, 'Great'], [greatWindow, 'Great'], [goodWindow, 'Good']]) {
  test(`inclusive timing boundary ${offset}ms: ${judgment}`, () => {
    const timing = create();
    assert.equal(timing.press('left', firstAt + offset), judgment);
    assert.equal(timing.cueIndex, 1);
  });
}
test('outside the early window penalizes timing without consuming a cue', () => { const timing = create(); assert.equal(timing.press('left', firstAt-goodWindow-1), 'Miss'); assert.equal(timing.cueIndex, 0); assert.equal(timing.score,0); });
test('late cue becomes one Miss and cannot score again', () => { const timing = create(); timing.update(firstAt+goodWindow+1); assert.equal(timing.cueIndex, 1); assert.equal(timing.lastJudgment, 'Miss'); assert.equal(timing.press('left', firstAt+goodWindow+10), 'Miss'); assert.equal(timing.cueIndex, 1); assert.equal(timing.score,0); });
test('wrong key consumes at most the current cue', () => { const timing = create(); assert.equal(timing.press('right', 1700), 'Miss'); assert.equal(timing.cueIndex, 1); assert.equal(timing.progress, 0); });
test('key repeat cannot start practice or score', () => { const timing = new TimingController(activitySettings.climb); assert.equal(timing.press('left', 0, true), null); assert.equal(timing.phase, 'practice'); timing.start(0); assert.equal(timing.press('left', 1700, true), null); assert.equal(timing.cueIndex, 0); });
test('holding and duplicate presses cannot score another cue', () => { const timing = create(); timing.press('left', firstAt); assert.equal(timing.press('left', firstAt+1), null); timing.update(secondAt); assert.equal(timing.press('left', secondAt), null); assert.equal(timing.cueIndex, 1); assert.equal(timing.score,1000); });
test('simultaneous alternate keys cannot consume two cues', () => { const timing = create(); timing.press('left', 1700); assert.equal(timing.press('right', 1700), null); assert.equal(timing.cueIndex, 1); });
test('spam guard is shared between keys', () => { const timing = create(); timing.press('right', firstAt-goodWindow+10); timing.release('right'); assert.equal(timing.press('left', firstAt-goodWindow+50), null); assert.equal(timing.cueIndex, 1); });
test('continuous alternating tapping never becomes automatic success', () => {
  const timing = create();
  for (let time = 100; time < 6000; time += 100) {
    const key = time % 200 ? 'left' : 'right';
    timing.press(key, time); timing.release(key);
  }
  assert.equal(timing.progress, 0);
  assert.equal(timing.score, 0);
});
test('pause removes elapsed wall time and releases held input', () => { const timing = create(); timing.update(1600); timing.setPaused(true, 1600); timing.update(40000); assert.equal(timing.elapsedMs, 1600); timing.setPaused(false, 41000); assert.equal(timing.press('left', 41100), 'Great'); assert.equal(timing.elapsedMs, 1700); });
test('out of order timestamp never rewinds the activity clock', () => { const timing = create(); timing.update(1400); timing.update(1200); assert.equal(timing.elapsedMs, 1400); timing.update(1700); assert.equal(timing.elapsedMs, 1700); });
test('variable frame intervals produce the same timed result', () => {
  for (const interval of [8, 16.67, 41, 100, 321]) {
    const timing = create();
    for (let time = 0; time < 1700; time += interval) timing.update(time);
    assert.equal(timing.press('left', 1700), 'Great');
    assert.equal(timing.progress, activitySettings.climb.greatImpulse);
  }
});
test('water timing quality awards different progress while climbing advances one whole move', () => {
  for(const kind of ['climb','canoe','surf','windsurf']){
    const great=new TimingController(activitySettings[kind]),good=new TimingController(activitySettings[kind]);
    great.start(0);good.start(0);great.press('left',firstAt);assert.equal(good.press('left',firstAt+greatWindow+40),'Good');
    if(kind==='climb'){assert.equal(great.progress,1/40);assert.equal(good.progress,1/40);}
    else assert.ok(great.progress>good.progress);
    assert.ok(great.flow>good.flow);assert.ok(great.score>good.score);
  }
});
test('misses hesitate without reducing already earned progress', () => { const timing = create(); timing.press('left', 1700); const progress = timing.progress; timing.update(3900); assert.equal(timing.progress, progress); assert.equal(timing.combo, 0); });
test('assist completes the same cue sequence without dexterity', () => { const timing = create(); timing.assist(0); timing.update(40000); assert.equal(timing.phase, 'complete'); assert.ok(timing.progress > .95); assert.equal(timing.assisted, true); });
test('skip reaches a safe completed contact', () => { const timing = create(); timing.skip(500); assert.equal(timing.phase, 'complete'); assert.equal(timing.progress, 1); assert.equal(timing.assisted, true); });
test('completion and skip release stroke/lean instead of freezing an impulse', () => {
  const timing = create(); timing.press('left', 1700); assert.ok(timing.snapshot().stroke > 0);
  timing.skip(1800); assert.equal(timing.snapshot().stroke, 0);
  const assisted = create(); assisted.assist(0); assisted.update(40000); assert.equal(assisted.snapshot().stroke, 0);
});
test('even a perfect run retains visible progress for the final cue', () => {
  const timing = create();
  for (const cue of activitySettings.climb.cues) {
    const previous = timing.progress;
    assert.ok(previous < 1);
    assert.equal(timing.press(cue.key, cue.atMs), 'Great'); timing.release(cue.key);
    assert.ok(timing.progress > previous);
  }
  assert.ok(timing.progress > .99);
});
test('each activity has one current cue and at most two lookahead cues', () => { for (const settings of Object.values(activitySettings)) { const timing = new TimingController(settings); timing.start(0); assert.equal(timing.snapshot().cues.length, 3); assert.ok(settings.cues.at(-1).atMs >= 20000); assert.ok(settings.cues.at(-1).atMs <= 40000); } });

test('all four charts use frequent, mixed four-way cues over about30seconds',()=>{
  for(const settings of Object.values(activitySettings)){
    assert.equal(settings.cues.length,40);
    assert.deepEqual([...new Set(settings.cues.slice(0,4).map(cue=>cue.key))],['left','up','right','down']);
    for(let index=1;index<settings.cues.length;index++){
      const interval=settings.cues[index].atMs-settings.cues[index-1].atMs;
      assert.ok(interval>=600&&interval<=800);
      assert.ok(interval>settings.goodWindowMs*2);
    }
  }
});

test('each direction and WASD maps to the same explicit activity key',()=>{
  for(const [direction,letter]of [['left','a'],['up','w'],['right','d'],['down','s']]){
    assert.equal(timingKey('arrow'+direction),direction);assert.equal(timingKey(letter),direction);
  }
  assert.equal(timingKey('space'),null);
});

test('score is highest only at cue centre and decreases toward both window edges',()=>{
  const scores=[];
  for(const offset of [0,1,40,greatWindow,greatWindow+1,goodWindow]){
    const early=create(),late=create();early.press('left',firstAt-offset);late.press('left',firstAt+offset);
    assert.equal(early.score,late.score);scores.push(early.score);
  }
  assert.equal(scores[0],1000);assert.equal(scores[3],800);assert.equal(scores.at(-1),350);
  for(let index=1;index<scores.length;index++)assert.ok(scores[index]<scores[index-1]);
});

test('wrong key, offbeat input and missed cue deduct small bounded score amounts',()=>{
  const wrong=create();wrong.press('left',firstAt);wrong.release('left');
  assert.equal(wrong.press('right',secondAt),'Miss');assert.equal(wrong.score,850);assert.equal(wrong.cueIndex,2);
  const early=create();early.press('left',firstAt);early.release('left');
  early.press('up',secondAt-goodWindow-1);assert.equal(early.score,940);assert.equal(early.cueIndex,1);
  const missed=create();missed.press('left',firstAt);missed.update(secondAt+goodWindow+1);assert.equal(missed.score,900);
  const empty=create();empty.press('right',firstAt);assert.equal(empty.score,0);
});

test('a wrong or offbeat press cancels the prior success pulse without changing earned progress',()=>{
  for(const nextPressAt of [firstAt+200,secondAt-goodWindow+10]){
    const timing=create();timing.press('left',firstAt);timing.release('left');
    assert.ok(timing.snapshot().stroke>0);const progress=timing.progress;
    assert.equal(timing.press('right',nextPressAt),'Miss');
    assert.equal(timing.snapshot().stroke,0);assert.equal(timing.progress,progress);
  }
});

test('repeats, held duplicates and invalid timestamps cannot change score',()=>{
  const timing=create();assert.equal(timing.press('left',NaN),null);timing.press('left',firstAt);
  assert.equal(timing.press('left',firstAt+1),null);assert.equal(timing.press('up',secondAt,true),null);
  assert.equal(timing.score,1000);
});

test('all four directions can score exactly once while movement stays in its own context',()=>{
  const timing=create();
  for(const cue of activitySettings.climb.cues.slice(0,4)){
    assert.equal(timing.press(cue.key,cue.atMs),'Great');timing.release(cue.key);
  }
  assert.equal(timing.score,4000);assert.equal(timing.cueIndex,4);
});

test('assist and skip freeze competitive scoring and mark the run ineligible',()=>{
  for(const action of ['assist','skip']){
    const timing=create();timing.press('left',firstAt);timing.release('left');
    timing[action](firstAt+1);timing.update(40000);
    assert.equal(timing.score,1000);assert.equal(timing.snapshot().bestEligible,false);
  }
});

test('a perfect four-way run scores40000 without early completion',()=>{
  const timing=create();
  for(const cue of activitySettings.climb.cues){timing.press(cue.key,cue.atMs);timing.release(cue.key);}
  assert.equal(timing.score,40000);assert.equal(timing.phase,'running');
  timing.update(activitySettings.climb.cues.at(-1).atMs+goodWindow+650);
  assert.equal(timing.phase,'complete');assert.equal(timing.snapshot().bestEligible,true);
});

test('climbing finishes each accepted illustrated move before the next cue',()=>{
  for(const offset of [0,130]){
    const game=visit('castle-top-rope');game.startActivity();game.keyDown('a');game.keyUp('a');
    for(const cue of game.timing.settings.cues.slice(0,8)){
      const settled=game.activityContact.progress;
      game.tick(cue.atMs+offset-game.timing.elapsedMs);game.keyDown('arrow'+cue.key);game.keyUp('arrow'+cue.key);
      const target=game.timing.progress;assert.ok(Math.abs(target-settled-1/40)<1e-9);
      tick(game,.1);assert.ok(game.activityContact.progress>settled&&game.activityContact.progress<target);
      tick(game,.3);assert.equal(game.activityContact.progress,target);
      assert.ok(Math.abs(game.activityContact.progress*40-Math.round(game.activityContact.progress*40))<1e-9);
    }
  }
});
test('a successful climbing cue advances complete sprite beats and body ascent together', () => {
  const game=visit('castle-top-rope');game.startActivity();game.keyDown('a');game.keyUp('a');
  const first=game.timing.settings.cues[0],start={...game.activityContact};
  game.tick(first.atMs-game.timing.elapsedMs);game.keyDown('arrow'+first.key);game.keyUp('arrow'+first.key);
  assert.equal(climbingRoutePose(game.activityContact).frame,0,'no animation jump at input');
  tick(game,.2);
  assert.equal(climbingRoutePose(game.activityContact).frame,1,'complete in-between drawing');
  assert.ok(game.activityContact.y<start.y,'the same progress moves the body upward');
  tick(game,.2);
  assert.equal(climbingRoutePose(game.activityContact).frame,2,'settled drawing after one cue');
  const expected=routePoint('climb',1/40);
  assert.equal(game.activityContact.x,expected.x);assert.equal(game.activityContact.y,expected.y);
});

test('misses and Journey pause do not advance a hidden climbing animation clock', () => {
  const game=visit('castle-top-rope');game.startActivity();game.keyDown('a');game.keyUp('a');
  const first=game.timing.settings.cues[0];
  game.tick(first.atMs-game.timing.elapsedMs);game.keyDown('arrow'+first.key);game.keyUp('arrow'+first.key);tick(game,.4);
  const settled={...game.activityContact},frame=climbingRoutePose(settled).frame;
  const second=game.timing.settings.cues[1],wrong=second.key==='left'?'right':'left';
  game.tick(second.atMs-game.timing.elapsedMs);game.keyDown('arrow'+wrong);game.keyUp('arrow'+wrong);tick(game,.2);
  assert.equal(game.timing.lastJudgment,'Miss');
  assert.deepEqual(JSON.parse(JSON.stringify(game.activityContact)),JSON.parse(JSON.stringify(settled)));
  assert.equal(climbingRoutePose(game.activityContact).frame,frame);
  game.keyDown('j');assert.equal(game.state.mode,'journey');
  tick(game,3);
  assert.equal(climbingRoutePose(game.activityContact).frame,frame);
  assert.deepEqual(JSON.parse(JSON.stringify(game.activityContact)),JSON.parse(JSON.stringify(settled)));
});

function tick(game, seconds) { for (let index = 0; index < Math.round(seconds * 50); index++) game.tick(20); }
function visit(sceneId, storage) { const game = new Game(storage,true); game.travel(sceneId); tick(game, 1); return game; }

function competitiveGame(kind, storage) {
  const game=visit(kind==='climb'?'castle-top-rope':kind==='canoe'?'toya-lake':'tenerife-coast',storage);
  if(kind==='surf'||kind==='windsurf'){
    game.activate('water');while(game.state.mode==='dialogue')game.advance();
    if(kind==='windsurf')game.activate('next-turn');
  }else game.startActivity();
  return game;
}

function playPerfect(game) {
  game.keyDown('a');game.keyUp('a');
  for(const cue of game.timing.settings.cues){
    game.tick(cue.atMs-game.timing.elapsedMs);
    game.keyDown('arrow'+cue.key);game.keyUp('arrow'+cue.key);
    assert.equal(game.keys.size,0,'timing arrows never leak into movement');
  }
}

test('each activity records Best only after completing a manual run and retains it on retry',()=>{
  for(const kind of ['climb','canoe','surf','windsurf']){
    const game=competitiveGame(kind);playPerfect(game);
    assert.equal(game.timing.score,40000);assert.equal(game.activityBest,0);
    game.tick(1000);assert.equal(game.activityBest,40000);assert.equal(game.progress.activityBests[kind],40000);
    game.activityAction('retry');assert.equal(game.timing.score,0);assert.equal(game.activityBest,40000);
  }
});

test('Best survives exit and schema6 reload without granting unrelated activity records',()=>{
  const map=new Map(),storage={getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)};
  const game=competitiveGame('canoe',storage);playPerfect(game);game.tick(1000);game.activityAction('exit');game.persist();
  const resumed=new Game(storage,true);resumed.startActivity();assert.equal(resumed.activityBest,40000);
  assert.deepEqual(Object.keys(resumed.progress.activityBests),['canoe']);
  resumed.recordActivityBest('canoe',20);assert.equal(resumed.activityBest,40000);
});

test('assisted and skipped finishes never update Best even after manual points',()=>{
  for(const kind of ['climb','canoe','surf','windsurf'])for(const action of ['assist','skip']){
    const game=competitiveGame(kind);game.keyDown('a');game.keyUp('a');game.tick(1700);game.keyDown('a');game.keyUp('a');
    assert.equal(game.timing.score,1000);game.activityAction(action);game.tick(40000);
    assert.equal(game.timing.phase,'complete');assert.equal(game.activityBest,0);assert.equal(game.timing.score,1000);
  }
});
test('climb success moves a wall contact while preserving the floor return and identity', () => {
  const game = visit('castle-top-rope'); const floor = { x: game.state.player.x, y: game.state.player.y };
  game.startActivity(); const startY = game.activityContact.y;
  game.keyDown('a'); game.keyUp('a'); tick(game, 1.7); game.keyDown('a'); game.keyUp('a'); tick(game, .3);
  assert.ok(game.activityContact.y < startY);
  assert.equal(game.state.player.x, floor.x); assert.equal(game.state.player.y, floor.y);
  assert.equal(game.state.player.id, 'nur');
  game.activityAction('exit'); assert.equal(game.timing, null); assert.ok(game.nav.walkable(game.state.player));
});
test('retry resets only transient activity state and retains collected memories', () => {
  const game = visit('toya-lake'); game.startActivity(); game.activityAction('skip');
  assert.ok(game.progress.memories.includes('toya-water-memory'));
  game.activityAction('retry'); assert.equal(game.timing.phase, 'practice'); assert.equal(game.timing.progress, 0);
  assert.ok(game.progress.memories.includes('toya-water-memory'));
});
test('Journey pauses cue time and movement, then resumes without misses', () => {
  const game = visit('toya-lake'); game.startActivity(); game.keyDown('a'); game.keyUp('a'); tick(game, 1);
  game.openJourney(); tick(game, .1); const paused = game.timing.elapsedMs; const contact = JSON.stringify(game.activityContact);
  tick(game, 10); assert.equal(game.timing.elapsedMs, paused); assert.equal(JSON.stringify(game.activityContact), contact);
  game.closeJourney(); tick(game, .7); assert.equal(game.timing.lastJudgment, 'Good'); assert.equal(game.timing.cueIndex, 0);
});
test('opening Journey pauses immediately before a long next frame', () => {
  const game = visit('castle-top-rope'); game.startActivity(); game.keyDown('a'); game.keyUp('a');
  game.openJourney(); game.tick(2500);
  assert.equal(game.timing.elapsedMs, 0); assert.equal(game.timing.cueIndex, 0);
  assert.equal(game.timing.lastJudgment, 'Good'); assert.equal(game.timing.paused, true);
  game.closeJourney(); game.tick(100);
  assert.equal(game.timing.elapsedMs, 100); assert.equal(game.timing.cueIndex, 0);
});
test('menu event timestamps exclude all paused time before the next frame', () => {
  const game = visit('toya-lake'); game.startActivity(); game.keyDown('a', false, 1100); game.keyUp('a');
  game.keyDown('j', false, 1500); game.keyDown('Escape', false, 20000);
  game.tick(16, 20100);
  assert.equal(game.timing.elapsedMs, 500); assert.equal(game.timing.cueIndex, 0);
});
test('dialogue pauses immediately and resumes without charging a long frame', () => {
  // The authored canoe sequence takes ownership of its craft and ends timing.
  // Castle speech leaves the optional activity in place, so it tests suspension.
  const game = visit('castle-top-rope'); game.startActivity(); game.keyDown('a'); game.keyUp('a');
  game.beginDialogue('yingruo'); game.tick(10000);
  assert.equal(game.timing.elapsedMs, 0); assert.equal(game.timing.cueIndex, 0);
  for(let steps=0;game.state.mode==='dialogue'&&steps<100;steps++){
    if(game.line)game.advance();else game.tick(20);
  }
  assert.equal(game.state.mode,'world');
  if(game.state.mode==='journey')game.closeJourney();
  game.tick(100); assert.equal(game.timing.elapsedMs, 100); assert.equal(game.timing.cueIndex, 0);
});
test('focus loss excludes hidden wall time, then restores timestamp input', () => {
  const game = visit('castle-top-rope'); game.startActivity(); game.keyDown('a'); game.keyUp('a'); tick(game, 1);
  game.focusLost(); game.tick(100, 50000); assert.equal(game.timing.elapsedMs, 1000);
  game.focusGained(60000); game.keyDown('a', false, 60700); game.keyUp('a');
  assert.equal(game.timing.lastJudgment, 'Great'); assert.equal(game.timing.cueIndex, 1);
});
test('skipping either sea turn completes safely and exit returns to sand as Nur', () => {
  const game = visit('tenerife-coast'); game.activate('water');
  while (game.state.mode === 'dialogue') game.advance();
  for (const kind of ['surf', 'windsurf']) {
    assert.equal(game.timing.settings.kind, kind); game.activityAction('skip');
    assert.equal(game.timing.phase, 'complete'); assert.ok(game.progress.memories.includes('tenerife-sea-memory'));
    if (kind === 'surf') game.activate('next-turn');
  }
  game.activityAction('exit'); assert.equal(game.coast.phase, 'beach'); assert.equal(game.timing, null);
  assert.equal(game.state.player.id, 'nur'); assert.ok(game.nav.walkable(game.state.player));
});
test('inactive water rigs use safe authored contacts clear of both ride routes', () => {
  const game = visit('tenerife-coast'); game.activate('water');
  while(game.state.mode==='dialogue')game.advance();
  const nav=new Navigation(game.content.coast.waterArea,[],1672,941);
  for(const kind of ['surf','windsurf']){
    if(kind==='windsurf')game.activate('next-turn');
    const waiting=kind==='surf'?game.coast.wind:game.coast.surf;
    assert.ok(nav.walkable(waiting));
    for(let step=0;step<=100;step++){
      const active=routePoint(kind,step/100);
      assert.ok(Math.hypot(active.x-waiting.x,active.y-waiting.y)>120);
    }
    const parked=JSON.stringify(waiting);game.activityAction('assist');tick(game,30);
    assert.equal(JSON.stringify(waiting),parked);
  }
});


test('Pointer start enters practice and consumes its one practice cue without movement input', () => {
  const game = visit('castle-top-rope'); game.activityAction('start');
  assert.equal(game.timing.phase, 'practice');
  game.activityAction('start'); assert.equal(game.timing.phase, 'running');
  assert.equal(game.timing.cueIndex, 0); assert.equal(game.keys.size, 0);
  game.activityAction('start'); assert.equal(game.timing.cueIndex, 0);
  tick(game, 1.7); game.keyDown('a'); game.keyUp('a');
  assert.equal(game.timing.lastJudgment, 'Great');
});

fs.mkdirSync('tests/results', { recursive: true });
fs.writeFileSync('tests/results/timing-report.json', JSON.stringify({ total: results.length, passed: results.filter(result => result.pass).length, results }, null, 2));
if (results.some(result => !result.pass)) process.exitCode = 1;
