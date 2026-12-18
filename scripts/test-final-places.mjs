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
function visit(g,id){g.travel(id);tick(g,1);if(id==='tenerife-coast')finish(g);}
function sea(g,kind='surf'){visit(g,'tenerife-coast');g.activate(kind==='surf'?'surf-marker':'windsurf-marker');for(let n=0;n<100&&g.coast.phase==='beach';n++)g.tick(20);assert.equal(g.coast.phase,kind);}
const store=(data)=>{const m=new Map(data?[['ne.v06',JSON.stringify(data)]]:[]);return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};

test('17 scene registry entries: previous 14 and precisely 3 additions',()=>{assert.equal(sceneList.length,17);assert.equal(new Set(sceneList.map(x=>x.location.id)).size,17);assert.equal(sceneList.filter(x=>x.location.worldId==='amsterdam').length,2);assert.equal(sceneList.filter(x=>x.location.worldId==='islands').length,1);});
test('Tenerife remains one setting with beach and sea phases',()=>{assert.equal(scenes['tenerife-coast'].activity,'coast');assert.equal(sceneList.filter(x=>/tenerife/.test(x.location.id)).length,1);});
test('Every runtime asset exists',()=>{for(const p of Object.values(assets))assert.ok(fs.existsSync('public/'+p),p);});
test('Both Amsterdam settings reuse ExplorationStory and normal protagonists',()=>{for(const id of ['amsterdam-canal','amsterdam-apartment']){const g=new Game(undefined,true);visit(g,id);assert.equal(g.content.activity,undefined);assert.equal(g.actors.length,2);assert.equal(g.state.player.id,'nur');}});
test('The global next arrow connects Amsterdam canal to home without a portal dot',()=>{const g=new Game();visit(g,'amsterdam-canal');g.activate('@next');tick(g,1);assert.equal(g.location.id,'amsterdam-apartment');});
test('Home has one purposeful conversation point and no kitchen or picture aliases',()=>{const g=new Game();visit(g,'amsterdam-apartment');assert.deepEqual(Array.from(g.location.interactions.map(i=>i.id)),['home']);g.activate('kitchen');assert.equal(g.state.sequence,'unpack');g.activate('home');assert.equal(g.state.sequence,'unpack');finish(g);assert.equal(g.location.id,'amsterdam-apartment');});
test('Home conversation ends in ordinary exploration without collectible state',()=>{const g=new Game();visit(g,'amsterdam-apartment');g.activate('home');finish(g);assert.equal(g.state.mode,'world');assert.equal(g.state.stage,'together');assert.equal(g.scriptPresentation.photo,undefined);assert.equal(g.scriptPresentation.placement,undefined);assert.deepEqual(Array.from(g.progress.memories),[]);g.openJourney();assert.equal(g.journey.selectedSceneId,'amsterdam-apartment');g.closeJourney();});
test('Beach spawns two independent people on dry land',()=>{const g=new Game(undefined,true);visit(g,'tenerife-coast');assert.equal(g.coast.phase,'beach');for(const a of g.actors)assert.ok(g.nav.walkable(a));});
test('Both beach choices have a clear approach past the companion',()=>{
 for(const kind of ['surf','windsurf']){
  const g=new Game();visit(g,'tenerife-coast');
  const choice=g.activeInteractions.find(item=>item.id===kind+'-marker');
  g.navigate(choice.position,choice.id);
  for(let n=0;n<500&&g.coast.phase==='beach';n++){
   g.tick(20);
   assert.ok(g.state.player.x-g.state.companion.x>60,'the follower stays clear of the leading silhouette');
  }
  assert.equal(g.coast.phase,kind);
 }
});
test('Each ride follows its own water contact and returns to the same sandy landing',()=>{
 for(const kind of ['surf','windsurf']){
  const g=new Game();sea(g,kind);
  const shore=g.actors.map(({x,y})=>[x,y]);
  const nav=new Navigation(g.content.coast.waterArea,[],1672,941);
  const rider=g.coast.position, start=rider.x;
  assert.equal(g.platformer,null);assert.equal(g.line,undefined);assert.equal(g.activeInteractions.length,0);
  for(let n=0;n<300&&g.coast.phase!== 'beach';n++){
   g.tick(20);assert.ok(nav.walkable(rider));
   assert.deepEqual(g.actors.map(({x,y})=>[x,y]),shore);
  }
  assert.ok(Math.abs(rider.x-start)>240);assert.equal(g.coast.phase,'beach');assert.equal(g.state.mode,'world');
  assert.ok(g.scriptSectionCompleted(kind));assert.ok(g.activeInteractions.some(h=>h.id===(kind==='surf'?'windsurf-marker':'surf-marker')));
 }
});
test('Entering a ride clears previous walk input and Journey freezes the motion',()=>{
 const g=new Game();visit(g,'tenerife-coast');g.navigate({x:950,y:810});g.keys.add('d');
 g.activate('surf-marker');for(let i=0;i<100&&g.coast.phase==='beach';i++)g.tick(20);
 assert.equal(g.coast.phase,'surf');assert.equal(g.keys.size,0);
 for(const actor of g.actors)assert.equal(actor.path.length,0);
 tick(g,.6);g.openJourney();const before=JSON.stringify(g.coast);tick(g,10);
 assert.equal(JSON.stringify(g.coast),before);g.closeJourney();tick(g,5);assert.equal(g.coast.phase,'beach');
});
test('Switching locations during a water turn is safe',()=>{const g=new Game(undefined,true);sea(g,'windsurf');visit(g,'amsterdam-canal');assert.equal(g.state.player.id,'nur');assert.equal(g.coast.phase,'beach');assert.equal(g.state.sequence,'canal');finish(g);assert.equal(g.state.mode,'world');});
test('Legacy IDs survive reload while a water session safely resumes ashore',()=>{const s=store({version:6,sceneId:'tenerife-coast',visited:['tenerife-coast'],memories:['tenerife-sea-memory','future-memory'],scenes:{},activityBests:{surf:1234}}),g=new Game(s,true);sea(g,'windsurf');g.persist();const r=new Game(s,true);assert.equal(r.location.id,'modena-2019');visit(r,'tenerife-coast');assert.equal(r.location.id,'tenerife-coast');assert.equal(r.coast.phase,'beach');assert.equal(r.state.player.id,'nur');assert.ok(r.nav.walkable(r.state.player));assert.deepEqual(Array.from(r.progress.memories),['tenerife-sea-memory','future-memory']);assert.equal(r.progress.activityBests.surf,1234);});
test('Home playback preserves old IDs and schema6 without adding rewards',()=>{const s=store({version:6,sceneId:'amsterdam-apartment',visited:['amsterdam-apartment'],memories:['toya-icecream-memory','future-memory'],scenes:{}}),g=new Game(s);visit(g,'amsterdam-apartment');g.activate('home');finish(g);g.persist();assert.deepEqual(Array.from(new Game(s).progress.memories),['toya-icecream-memory','future-memory']);assert.equal(g.progress.version,6);});
test('All new memories are labelled illustration placeholders',()=>{for(const id of ['amsterdam-canal','amsterdam-apartment','tenerife-coast'])for(const m of scenes[id].memories)assert.equal(m.placeholder,true);});
test('Beach arrival completes its entry and exposes two independent optional activity markers',()=>{
 const g=new Game(undefined,true);visit(g,'tenerife-coast');assert.equal(g.line,undefined);assert.equal(g.platformer,null);
 const markers=g.activeInteractions.filter(h=>['surf-marker','windsurf-marker'].includes(h.id));assert.equal(markers.length,2);
 assert.ok(markers.every(h=>h.markerKind==='activity'));assert.notDeepEqual(markers[0].hit,markers[1].hit);
 assert.equal(g.activeInteractions.some(h=>h.id==='water'),false);
});
fs.writeFileSync('tests/results/final-places-report.json',JSON.stringify({total:out.length,passed:out.filter(r=>r.pass).length,results:out},null,2));
if(out.some(r=>!r.pass))process.exitCode=1;
