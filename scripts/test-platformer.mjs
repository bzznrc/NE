import assert from 'node:assert/strict';
import { finishSection } from './test-story-helpers.mjs';
import fs from 'node:fs';
import vm from 'node:vm';
import { bundle } from './build-portable.mjs';

const { PlatformSession } = vm.runInNewContext(bundle('src/activities/PlatformSession.ts'));
const { Game } = vm.runInNewContext(bundle('src/core/Game.ts'));
const results = [];
function test(name, run) {
  try { run(); results.push({ name, pass: true }); console.log('PASS', name); }
  catch (error) { results.push({ name, pass: false, error: String(error) }); console.error('FAIL', name, error); }
}
const create = () => { const c = new PlatformSession(); c.start(0); return c; };
function tick(c, seconds, step = 10) { for (let t = 0; t < seconds * 1000; t += step) c.update(c.snapshot().elapsedMs + step); }
function tap(c, key) { c.pressKey(key, c.snapshot().elapsedMs); c.releaseKey(key); }
function visit(id, storage) { const g = new Game(storage, true); g.travel(id); for (let i=0;i<50;i++)g.tick(20); return g; }
function gameTick(g, seconds) { for(let i=0;i<seconds*50;i++)g.tick(20); }

test('Tablet controls follow the available pointer, independent of reported touch count',()=>{
  const ui = bundle('src/ui/ActivityInterface.ts');
  const tokens = bundle('src/ui/tokens.ts');
  for (const [maxTouchPoints,coarse] of [[0,true],[1,true],[10,false],[0,false]]) {
    const context = vm.createContext({
      navigator:{maxTouchPoints},matchMedia:query=>({matches:coarse && query.includes('any-pointer: coarse')}),
    });
    const {platformPads} = vm.runInContext(ui,context);
    assert.equal(vm.runInContext(tokens,context).touchUI,coarse);
    assert.equal(new Set(platformPads.map(pad=>pad.key)).size,6);
  }
});
test('the television waits in practice until a player starts', () => {
  const session = new PlatformSession();
  session.update(10000);
  assert.equal(session.phase, 'practice');
  assert.equal(session.elapsedMs, 0);
  session.pressKey('enter', 10000);
  assert.equal(session.phase, 'running');
});
test('WASD and arrow keys control two independent platformer players simultaneously', () => {
  const c=create(), start=c.snapshot().players;
  c.pressKey('d',0);c.pressKey('arrowleft',0);tick(c,.2);
  const players=c.snapshot().players;
  assert.ok(players[0].x>start[0].x);assert.ok(players[1].x<start[1].x);
  tap(c,'w');assert.ok(c.snapshot().players[0].vy<0);
  assert.equal(c.snapshot().players[1].vy,0);
});
test('Corner controls support four fingers, separate releases, slide, pause and mixed keys', () => {
  const c = new PlatformSession();
  ['d','arrowleft','w','arrowup'].forEach((key, id) => c.setPointer(id, key, 0));
  tick(c, .12);
  const [nur, enrico] = c.snapshot().players;
  assert.ok(nur.vx > 0 && enrico.vx < 0 && nur.vy < 0 && enrico.vy < 0);
  c.setPointer(4, 'd', 120);
  c.setPointer(0, null, 120);
  assert.ok(c.isDown('d') && c.isDown('arrowleft'));
  c.setPointer(4, '', 120); assert.ok(!c.isDown('d'));
  c.setPointer(4, 'a', 120); assert.ok(c.isDown('a'));
  c.pressKey('a',120); c.setPointer(4, null, 120);
  assert.ok(c.isDown('a'));
  c.releaseKey('a'); assert.ok(!c.isDown('a'));
  c.setPaused(true, 130); c.setPaused(false, 230);
  assert.ok(!c.isDown('arrowleft') && !c.isDown('w'));
  assert.equal(c.pointerKey(2), undefined);
});
test('a solo platformer jump cannot reach the first raised ledge', () => {
  const c=create();tap(c,'w');
  let highest=500;for(let i=0;i<100;i++){tick(c,.01);highest=Math.min(highest,c.snapshot().players[0].y);}
  assert.ok(highest>385);assert.equal(c.snapshot().switch.active,false);
});
test('each player can buffer one jump shortly before landing without jumping the other player',()=>{
  for(const [index,key]of [[0,'w'],[1,'arrowup']]){
    const c=create();tap(c,key);tick(c,.7);
    assert.equal(c.snapshot().players[index].grounded,false);
    tap(c,key);tick(c,.1);const players=c.snapshot().players;
    assert.ok(players[index].vy<0,'the early press launches after touching down');
    assert.equal(players[1-index].grounded,true);assert.equal(players[1-index].vy,0);
  }
});
test('expired or held jump presses never become an automatic bounce or a midair extra jump',()=>{
  const c=create();tap(c,'w');tick(c,.05);const velocity=c.snapshot().players[0].vy;
  tap(c,'w');assert.equal(c.snapshot().players[0].vy,velocity,'taking off consumes ledge grace');
  tick(c,.55);tap(c,'w');tick(c,.3);
  assert.equal(c.snapshot().players[0].grounded,true,'a press150ms before landing expires');
  c.pressKey('w',c.elapsedMs);tick(c,1);c.pressKey('w',c.elapsedMs,true);tick(c,.2);
  assert.equal(c.snapshot().players[0].grounded,true,'holding or browser repeat cannot queue another jump');
});
test('a jump buffered just before landing on a partner uses the normal jump from the partner head',()=>{
  const c=create();
  c.pressKey('arrowright',0);tick(c,.37);c.releaseKey('arrowright');tick(c,.2);
  c.pressKey('d',c.elapsedMs);tap(c,'w');tick(c,.59);c.releaseKey('d');tap(c,'w');tick(c,.11);
  const players=c.snapshot().players;
  assert.ok(players[0].y<players[1].y-players[1].height&&players[0].vy<0);
  assert.equal(players[0].standingOn,null);assert.equal(players[1].grounded,true);
});
test('ledge grace accepts a slightly late jump but expires before it can become a midair jump',()=>{
  for(const [delay,canJump]of [[.03,true],[.1,false]]){
    const c=create();
    c.pressKey('arrowright',0);tick(c,.37);c.releaseKey('arrowright');tick(c,.2);
    c.pressKey('d',c.elapsedMs);tap(c,'w');tick(c,.62);c.releaseKey('d');tick(c,.08);
    c.pressKey('d',c.elapsedMs);tap(c,'w');tick(c,.73);c.releaseKey('d');tick(c,.16);
    assert.equal(c.snapshot().players[0].y,385);
    c.pressKey('d',c.elapsedMs);
    for(let i=0;i<100&&c.snapshot().players[0].grounded;i++)tick(c,.01);
    c.releaseKey('d');tick(c,delay);assert.equal(c.snapshot().players[0].grounded,false);
    const velocity=c.snapshot().players[0].vy;tap(c,'w');
    assert.equal(c.snapshot().players[0].vy,canJump?-450:velocity);
  }
});
test('Journey or focus pause clears a pending platformer jump before resuming the landing',()=>{
  const c=create();tap(c,'w');tick(c,.7);tap(c,'w');
  c.setPaused(true,700);c.update(10000);c.setPaused(false,10000);c.update(10150);
  assert.equal(c.snapshot().players[0].grounded,true);
  assert.equal(c.snapshot().players[0].vy,0);
});
test('platformer players can jump on a partner and activate the actual lift', () => {
  const c=create();
  // Park Enrico under the ledge, then use his head as the first step.
  c.pressKey('arrowright',0);tick(c,.37);c.releaseKey('arrowright');tick(c,.2);
  c.pressKey('d',c.elapsedMs);tap(c,'w');tick(c,.62);c.releaseKey('d');tick(c,.08);
  let players=c.snapshot().players;
  assert.equal(players[0].standingOn,1,'Nur lands on Enrico');
  c.pressKey('d',c.elapsedMs);tap(c,'w');tick(c,.73);c.releaseKey('d');tick(c,.16);
  const state=c.snapshot();
  assert.equal(state.switch.active,true,'a player actually reaches the switch');
  tick(c,1.7);assert.equal(c.snapshot().lift,385);
  c.pressKey('d',c.elapsedMs);tick(c,.3);c.releaseKey('d');tick(c,.15);
  c.pressKey('d',c.elapsedMs);tap(c,'w');tick(c,1.35);c.releaseKey('d');tick(c,.15);
  assert.equal(c.snapshot().players[0].atExit,true);assert.equal(c.phase,'running','both must reach the exit');
  c.pressKey('arrowright',c.elapsedMs);tap(c,'arrowup');tick(c,.95);c.releaseKey('arrowright');tick(c,.15);
  c.pressKey('arrowright',c.elapsedMs);tick(c,.15);c.releaseKey('arrowright');tick(c,.15);
  c.pressKey('arrowright',c.elapsedMs);tap(c,'arrowup');tick(c,1.3);c.releaseKey('arrowright');tick(c,.15);
  assert.equal(c.phase,'complete');assert.ok(c.snapshot().players.every(p=>p.atExit));
});
test('an empty lift waits for its rider and a missed final gap returns both players to the ledge', () => {
  const c = create();
  const hold = key => c.pressKey(key, c.elapsedMs);
  hold('arrowright'); tick(c, .37); c.releaseKey('arrowright'); tick(c, .2);
  hold('d'); tap(c, 'w'); tick(c, .62); c.releaseKey('d'); tick(c, .08);
  assert.equal(c.snapshot().players[0].standingOn, 1);
  hold('d'); tap(c, 'w'); hold('arrowleft'); tick(c, .73);
  c.releaseKey('d'); c.releaseKey('arrowleft'); tick(c, .16);
  assert.equal(c.snapshot().switch.active, true);
  assert.equal(c.snapshot().lift, 500);

  hold('arrowright'); tick(c, .73); c.releaseKey('arrowright'); tick(c, 1.7);
  const together = c.snapshot();
  assert.equal(together.checkpoint, true);
  assert.equal(together.players[1].y, 385);
  hold('d');
  for (let i = 0; i < 250 && !c.failed; i++) tick(c, .01);
  c.releaseKey('d');
  assert.equal(c.failed, true);
  tick(c, 1.4);
  const recovered = c.snapshot();
  assert.equal(c.failed, false);
  assert.equal(recovered.switch.active, true);
  assert.ok(recovered.players.every(p => p.grounded && p.y === 385 && !p.atExit));
});
test('a moving or jumping partner carries the planted rider without walking their legs', () => {
  const c = create();
  c.pressKey('arrowleft', 0); tick(c, .29); c.releaseKey('arrowleft'); tick(c, .2);
  tap(c, 'w'); tick(c, .8);
  const before = c.snapshot().players;
  assert.equal(before[0].standingOn, 1);
  tap(c, 'arrowup'); c.pressKey('arrowright', c.elapsedMs); tick(c, .22);
  const [rider, base] = c.snapshot().players;
  assert.equal(rider.standingOn, 1);
  assert.ok(base.y < before[1].y && base.x > before[1].x);
  assert.ok(Math.abs(rider.y - (base.y - base.height)) < .01);
  assert.equal(rider.walkDistance, before[0].walkDistance);
});
test('holding into the screen edge settles the feet', () => {
  const c = create();
  c.pressKey('a', 0); tick(c, 1);
  const stopped = c.snapshot().players[0];
  tick(c, .3);
  assert.equal(c.snapshot().players[0].walkDistance, stopped.walkDistance);
  assert.equal(stopped.vx, 0);
});
test('Game Journey pauses immediately and resumes without held platformer movement',()=>{
  const g=visit('vonder-apartment');finishSection(g);g.startPlatformer();g.keyDown('d');gameTick(g,.1);g.openJourney();
  const before=JSON.stringify(g.platformer.snapshot());gameTick(g,10);assert.equal(JSON.stringify(g.platformer.snapshot()),before);
  g.closeJourney();gameTick(g,.5);assert.ok(g.platformer.elapsedMs<1000);
});

fs.mkdirSync('tests/results',{recursive:true});
fs.writeFileSync('tests/results/platformer-report.json',JSON.stringify({total:results.length,passed:results.filter(r=>r.pass).length,results},null,2));
if(results.some(r=>!r.pass))process.exitCode=1;
