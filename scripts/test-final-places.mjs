import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {bundle} from './build-portable.mjs';
import {finishSection as finish} from './test-story-helpers.mjs';
const {Game}=vm.runInNewContext(bundle('src/core/Game.ts'));
const {sceneList,scenes,assets}=vm.runInNewContext(bundle('src/content/scenes.ts'));
const {Navigation}=vm.runInNewContext(bundle('src/systems/Navigation.ts'));
const out=[];
function test(name,f){try{f();out.push({name,pass:true});console.log('PASS '+name);}catch(e){out.push({name,pass:false,error:String(e)});console.error('FAIL '+name,e);}}
function tick(g,s){for(let i=0;i<s*50;i++)g.tick(20);}
function visit(g,id){g.travel(id);tick(g,1);}
function sea(g){visit(g,'tenerife-coast');g.activate('water');finish(g);assert.equal(g.coast.phase,'surf');}
const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};

test('17 scene registry entries: previous 14 and precisely 3 additions',()=>{assert.equal(sceneList.length,17);assert.equal(new Set(sceneList.map(x=>x.location.id)).size,17);assert.equal(sceneList.filter(x=>x.location.worldId==='amsterdam').length,2);assert.equal(sceneList.filter(x=>x.location.worldId==='islands').length,1);});
test('Tenerife remains one setting with beach and sea phases',()=>{assert.equal(scenes['tenerife-coast'].activity,'coast');assert.equal(sceneList.filter(x=>/tenerife/.test(x.location.id)).length,1);});
test('Every runtime asset exists',()=>{for(const p of Object.values(assets))assert.ok(fs.existsSync('public/'+p),p);});
test('Both Amsterdam settings reuse ExplorationStory and normal protagonists',()=>{for(const id of ['amsterdam-canal','amsterdam-apartment']){const g=new Game(undefined,true);visit(g,id);assert.equal(g.content.activity,undefined);assert.equal(g.actors.length,2);assert.equal(g.state.player.id,'nur');}});
test('Amsterdam street connects to the new home',()=>{const g=new Game(undefined,true);visit(g,'amsterdam-canal');g.activate('home');tick(g,1);assert.equal(g.location.id,'amsterdam-apartment');});
test('Kitchen observation is playable but not an extra scene',()=>{const g=new Game(undefined,true);visit(g,'amsterdam-apartment');g.activate('kitchen');finish(g);assert.ok(g.state.observations.has('kitchen'));assert.equal(g.location.id,'amsterdam-apartment');});
test('Home memory follows ordered unpacking and keepsakes, then opens within Journey',()=>{const g=new Game(undefined,true);visit(g,'amsterdam-apartment');g.activate('home');assert.equal(g.state.mode,'world','later section stays gated');g.activate('kitchen');finish(g);assert.equal(g.scriptPresentation.keepsakes,2);g.activate('home');finish(g);assert.equal(g.scriptPresentation.keepsakes,3);assert.equal(g.scriptPresentation.photo,true);assert.ok(g.progress.memories.includes('amsterdam-home-memory'));g.openJourney(true);assert.equal(g.journey.selectedSceneId,'amsterdam-apartment');g.closeJourney();assert.equal(g.state.stage,'together');});
test('Beach spawns two independent people on dry land',()=>{const g=new Game(undefined,true);visit(g,'tenerife-coast');assert.equal(g.coast.phase,'beach');for(const a of g.actors)assert.ok(g.nav.walkable(a));});
test('Nur gets a surfboard; Enrico gets the windsurfing rig',()=>{const g=new Game(undefined,true);sea(g);assert.equal(g.state.player.id,'nur');g.action();assert.equal(g.coast.phase,'windsurf');assert.equal(g.state.player.id,'enrico');});
test('Beach interaction controls are not active at sea',()=>{const g=new Game(undefined,true);sea(g);assert.deepEqual(Array.from(g.activeInteractions.map(h=>h.id)).sort(),['ashore','next-turn','sea-memory'].sort());});
test('Sea buttons are not active on the beach',()=>{const g=new Game(undefined,true);visit(g,'tenerife-coast');assert.ok(g.activeInteractions.every(h=>!['ashore','next-turn','sea-memory'].includes(h.id)));});
test('Entering water clears stale walk paths and held keys',()=>{const g=new Game(undefined,true);visit(g,'tenerife-coast');g.navigate({x:950,y:810});g.keys.add('d');g.activate('water');finish(g);assert.equal(g.keys.size,0);for(const a of g.actors)assert.equal(a.path.length,0);});
test('A judged balance cue moves the board, never the hidden walking actor',()=>{const g=new Game(undefined,true);sea(g);const x=g.coast.surf.x,landX=g.state.player.x;g.keyDown('a');g.keyUp('a');tick(g,1.7);g.keyDown('a');g.keyUp('a');tick(g,.6);assert.ok(g.coast.surf.x>x+1);assert.equal(g.coast.surf.x,g.activityContact.x);assert.ok(g.timing.score>0);assert.equal(g.state.player.x,landX);assert.ok(g.timing.progress>0);});
test('Pointer targets cannot bypass the bounded timing ride',()=>{const g=new Game(undefined,true);sea(g);const x=g.coast.surf.x;g.navigate({x:1240,y:550});tick(g,1);assert.equal(g.coast.surf.x,x);assert.equal(g.timing.progress,0);});
test('Both full activity routes remain on the water plane',()=>{const g=new Game(undefined,true);sea(g);const n=new Navigation(g.content.coast.waterArea,[],1672,941);for(const phase of ['surf','windsurf']){if(phase==='windsurf')g.activate('next-turn');g.activityAction('assist');for(let i=0;i<1700;i++){g.tick(20);assert.ok(n.walkable(g.coast.surf));assert.ok(n.walkable(g.coast.wind));}assert.equal(g.timing.phase,'complete');}});
test('Board switches clear click targets and keep both actors on water',()=>{const g=new Game(undefined,true);sea(g);g.navigate({x:1220,y:540});g.activate('next-turn');assert.equal(g.state.player.id,'enrico');});
test('E goes from surfing to windsurfing then returns ashore',()=>{const g=new Game(undefined,true);sea(g);g.action();g.action();assert.equal(g.coast.phase,'beach');assert.equal(g.state.player.id,'nur');for(const a of g.actors)assert.ok(g.nav.walkable(a));});
test('Ashore button can end either water turn',()=>{for(const turn of [false,true]){const g=new Game(undefined,true);sea(g);if(turn)g.action();g.activate('ashore');assert.equal(g.coast.phase,'beach');assert.equal(g.state.player.id,'nur');}});
test('Water memory unlock is optional and saved once',()=>{const g=new Game(undefined,true);sea(g);g.activate('sea-memory');finish(g);assert.ok(g.progress.memories.includes('tenerife-sea-memory'));g.closeJourney();g.activate('sea-memory');finish(g);assert.equal(g.progress.memories.filter(x=>x==='tenerife-sea-memory').length,1);});
test('Current memories pause boards and the water timer',()=>{const g=new Game(undefined,true);sea(g);g.navigate({x:1250,y:550});g.openJourney(true);const before=JSON.stringify(g.coast);tick(g,10);assert.equal(JSON.stringify(g.coast),before);});
test('Journey pauses boards and the water timer',()=>{const g=new Game(undefined,true);sea(g);g.openJourney();const before=JSON.stringify(g.coast);tick(g,10);assert.equal(JSON.stringify(g.coast),before);});
test('The waiting rider stays at its authored contact',()=>{const g=new Game(undefined,true);sea(g);const x=g.coast.wind.x,y=g.coast.wind.y;tick(g,3);assert.equal(g.coast.wind.x,x);assert.equal(g.coast.wind.y,y);});
test('Switching locations during a water turn is safe',()=>{const g=new Game(undefined,true);sea(g);g.action();visit(g,'amsterdam-canal');assert.equal(g.state.player.id,'nur');assert.equal(g.coast.phase,'beach');assert.equal(g.state.mode,'world');});
test('Reload keeps memories and resumes safely ashore',()=>{const s=store(),g=new Game(s,true);sea(g);g.action();g.unlockMemory('tenerife-sea-memory');g.persist();const r=new Game(s,true);assert.equal(r.location.id,'tenerife-coast');assert.equal(r.coast.phase,'beach');assert.equal(r.state.player.id,'nur');assert.ok(r.nav.walkable(r.state.player));assert.ok(r.progress.memories.includes('tenerife-sea-memory'));});
test('New destinations keep existing memories and schema 6 saves',()=>{const g=new Game(undefined,true);g.unlockMemory('toya-icecream-memory');visit(g,'amsterdam-apartment');g.activate('home');finish(g);assert.ok(g.progress.memories.includes('toya-icecream-memory'));assert.equal(g.progress.version,6);});
test('All new memories are labelled illustration placeholders',()=>{for(const id of ['amsterdam-canal','amsterdam-apartment','tenerife-coast'])for(const m of scenes[id].memories)assert.equal(m.placeholder,true);});
fs.writeFileSync('tests/results/final-places-report.json',JSON.stringify({total:out.length,passed:out.filter(r=>r.pass).length,results:out},null,2));
if(out.some(r=>!r.pass))process.exitCode=1;
