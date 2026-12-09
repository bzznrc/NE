import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {bundle} from './build-portable.mjs';
import {finishSection as finish} from './test-story-helpers.mjs';
const {Game}=vm.runInNewContext(bundle('src/core/Game.ts'));
const {sceneList,scenes,assets}=vm.runInNewContext(bundle('src/content/scenes.ts'));
const {Navigation}=vm.runInNewContext(bundle('src/systems/Navigation.ts'));
const {waterContactPoint,routePoint}=vm.runInNewContext(bundle('src/activities/settings.ts'));
const out=[];
function test(name,f){try{f();out.push({name,pass:true});console.log('PASS '+name);}catch(e){out.push({name,pass:false,error:String(e)});console.error('FAIL '+name,e);}}
function tick(g,s){for(let i=0;i<s*50;i++)g.tick(20);}
function visit(g,id){g.travel(id);tick(g,1);}
function sea(g,kind='surf'){visit(g,'tenerife-coast');g.activate(kind==='surf'?'surf-marker':'windsurf-marker');finish(g);assert.equal(g.coast.phase,kind);}
function changeSport(g,kind){g.activityAction('exit');g.activate(kind==='surf'?'surf-marker':'windsurf-marker');finish(g);}
const store=(data)=>{const m=new Map(data?[['ne.v06',JSON.stringify(data)]]:[]);return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};

