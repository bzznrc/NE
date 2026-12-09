import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { bundle } from './build-portable.mjs';

const { GameplayController } = vm.runInNewContext(bundle('src/activities/GameplayController.ts'));
const { Game } = vm.runInNewContext(bundle('src/core/Game.ts'));
const results = [];
function test(name, run) {
  try { run(); results.push({ name, pass: true }); console.log('PASS', name); }
  catch (error) { results.push({ name, pass: false, error: String(error) }); console.error('FAIL', name, error); }
}
const create = kind => { const c = new GameplayController(kind, 0); c.start(0); return c; };
function tick(c, seconds, step = 10) { for (let t = 0; t < seconds * 1000; t += step) c.update(c.snapshot().elapsedMs + step); }
function tap(c, key) { c.pressKey(key, c.snapshot().elapsedMs); c.releaseKey(key); }
function visit(id, storage) { const g = new Game(storage, true); g.travel(id); for (let i=0;i<50;i++)g.tick(20); return g; }
function gameTick(g, seconds) { for(let i=0;i<seconds*50;i++)g.tick(20); }

test('all five activities begin in a deliberate practice state', () => {
  for (const kind of ['platformer','climb','canoe','surf','windsurf']) {
    const c = new GameplayController(kind); c.update(10000);
    assert.equal(c.phase,'practice'); assert.equal(c.progress,0);
    c.pressKey('enter',10000); assert.equal(c.phase,'running'); assert.equal(c.elapsedMs,0);
  }
});
test('WASD and arrow keys control two independent platformer players simultaneously', () => {
  const c=create('platformer'), start=c.snapshot().platformer.players;
  c.pressKey('d',0);c.pressKey('arrowleft',0);tick(c,.2);
  const players=c.snapshot().platformer.players;
  assert.ok(players[0].x>start[0].x);assert.ok(players[1].x<start[1].x);
  tap(c,'w');assert.ok(c.snapshot().platformer.players[0].vy<0);
  assert.equal(c.snapshot().platformer.players[1].vy,0);
});
test('a solo platformer jump cannot reach the first raised ledge', () => {
  const c=create('platformer');tap(c,'w');
  let highest=500;for(let i=0;i<100;i++){tick(c,.01);highest=Math.min(highest,c.snapshot().platformer.players[0].y);}
  assert.ok(highest>385);assert.equal(c.snapshot().platformer.switch.active,false);
});
test('each player can buffer one jump shortly before landing without jumping the other player',()=>{
  for(const [index,key]of [[0,'w'],[1,'arrowup']]){
    const c=create('platformer');tap(c,key);tick(c,.7);
    assert.equal(c.snapshot().platformer.players[index].grounded,false);
    tap(c,key);tick(c,.1);const players=c.snapshot().platformer.players;
    assert.ok(players[index].vy<0,'the early press launches after touching down');
    assert.equal(players[1-index].grounded,true);assert.equal(players[1-index].vy,0);
  }
});
test('expired or held jump presses never become an automatic bounce or a midair extra jump',()=>{
  const c=create('platformer');tap(c,'w');tick(c,.05);const velocity=c.snapshot().platformer.players[0].vy;
  tap(c,'w');assert.equal(c.snapshot().platformer.players[0].vy,velocity,'taking off consumes ledge grace');
  tick(c,.55);tap(c,'w');tick(c,.3);
  assert.equal(c.snapshot().platformer.players[0].grounded,true,'a press150ms before landing expires');
  c.pressKey('w',c.elapsedMs);tick(c,1);c.pressKey('w',c.elapsedMs,true);tick(c,.2);
  assert.equal(c.snapshot().platformer.players[0].grounded,true,'holding or browser repeat cannot queue another jump');
});
test('a jump buffered just before landing on a partner uses the normal jump from the partner head',()=>{
  const c=create('platformer');
  c.pressKey('arrowright',0);tick(c,.37);c.releaseKey('arrowright');tick(c,.2);
  c.pressKey('d',c.elapsedMs);tap(c,'w');tick(c,.59);c.releaseKey('d');tap(c,'w');tick(c,.11);
  const players=c.snapshot().platformer.players;
  assert.ok(players[0].y<players[1].y-players[1].height&&players[0].vy<0);
  assert.equal(players[0].standingOn,null);assert.equal(players[1].grounded,true);
});
test('ledge grace accepts a slightly late jump but expires before it can become a midair jump',()=>{
  for(const [delay,canJump]of [[.03,true],[.1,false]]){
    const c=create('platformer');
    c.pressKey('arrowright',0);tick(c,.37);c.releaseKey('arrowright');tick(c,.2);
    c.pressKey('d',c.elapsedMs);tap(c,'w');tick(c,.62);c.releaseKey('d');tick(c,.08);
    c.pressKey('d',c.elapsedMs);tap(c,'w');tick(c,.73);c.releaseKey('d');tick(c,.16);
    assert.equal(c.snapshot().platformer.players[0].y,385);
    c.pressKey('d',c.elapsedMs);
    for(let i=0;i<100&&c.snapshot().platformer.players[0].grounded;i++)tick(c,.01);
    c.releaseKey('d');tick(c,delay);assert.equal(c.snapshot().platformer.players[0].grounded,false);
    const velocity=c.snapshot().platformer.players[0].vy;tap(c,'w');
    assert.equal(c.snapshot().platformer.players[0].vy,canJump?-450:velocity);
  }
});
test('Journey or focus pause clears a pending platformer jump before resuming the landing',()=>{
  const c=create('platformer');tap(c,'w');tick(c,.7);tap(c,'w');
  c.setPaused(true,700);c.update(10000);c.setPaused(false,10000);c.update(10150);
  assert.equal(c.snapshot().platformer.players[0].grounded,true);
  assert.equal(c.snapshot().platformer.players[0].vy,0);
});
test('platformer players can jump on a partner and activate the actual lift', () => {
  const c=create('platformer');
  // Park Enrico under the ledge, then use his head as the first step.
  c.pressKey('arrowright',0);tick(c,.37);c.releaseKey('arrowright');tick(c,.2);
  c.pressKey('d',c.elapsedMs);tap(c,'w');tick(c,.62);c.releaseKey('d');tick(c,.08);
  let players=c.snapshot().platformer.players;
  assert.equal(players[0].standingOn,1,'Nur lands on Enrico');
  c.pressKey('d',c.elapsedMs);tap(c,'w');tick(c,.73);c.releaseKey('d');tick(c,.16);
  const state=c.snapshot().platformer;
  assert.equal(state.switch.active,true,'a player actually reaches the switch');
  tick(c,1.7);assert.equal(c.snapshot().platformer.lift,385);
  c.pressKey('d',c.elapsedMs);tick(c,.3);c.releaseKey('d');tick(c,.15);
  c.pressKey('d',c.elapsedMs);tap(c,'w');tick(c,1.35);c.releaseKey('d');tick(c,.15);
  assert.equal(c.snapshot().platformer.players[0].atExit,true);assert.equal(c.phase,'running','both must reach the exit');
  c.pressKey('arrowright',c.elapsedMs);tap(c,'arrowup');tick(c,.95);c.releaseKey('arrowright');tick(c,.15);
  c.pressKey('arrowright',c.elapsedMs);tick(c,.15);c.releaseKey('arrowright');tick(c,.15);
  c.pressKey('arrowright',c.elapsedMs);tap(c,'arrowup');tick(c,1.3);c.releaseKey('arrowright');tick(c,.15);
  assert.equal(c.phase,'complete');assert.ok(c.snapshot().platformer.players.every(p=>p.atExit));assert.equal(c.assisted,false);
});
test('an empty lift waits for its rider and a missed final gap returns both players to the ledge', () => {
  const c = create('platformer');
  const hold = key => c.pressKey(key, c.elapsedMs);
  hold('arrowright'); tick(c, .37); c.releaseKey('arrowright'); tick(c, .2);
  hold('d'); tap(c, 'w'); tick(c, .62); c.releaseKey('d'); tick(c, .08);
  assert.equal(c.snapshot().platformer.players[0].standingOn, 1);
  hold('d'); tap(c, 'w'); hold('arrowleft'); tick(c, .73);
  c.releaseKey('d'); c.releaseKey('arrowleft'); tick(c, .16);
  assert.equal(c.snapshot().platformer.switch.active, true);
  assert.equal(c.snapshot().platformer.lift, 500);

  hold('arrowright'); tick(c, .73); c.releaseKey('arrowright'); tick(c, 1.7);
  const together = c.snapshot().platformer;
  assert.equal(together.checkpoint, true);
  assert.equal(together.players[1].y, 385);
  hold('d');
  for (let i = 0; i < 250 && !c.failed; i++) tick(c, .01);
  c.releaseKey('d');
  assert.equal(c.failed, true);
  tick(c, 1.4);
  const recovered = c.snapshot().platformer;
  assert.equal(c.failed, false);
  assert.equal(recovered.switch.active, true);
  assert.ok(recovered.players.every(p => p.grounded && p.y === 385 && !p.atExit));
});
test('climbing moves only the selected hand or foot and makes real upward progress', () => {
  const c=create('climb'),before=c.snapshot().climb.limbs;
  tap(c,'arrowup');tick(c,.3);
  const after=c.snapshot().climb.limbs;
  assert.ok(after[0].y<before[0].y);assert.equal(after[1].hold,before[1].hold);
  assert.equal(after[2].hold,before[2].hold);assert.equal(after[3].hold,before[3].hold);
  assert.ok(c.progress>0);tap(c,'3');tap(c,'arrowup');tick(c,.3);
  assert.ok(c.snapshot().climb.limbs[2].y<before[2].y);
});
test('four-limb climbing can be manually completed without an automatic route', () => {
  const c=create('climb');
  for(let round=0;round<6&&c.phase!=='complete';round++)for(const key of ['1','2','3','4']){
    tap(c,key);tap(c,'arrowup');tick(c,.4);
  }
  assert.equal(c.phase,'complete');assert.equal(c.progress,1);assert.ok(c.score>0);assert.equal(c.assisted,false);
});
test('the sparse route has alternating height leads and inward/outward rock spacing, while every simple ascent reach works',()=>{
  const c=create('climb'),holds=c.snapshot().climb.holds;
  for(let pair=0;pair<holds.length/2;pair++){
    const gap=holds[pair*2].y-holds[pair*2+1].y;
    assert.ok(Math.abs(gap)*356>=12,'rocks do not form horizontal ladder rungs');
    assert.ok(gap*(pair%2?-1:1)>0,'the higher side alternates');
  }
  const left=holds.filter(hold=>hold.id%2===0).map(hold=>hold.x);
  assert.ok(Math.max(...left)-Math.min(...left)>.06,'the route visibly moves in and out');
  for(let round=0;round<4&&c.phase!=='complete';round++)for(const key of ['1','2','3','4']){
    if(c.phase==='complete')break;tap(c,key);tap(c,'arrowup');
    assert.ok(c.snapshot().climb.motion,'each required arrow reach starts immediately');tick(c,.4);
  }
  assert.equal(c.phase,'complete');
});
test('releasing two climbing supports causes a caught fall and quick retry', () => {
  const c=create('climb');tap(c,' ');tap(c,'2');tap(c,' ');tick(c,1.5);
  assert.equal(c.failed,true);assert.equal(c.snapshot().climb.falling,true);assert.ok(c.snapshot().climb.ropeTension>.9);
  tick(c,1.5);assert.equal(c.failed,false);assert.equal(c.snapshot().climb.limbs.filter(p=>p.hold!==null).length,4);
});
test('pointer hold placement uses the same reach rules and selected limb', () => {
  const c=create('climb'),s=c.snapshot().climb,target=s.holds[10];
  c.pointer(target);tick(c,.4);assert.equal(c.snapshot().climb.limbs[0].hold,target.id);
  c.pointer(s.holds.at(-1));assert.equal(c.snapshot().climb.limbs[0].hold,target.id,'distant hold stays unreachable');
});
test('bare-wall clicks reach the actual blank point, slip, and can recover onto a real hold',()=>{
  const c=create('climb'),before=c.snapshot().climb.limbs[0],blank={x:before.x+.035,y:before.y};
  c.pointer(blank);tick(c,.4);let limb=c.snapshot().climb.limbs[0];
  assert.equal(limb.hold,null);assert.equal(limb.contact,'wall');assert.equal(c.score,0,'bare wall earns no successful hold placement');
  assert.ok(Math.abs(limb.x-blank.x)<.001,'no invisible snap to the nearby rock');
  const touchedY=limb.y;tick(c,.2);limb=c.snapshot().climb.limbs[0];
  assert.ok(limb.y>touchedY,'low friction visibly slides the contact');assert.ok(limb.grip<.1);
  assert.equal(c.failed,false,'three secure rocks allow recovery');
  tap(c,'arrowup');tick(c,.4);limb=c.snapshot().climb.limbs[0];
  assert.equal(limb.contact,'hold');assert.equal(limb.hold,10);assert.ok(c.score>0);assert.equal(c.failed,false);
});
test('Cross-body clicks can place all four limbs on reachable bare wall at their exact targets', () => {
  const targets = [{ x: .56, y: .52 }, { x: .44, y: .786 }, { x: .56, y: .52 }, { x: .44, y: .60 }];
  for (const [index, target] of targets.entries()) {
    const c = create('climb'), before = c.snapshot().climb;
    tap(c, String(index + 1));
    c.pointer(target);
    const motion = c.snapshot().climb.motion;
    assert.equal(motion?.kind, 'wall');
    assert.equal(motion.to.x, target.x);
    assert.equal(motion.to.y, target.y);
    tick(c, motion.durationMs / 1000);
    const after = c.snapshot().climb;
    assert.equal(after.limbs[index].contact, 'wall');
    assert.ok(after.limbs.every((limb, i) => i === index || limb.hold === before.limbs[i].hold));
  }
});
test('A bare foot slides faster than a palm, drains support, and a second unsecured limb guarantees a catch', () => {
  const slide = index => {
    const c = create('climb'), initial = c.snapshot().climb.limbs[index];
    tap(c, String(index + 1));
    c.pointer({ x: initial.x + .035, y: initial.y });
    tick(c, index < 2 ? .5 : .55);
    const pose = c.snapshot().climb;
    return { c, grip: pose.grip, distance: pose.limbs[index].y - initial.y };
  };
  const hand = slide(0), foot = slide(2);
  assert.ok(foot.distance > 3 * hand.distance);
  assert.ok(foot.grip < hand.grip - .1);
  assert.equal(foot.c.failed, false);
  tap(foot.c, '1'); tap(foot.c, ' '); tick(foot.c, .15);
  assert.ok(foot.c.failed && foot.c.snapshot().climb.ropeTension === 1);
});
test('rock hit testing follows the visible contact radius instead of snapping broad empty wall',()=>{
  for(const [offset,expected]of [[10,'hold'],[12,'wall']]){
    const c=create('climb'),rock=c.snapshot().climb.holds[10];
    c.pointer({x:rock.x,y:rock.y+offset/356});tick(c,.4);
    assert.equal(c.snapshot().climb.limbs[0].contact,expected,`${offset} world pixels from the rock`);
  }
});
test('every pair of released limbs produces an unavoidable quick belayed fall',()=>{
  for(let first=0;first<4;first++)for(let second=first+1;second<4;second++){
    const c=create('climb');tap(c,String(first+1));tap(c,' ');tick(c,.36);
    assert.equal(c.failed,false,'a single released limb is safe with three holds');
    tap(c,String(second+1));tap(c,' ');tick(c,.15);
    assert.equal(c.failed,true,`pair${first}/${second} must fall`);assert.equal(c.snapshot().climb.ropeTension,1);
  }
});
test('a bare-wall contact cannot substitute for a third secure hold',()=>{
  const c=create('climb'),before=c.snapshot().climb.limbs[0];
  c.pointer({x:before.x+.035,y:before.y});tick(c,.4);
  tap(c,'2');tap(c,'arrowup');tick(c,.15);
  assert.equal(c.failed,true,'moving a second limb from a rock forces a fall even at full support meter');
});
test('single alternating reaches stay safe when playing slowly and a pause does not advance slipping',()=>{
  const c=create('climb');
  for(const key of ['1','2','3','4']){tap(c,key);tap(c,'arrowup');tick(c,2);assert.equal(c.failed,false);}
  const limb=c.snapshot().climb.limbs[0];tap(c,'1');c.pointer({x:limb.x+.035,y:limb.y});tick(c,.4);
  c.setPaused(true,c.elapsedMs);const frozen=JSON.stringify(c.snapshot().climb);c.update(c.elapsedMs+2000);
  assert.equal(JSON.stringify(c.snapshot().climb),frozen);
});
test('alternating A/L builds canoe momentum and animates each actual paddle', () => {
  const c=create('canoe');tap(c,'a');tick(c,.2);tap(c,'l');tick(c,.2);
  const s=c.snapshot();assert.ok(s.canoe.speed>.2);assert.ok(s.progress>0);assert.equal(s.canoe.streak,1);
  assert.ok(s.canoe.strokes.enrico>0&&s.canoe.strokes.nur>0);
});
test('a repeated canoe press wobbles and loses momentum; the third capsizes', () => {
  const c=create('canoe');tap(c,'a');const speed=c.snapshot().canoe.speed;tap(c,'a');
  assert.ok(c.snapshot().canoe.speed<speed);assert.equal(c.snapshot().canoe.streak,2);assert.ok(Math.abs(c.snapshot().canoe.wobble)>.9);
  tap(c,'a');assert.equal(c.failed,true);assert.equal(c.snapshot().canoe.capsized,true);
  tick(c,1.5);assert.equal(c.failed,false);assert.equal(c.snapshot().canoe.lastPlayer,null);
});
test('holding a paddle or browser key repeat never supplies more strokes', () => {
  const c=create('canoe');c.pressKey('a',0);const score=c.score;
  for(let i=0;i<100;i++){c.pressKey('a',i*20,true);c.update(i*20);}
  assert.equal(c.score,score);assert.equal(c.snapshot().canoe.streak,1);assert.ok(c.progress<.04);
});
test('coordinated manual paddling reaches the destination', () => {
  const c=create('canoe');for(let i=0;i<160&&c.phase!=='complete';i++){tap(c,i%2?'l':'a');tick(c,.15);}
  assert.equal(c.phase,'complete');assert.equal(c.assisted,false);assert.ok(c.score>0);
});
test('surfing steering changes physical balance and position; excessive leaning falls', () => {
  const c=create('surf');c.pressKey('arrowright',0);c.pressKey('arrowdown',0);tick(c,.5);
  assert.ok(c.snapshot().surf.balance>.3);assert.ok(c.snapshot().surf.position>.5);
  tick(c,.7);assert.equal(c.failed,true);assert.equal(c.snapshot().surf.falling,true);
});
test('staying centered can lose the bright wave section, and shifting along the wave recovers it',()=>{
  const c=create('surf');
  const leanFor=seconds=>{for(let time=0;time<seconds;time+=.02){
    const s=c.snapshot().surf;c.releaseKey('a');c.releaseKey('d');
    if(s.balance>.035)c.pressKey('a',c.elapsedMs);else if(s.balance<-.035)c.pressKey('d',c.elapsedMs);
    tick(c,.02);assert.equal(c.failed,false);
  }};
  leanFor(2.2);assert.equal(c.snapshot().surf.position,.5);assert.equal(c.snapshot().surf.caught,false);
  const progress=c.progress;leanFor(.12);assert.equal(c.progress,progress,'being outside the painted shoulder stops progress');
  c.pressKey('arrowdown',c.elapsedMs);leanFor(.3);c.releaseKey('arrowdown');
  assert.ok(c.snapshot().surf.position>.55);assert.equal(c.snapshot().surf.caught,true);assert.ok(c.progress>progress);
});
test('short corrective leans can complete a wave manually', () => {
  const c=create('surf');
  for(let i=0;i<2000&&c.phase!=='complete';i++){
    const s=c.snapshot().surf;
    for(const key of ['a','d','w','s'])c.releaseKey(key);
    if(s.balance>.035)c.pressKey('a',c.elapsedMs);else if(s.balance<-.035)c.pressKey('d',c.elapsedMs);
    if(s.position>s.wave+.025)c.pressKey('w',c.elapsedMs);else if(s.position<s.wave-.025)c.pressKey('s',c.elapsedMs);
    tick(c,.02);assert.equal(c.failed,false);
  }
  assert.equal(c.phase,'complete');assert.ok(c.score>0);assert.equal(c.assisted,false);
});
test('windsurf sail trim and heading respond independently; poor trim slows the board', () => {
  const good=create('windsurf'),bad=create('windsurf');
  bad.pressKey('arrowup',0);tick(good,1);tick(bad,1);bad.releaseKey('arrowup');
  assert.ok(bad.snapshot().windsurf.sail>good.snapshot().windsurf.sail);
  assert.ok(bad.snapshot().windsurf.speed<good.snapshot().windsurf.speed);
  const heading=good.snapshot().windsurf.heading;good.pressKey('arrowright',good.elapsedMs);tick(good,.3);
  assert.ok(good.snapshot().windsurf.heading>heading);
});
test('manual sail trim and steering reach the windsurf buoy', () => {
  const c=create('windsurf');
  for(let i=0;i<2200&&c.phase!=='complete';i++){
    const s=c.snapshot().windsurf;for(const key of ['a','d','w','s'])c.releaseKey(key);
    if(s.heading>s.targetHeading+.015)c.pressKey('a',c.elapsedMs);else if(s.heading<s.targetHeading-.015)c.pressKey('d',c.elapsedMs);
    if(s.sail>s.targetTrim+.015)c.pressKey('s',c.elapsedMs);else if(s.sail<s.targetTrim-.015)c.pressKey('w',c.elapsedMs);
    tick(c,.02);assert.equal(c.failed,false);
  }
  assert.equal(c.phase,'complete');assert.equal(c.assisted,false);
});
test('oversteering or overtrim can capsize the windsurf board and retry', () => {
  const c=create('windsurf');c.pressKey('arrowright',0);c.pressKey('arrowup',0);tick(c,2);
  assert.equal(c.failed,true);assert.equal(c.snapshot().windsurf.falling,true);tick(c,1.5);assert.equal(c.failed,false);
});
test('Journey/focus pause freezes every simulation and clears held movement on resume', () => {
  for(const kind of ['platformer','climb','canoe','surf','windsurf']){
    const c=create(kind);c.pressKey(kind==='canoe'?'a':'arrowright',0);c.update(100);
    c.setPaused(true,100);const before=JSON.stringify(c.snapshot());c.update(30000);
    assert.equal(JSON.stringify(c.snapshot()),before,kind);c.setPaused(false,30000);c.update(30100);
    assert.ok(c.elapsedMs<30000,kind);
  }
});
test('snapshot copies cannot mutate the live physical model',()=>{
  const c=create('climb'),s=c.snapshot();s.climb.limbs[0].hold=null;s.climb.holds[0].x=100;
  assert.notEqual(c.snapshot().climb.limbs[0].hold,null);assert.notEqual(c.snapshot().climb.holds[0].x,100);
});
test('Game routes raw A/L strokes, keeps identities, and does not award records on skip',()=>{
  const g=visit('toya-lake');const ids=g.actors.map(p=>p.id).join(',');g.startActivity();
  g.keyDown('a');g.keyUp('a');gameTick(g,.2);g.keyDown('l');g.keyUp('l');gameTick(g,.2);
  assert.ok(g.timing.progress>0);assert.equal(g.keys.size,0);assert.equal(g.actors.map(p=>p.id).join(','),ids);
  g.activityAction('skip');assert.equal(g.activityBest,0);g.activityAction('exit');assert.equal(g.timing,null);
  assert.equal(g.story.enabled(g,'view'),true,'a skipped run leaves its choice available');
});
test('manual completed canoe scores persist through schema6 reload with old memories',()=>{
  const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
  const g=visit('toya-lake',storage);g.progress.memories=['legacy-picture','unknown-stable-id'];g.startActivity();
  for(let i=0;i<170&&g.timing.phase!=='complete';i++){g.keyDown(i%2?'l':'a');g.keyUp(i%2?'l':'a');gameTick(g,.16);}
  assert.equal(g.timing.phase,'complete');assert.ok(g.activityBest>0);g.activityAction('exit');
  assert.equal(g.story.enabled(g,'view'),false,'a successful run removes its choice');g.persist();
  const restored=new Game(storage,true);assert.ok(restored.progress.activityBests.canoe>0);
  assert.equal(Array.from(restored.progress.memories).join(','),'legacy-picture,unknown-stable-id');assert.equal(restored.progress.version,6);
  assert.ok(restored.progress.scenes['toya-lake'].completedActions.includes('activity:canoe'));
  restored.travel('toya-lake');gameTick(restored,.8);
  assert.equal(restored.story.enabled(restored,'view'),true,'a fresh visit restores the choice');
  restored.replayScene();gameTick(restored,.8);
  assert.equal(restored.story.enabled(restored,'view'),true,'replay also offers the choice');
});
test('Game Journey pauses immediately and resumes without held platformer movement',()=>{
  const g=visit('vonder-apartment');g.startActivity('platformer');g.keyDown('d');gameTick(g,.1);g.openJourney();
  const before=JSON.stringify(g.timing.snapshot());gameTick(g,10);assert.equal(JSON.stringify(g.timing.snapshot()),before);
  g.closeJourney();gameTick(g,.5);assert.ok(g.timing.elapsedMs<1000);
});

fs.mkdirSync('tests/results',{recursive:true});
fs.writeFileSync('tests/results/timing-report.json',JSON.stringify({total:results.length,passed:results.filter(r=>r.pass).length,results},null,2));
if(results.some(r=>!r.pass))process.exitCode=1;