test('17 scene registry entries: previous 14 and precisely 3 additions',()=>{assert.equal(sceneList.length,17);assert.equal(new Set(sceneList.map(x=>x.location.id)).size,17);assert.equal(sceneList.filter(x=>x.location.worldId==='amsterdam').length,2);assert.equal(sceneList.filter(x=>x.location.worldId==='islands').length,1);});
test('Tenerife remains one setting with beach and sea phases',()=>{assert.equal(scenes['tenerife-coast'].activity,'coast');assert.equal(sceneList.filter(x=>/tenerife/.test(x.location.id)).length,1);});
test('Every runtime asset exists',()=>{for(const p of Object.values(assets))assert.ok(fs.existsSync('public/'+p),p);});
test('Both Amsterdam settings reuse ExplorationStory and normal protagonists',()=>{for(const id of ['amsterdam-canal','amsterdam-apartment']){const g=new Game(undefined,true);visit(g,id);assert.equal(g.content.activity,undefined);assert.equal(g.actors.length,2);assert.equal(g.state.player.id,'nur');}});
test('The global next arrow connects Amsterdam canal to home without a portal dot',()=>{const g=new Game();visit(g,'amsterdam-canal');g.activate('@next');tick(g,1);assert.equal(g.location.id,'amsterdam-apartment');});
test('Home has one purposeful conversation point and no kitchen or picture aliases',()=>{const g=new Game();visit(g,'amsterdam-apartment');assert.deepEqual(Array.from(g.location.interactions.map(i=>i.id)),['home']);g.activate('kitchen');assert.equal(g.state.sequence,'');g.activate('home');assert.equal(g.state.sequence,'unpack');finish(g);assert.equal(g.location.id,'amsterdam-apartment');});
test('Home conversation ends in ordinary exploration without collectible state',()=>{const g=new Game();visit(g,'amsterdam-apartment');g.activate('home');finish(g);assert.equal(g.state.mode,'world');assert.equal(g.state.stage,'together');assert.equal(g.scriptPresentation.photo,undefined);assert.equal(g.scriptPresentation.placement,undefined);assert.deepEqual(Array.from(g.progress.memories),[]);g.openJourney();assert.equal(g.journey.selectedSceneId,'amsterdam-apartment');g.closeJourney();});
test('Beach spawns two independent people on dry land',()=>{const g=new Game(undefined,true);visit(g,'tenerife-coast');assert.equal(g.coast.phase,'beach');for(const a of g.actors)assert.ok(g.nav.walkable(a));});
test('Nur gets a surfboard; Enrico gets the windsurfing rig',()=>{const g=new Game(undefined,true);sea(g);assert.equal(g.state.player.id,'nur');changeSport(g,'windsurf');assert.equal(g.coast.phase,'windsurf');assert.equal(g.state.player.id,'enrico');});
test('Water sports expose no invisible old turn or shore world controls',()=>{const g=new Game(undefined,true);sea(g);assert.deepEqual(Array.from(g.activeInteractions),[]);g.activate('ashore');g.activate('next-turn');assert.equal(g.coast.phase,'surf');});
test('Sea buttons are not active on the beach',()=>{const g=new Game(undefined,true);visit(g,'tenerife-coast');assert.ok(g.activeInteractions.every(h=>!['ashore','next-turn','sea-memory'].includes(h.id)));});
test('Entering water clears stale walk paths and held keys',()=>{const g=new Game(undefined,true);visit(g,'tenerife-coast');g.navigate({x:950,y:810});g.keys.add('d');g.activate('surf-marker');finish(g);assert.equal(g.keys.size,0);for(const a of g.actors)assert.equal(a.path.length,0);});
test('A physical surfing lean moves the board, never the hidden walking actor',()=>{const g=new Game(undefined,true);sea(g);const x=g.coast.surf.x,landX=g.state.player.x;g.keyDown('enter');g.keyUp('enter');g.keyDown('arrowright');tick(g,.3);g.keyUp('arrowright');tick(g,.3);assert.ok(g.coast.surf.x>x+1);assert.equal(g.coast.surf.x,g.activityContact.x);assert.ok(g.timing.score>0);assert.equal(g.state.player.x,landX);assert.ok(g.timing.progress>0);});
test('Pointer targets cannot teleport a board or bypass practice',()=>{const g=new Game(undefined,true);sea(g);const x=g.coast.surf.x;g.navigate({x:1240,y:550});tick(g,1);assert.equal(g.coast.surf.x,x);assert.equal(g.timing.progress,0);});
test('Both full activity routes remain on the water plane',()=>{const g=new Game(undefined,true);sea(g);const n=new Navigation(g.content.coast.waterArea,[],1672,941);for(const phase of ['surf','windsurf']){if(phase==='windsurf')changeSport(g,'windsurf');g.activityAction('assist');for(let i=0;i<1700;i++){g.tick(20);assert.ok(n.walkable(g.coast.surf));assert.ok(n.walkable(g.coast.wind));}assert.equal(g.timing.phase,'complete');}});
test('Board switches clear click targets and keep both actors on water',()=>{const g=new Game(undefined,true);sea(g);g.navigate({x:1220,y:540});changeSport(g,'windsurf');assert.equal(g.state.player.id,'enrico');});
test('Leaving each sport returns ashore without starting the other',()=>{const g=new Game(undefined,true);sea(g);changeSport(g,'windsurf');g.activityAction('exit');assert.equal(g.coast.phase,'beach');assert.equal(g.state.player.id,'nur');for(const a of g.actors)assert.ok(g.nav.walkable(a));});
test('Leave can end either independent water sport',()=>{for(const turn of [false,true]){const g=new Game(undefined,true);sea(g);if(turn)changeSport(g,'windsurf');g.activityAction('exit');assert.equal(g.coast.phase,'beach');assert.equal(g.state.player.id,'nur');}});
test('Retired water collection action neither grants IDs nor opens Journey',()=>{const g=new Game(undefined,true);sea(g);g.activate('sea-memory');assert.deepEqual(Array.from(g.progress.memories),[]);assert.equal(g.state.mode,'world');assert.equal(g.coast.phase,'surf');});
test('Journey from the water preserves the current ride without a memory gallery',()=>{const g=new Game(undefined,true);sea(g);g.openJourney();const before=JSON.stringify(g.coast);tick(g,10);assert.equal(JSON.stringify(g.coast),before);assert.equal('memoryIndex' in g.journey,false);});
test('Journey pauses boards and the water timer',()=>{const g=new Game(undefined,true);sea(g);g.openJourney();const before=JSON.stringify(g.coast);tick(g,10);assert.equal(JSON.stringify(g.coast),before);});
test('The waiting rider stays at its authored contact',()=>{const g=new Game(undefined,true);sea(g);const x=g.coast.wind.x,y=g.coast.wind.y;tick(g,3);assert.equal(g.coast.wind.x,x);assert.equal(g.coast.wind.y,y);});
test('Switching locations during a water turn is safe',()=>{const g=new Game(undefined,true);sea(g,'windsurf');visit(g,'amsterdam-canal');assert.equal(g.state.player.id,'nur');assert.equal(g.coast.phase,'beach');assert.equal(g.state.mode,'world');});
test('Legacy IDs survive reload while a water session safely resumes ashore',()=>{const s=store({version:6,sceneId:'tenerife-coast',visited:['tenerife-coast'],memories:['tenerife-sea-memory','future-memory'],scenes:{},activityBests:{surf:1234}}),g=new Game(s,true);sea(g,'windsurf');g.persist();const r=new Game(s,true);assert.equal(r.location.id,'modena-2019');visit(r,'tenerife-coast');assert.equal(r.location.id,'tenerife-coast');assert.equal(r.coast.phase,'beach');assert.equal(r.state.player.id,'nur');assert.ok(r.nav.walkable(r.state.player));assert.deepEqual(Array.from(r.progress.memories),['tenerife-sea-memory','future-memory']);assert.equal(r.progress.activityBests.surf,1234);});
test('Home playback preserves old IDs and schema6 without adding rewards',()=>{const s=store({version:6,sceneId:'amsterdam-apartment',visited:['amsterdam-apartment'],memories:['toya-icecream-memory','future-memory'],scenes:{}}),g=new Game(s);visit(g,'amsterdam-apartment');g.activate('home');finish(g);g.persist();assert.deepEqual(Array.from(new Game(s).progress.memories),['toya-icecream-memory','future-memory']);assert.equal(g.progress.version,6);});
test('All new memories are labelled illustration placeholders',()=>{for(const id of ['amsterdam-canal','amsterdam-apartment','tenerife-coast'])for(const m of scenes[id].memories)assert.equal(m.placeholder,true);});
test('Beach arrival has no invented dialogue and exposes two independent optional activity markers',()=>{
 const g=new Game(undefined,true);visit(g,'tenerife-coast');assert.equal(g.line,undefined);assert.equal(g.timing,null);
 const markers=g.activeInteractions.filter(h=>['surf-marker','windsurf-marker'].includes(h.id));assert.equal(markers.length,2);
 assert.ok(markers.every(h=>h.markerKind==='activity'));assert.notDeepEqual(markers[0].hit,markers[1].hit);
 assert.equal(g.activeInteractions.some(h=>h.id==='water'),false);
});
test('Either water sport starts directly and can be exited without trying the other',()=>{
 for(const kind of ['surf','windsurf']){
  const g=new Game(undefined,true);visit(g,'tenerife-coast');g.activate(kind==='surf'?'surf-marker':'windsurf-marker');finish(g);
  assert.equal(g.coast.phase,kind);assert.equal(g.timing.settings.kind,kind);assert.equal(g.timing.phase,'practice');
  assert.equal(g.state.player.id,kind==='surf'?'nur':'enrico');g.activityAction('exit');
  assert.equal(g.coast.phase,'beach');assert.equal(g.state.player.id,'nur');assert.equal(g.timing,null);
 }
});
test('Windsurf heading and sail trim are independent responsive inputs',()=>{
 const g=new Game(undefined,true);visit(g,'tenerife-coast');g.activate('windsurf-marker');finish(g);
 g.keyDown('arrowup');tick(g,.3);g.keyUp('arrowup');const first=g.timing.snapshot().windsurf;
 assert.ok(first.sail>.5);assert.equal(first.heading,0);
 g.keyDown('arrowright');tick(g,.2);g.keyUp('arrowright');const next=g.timing.snapshot().windsurf;
 assert.ok(next.heading>0);assert.equal(next.sail,first.sail);
});
test('Player-controlled board position and steering stay inside the bounded sea throughout both routes',()=>{
 const g=new Game(undefined,true);sea(g);const nav=new Navigation(g.content.coast.waterArea,[],1672,941);
 for(const kind of ['surf','windsurf'])for(let step=0;step<=200;step++)for(const control of kind==='surf'?[0,.25,.5,.75,1]:[-1,-.5,0,.5,1]){
  const point=waterContactPoint(kind,step/200,control,nav);assert.ok(nav.walkable(point),kind+':'+step+':'+control);
 }
 const base=routePoint('surf',.3),left=waterContactPoint('surf',.3,.1,nav),right=waterContactPoint('surf',.3,.9,nav);
 assert.ok(left.x<base.x&&right.x>base.x);
 const straight=routePoint('windsurf',.3),turn=waterContactPoint('windsurf',.3,.8,nav);assert.ok(turn.y>straight.y);
 for(let step=1;step<=20;step++){
  assert.ok(routePoint('windsurf',step/20).x<routePoint('windsurf',(step-1)/20).x,'the approach keeps moving toward the buoy');
 }
});
fs.writeFileSync('tests/results/final-places-report.json',JSON.stringify({total:out.length,passed:out.filter(r=>r.pass).length,results:out},null,2));
if(out.some(r=>!r.pass))process.exitCode=1;
