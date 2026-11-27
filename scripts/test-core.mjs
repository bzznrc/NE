import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {bundle} from './build-portable.mjs';
import {finishSection as finish} from './test-story-helpers.mjs';
const {Game}=vm.runInNewContext(bundle('src/core/Game.ts'));
const {Navigation}=vm.runInNewContext(bundle('src/systems/Navigation.ts'));
const {spriteFrame,face,CHARACTER_ART,perspective,actorScale,createActor,followPath}=vm.runInNewContext(bundle('src/actors/Actor.ts'));
const {modena,assets}=vm.runInNewContext(bundle('src/content/worlds/italian-roots/modena.ts'));
const {sceneList,scenes}=vm.runInNewContext(bundle('src/content/scenes.ts'));
const {SaveStore}=vm.runInNewContext(bundle('src/systems/SaveStore.ts'));
const results=[];
function test(name,fn){try{fn();results.push({name,pass:true});console.log('PASS',name);}catch(error){results.push({name,pass:false,error:String(error)});console.error('FAIL',name,error);}}
function tick(g,seconds){for(let i=0;i<Math.ceil(seconds*50);i++)g.tick(20);}
function completeTable(g){g.activate('enrico');finish(g);assert.ok(g.memoryUnlocked);if(g.state.mode!=='journey')g.openJourney(true);}
const mem=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};
test('Starts in an explorable world as Nur, not a screenshot dialogue',()=>{const g=new Game();assert.equal(g.state.mode,'world');assert.equal(g.state.player.id,'nur');assert.equal(g.state.stage,'arrive');assert.equal(g.memoryUnlocked,false);});
test('Walking changes world-space feet and the distance gait',()=>{const g=new Game();g.keyDown('d');tick(g,.3);assert.ok(g.state.player.x>modena.spawn.x);assert.ok(g.state.player.walkDistance>0);assert.ok(spriteFrame(g.state.player).col>0);assert.equal(g.state.player.direction,'right');assert.equal(g.state.player.pose,'walk');});

test('Diagonal speed is normalised',()=>{const a=new Game(),b=new Game();a.keyDown('d');b.keyDown('d');b.keyDown('w');tick(a,.1);tick(b,.1);const da=Math.hypot(a.state.player.x-modena.spawn.x,a.state.player.y-modena.spawn.y),db=Math.hypot(b.state.player.x-modena.spawn.x,b.state.player.y-modena.spawn.y);assert.ok(Math.abs(da-db)<.5);});
test('Feet remain inside the walkable area on a sustained boundary push',()=>{const g=new Game();g.keyDown('a');tick(g,20);assert.ok(g.nav.walkable(g.state.player));assert.ok(g.state.player.x>140);});
test('Independent table collision blocks the feet',()=>{const g=new Game();Object.assign(g.state.player,{x:980,y:800});g.keyDown('w');tick(g,5);assert.ok(g.state.player.y>=762);assert.ok(g.nav.walkable(g.state.player));});
test('Point paths route around the table, every segment walkable',()=>{const n=new Navigation(modena.walkArea,modena.obstacles,1672,941);let a={x:850,y:790};const route=n.path(a,{x:1200,y:805});assert.ok(route.length>0);for(const b of route){assert.ok(n.line(a,b));a=b;}});
test('Click-to-walk reaches Enrico and opens greeting',()=>{const g=new Game();g.navigate(g.state.companion,'enrico');tick(g,8);assert.equal(g.state.sequence,'greet');assert.equal(g.state.mode,'dialogue');});
test('Dialogue locks player movement',()=>{const g=new Game();g.activate('enrico');const x=g.state.player.x;g.keyDown('d');tick(g,2);assert.equal(g.state.player.x,x);});
test('First dialogue advance reveals; the next advances the line',()=>{const g=new Game();g.activate('enrico');g.advance();assert.equal(g.state.lineIndex,0);assert.ok(g.state.revealed>0);g.advance();assert.equal(g.state.lineIndex,1);});
test('Greeting rewards its memory only after the source seating direction finishes',()=>{
 const g=new Game();g.activate('enrico');
 for(let advance=0;g.state.stage!=='seating'&&advance<20;advance++){
  assert.equal(g.memoryUnlocked,false);g.advance();
 }
 assert.equal(g.state.stage,'seating');assert.equal(g.memoryUnlocked,false);
 finish(g);assert.equal(g.memoryUnlocked,true);
 assert.ok(g.progress.scenes['modena-2019'].scriptSections.includes('greet'));
 assert.ok(!g.progress.scenes['modena-2019'].scriptSections.includes('depart'));
});
test('The source seating direction moves actors continuously into registered seated poses',()=>{
 const g=new Game();g.activate('enrico');
 for(let advance=0;g.state.stage!=='seating'&&advance<20;advance++)g.advance();
 assert.equal(g.state.stage,'seating');
 const x=g.state.player.x;tick(g,.2);assert.notEqual(g.state.player.x,x);
 assert.equal(g.state.stage,'seating');finish(g);
 assert.equal(g.state.mode,'world');assert.equal(g.state.player.pose,'sit');assert.equal(g.state.companion.pose,'sit');
 assert.equal(g.state.player.x,modena.seats.nur.x);assert.equal(g.state.player.y,modena.seats.nur.y);
 assert.equal(g.state.companion.x,modena.seats.enrico.x);assert.equal(g.state.companion.y,modena.seats.enrico.y);
});
test('Main dialogue opens its complete memory inside Journey',()=>{const g=new Game();completeTable(g);assert.equal(g.state.mode,'journey');assert.equal(g.journey.selectedSceneId,'modena-2019');assert.equal(g.memoryUnlocked,true);});
test('Closing Journey preserves seating; a movement request stands both actors safely',()=>{
 const g=new Game();completeTable(g);g.closeJourney();tick(g,.5);
 assert.equal(g.state.stage,'together');assert.equal(g.state.player.pose,'sit');assert.equal(g.state.companion.pose,'sit');
 g.keyDown('d');assert.equal(g.state.stage,'leaving');g.keyUp('d');tick(g,5);
 assert.equal(g.state.stage,'together');assert.equal(g.state.player.pose,'idle');assert.equal(g.state.companion.pose,'idle');
 assert.ok(g.nav.walkable(g.state.player));assert.ok(g.nav.walkable(g.state.companion));
});
test('Companion follows a real walk after standing instead of remaining in a chair',()=>{
 const g=new Game();completeTable(g);g.closeJourney();g.navigate({x:400,y:850});
 assert.equal(g.state.stage,'leaving');
 for(let frame=0;g.state.stage==='leaving'&&frame<600;frame++)g.tick(20);
 assert.equal(g.state.stage,'together');assert.ok(g.state.player.path.length>0);
 const x=g.state.companion.x;tick(g,3);
 assert.ok(g.state.companion.x<x-60,'the follower travels towards the walking protagonist');
 assert.notEqual(g.state.companion.pose,'sit');
 assert.ok(g.nav.walkable(g.state.player));assert.ok(g.nav.walkable(g.state.companion));
});
test('Navigation endpoints contain coordinates, never the target actor identity',()=>{
 const g=new Game(undefined,true);g.travel('amsterdam-apartment');tick(g,1);
 const path=g.nav.path(g.state.companion,g.state.player);
 assert.ok(path.length>0);
 for(const point of path)assert.equal(Object.keys(point).sort().join(','),'x,y');
});
test('Following a rich point cannot copy identity, speed or the target path',()=>{
 const target=createActor('nur',{x:10,y:10}),follower=createActor('enrico',{x:11,y:10});
 const path=[target];follower.path=path;follower.speed=123;
 followPath(follower,.02);
 assert.equal(follower.id,'enrico');assert.equal(follower.speed,123);
 assert.equal(follower.path,path);assert.notEqual(follower.path,target.path);
 assert.equal(follower.x,10);assert.equal(follower.y,10);
});
test('Amsterdam blank-floor clicks preserve Nur and Enrico through follower turns',()=>{
 const g=new Game(undefined,true);g.travel('amsterdam-apartment');tick(g,1);
 // Four ordinary click destinations reproduce the old stale-path identity bug.
 for(const [x,y,steps]of [[704,682,54],[990,638,69],[1210,880,54],[1342,858,49]]){
  g.navigate({x,y});
  for(let frame=0;frame<steps;frame++){
   g.tick(20);assert.equal(g.state.player.id,'nur');assert.equal(g.state.companion.id,'enrico');
  }
 }
});
test('A companion steps aside continuously when approached at an interaction',()=>{
 const g=new Game(undefined,true);g.travel('amsterdam-apartment');tick(g,1);
 g.navigate({x:1270,y:717},'kitchen');
 for(let frame=0;frame<200;frame++){
  const before={x:g.state.companion.x,y:g.state.companion.y};g.tick(20);
  assert.ok(Math.hypot(g.state.companion.x-before.x,g.state.companion.y-before.y)<8,'no repositioning jump');
 }
 assert.equal(g.state.sequence,'unpack');assert.equal(g.state.mode,'dialogue');
 const gap=Math.hypot(g.state.player.x-g.state.companion.x,g.state.player.y-g.state.companion.y);
 assert.ok(gap>80*actorScale(g.state.player),'both silhouettes need their own standing space');
 assert.ok(g.nav.walkable(g.state.companion));
});
test('A companion at the canal boundary yields continuously back into the open promenade',()=>{
 const g=new Game(undefined,true);g.travel('amsterdam-canal');tick(g,1);
 for(const point of [{x:500,y:910},{x:744,y:916},{x:530,y:810},{x:535,y:900}]){
  g.navigate(point);
  for(let frame=0;frame<300;frame++){
   const before={x:g.state.companion.x,y:g.state.companion.y};g.tick(20);
   assert.ok(Math.hypot(g.state.companion.x-before.x,g.state.companion.y-before.y)<8,'the companion walks without repositioning jumps');
   assert.ok(g.nav.walkable(g.state.player)&&g.nav.walkable(g.state.companion));
   assert.equal(g.state.player.id,'nur');assert.equal(g.state.companion.id,'enrico');
  }
  assert.ok(Math.hypot(g.state.player.x-point.x,g.state.player.y-point.y)<1,'the entire promenade remains reachable');
  assert.ok(Math.hypot(g.state.player.x-g.state.companion.x,g.state.player.y-g.state.companion.y)>80*actorScale(g.state.player),'both silhouettes have settled standing room');
 }
});
test('Restoring a saved player near the companion establishes free space before rendering',()=>{
 const store=mem(),g=new Game(store,true);g.travel('amsterdam-apartment');tick(g,1);
 g.navigate({x:1270,y:717},'kitchen');tick(g,3);finish(g);g.persist();
 const saved={x:g.state.player.x,y:g.state.player.y};
 const checkSpace=game=>{
  assert.equal(game.state.player.x,saved.x);assert.equal(game.state.player.y,saved.y);
  assert.equal(game.state.player.id,'nur');assert.equal(game.state.companion.id,'enrico');
  assert.ok(Math.hypot(game.state.player.x-game.state.companion.x,game.state.player.y-game.state.companion.y)>80*actorScale(game.state.player));
  assert.ok(game.nav.walkable(game.state.companion));
 };
 checkSpace(new Game(store,true));
 g.travel('tenerife-coast');tick(g,1);g.travel('amsterdam-apartment');tick(g,1);checkSpace(g);
});
test('Only required source sections are needed for the ending',()=>{
 const g=new Game();completeTable(g);g.closeJourney();g.activate('exit');finish(g);
 assert.equal(g.state.mode,'ending');assert.equal(g.state.stage,'complete');
 const completed=g.progress.scenes['modena-2019'].scriptSections;
 assert.equal([...completed].sort().join(','),'depart,greet');
 for(const id of ['weekend','board','piazza'])assert.equal(g.state.observations.has(id),false);
 for(const id of ['enrico','table','exit'])assert.equal(g.state.observations.has(id),true);
});
test('Leaving before meeting does not falsely complete the story',()=>{const g=new Game();g.activate('exit');finish(g);assert.equal(g.state.stage,'arrive');assert.equal(g.memoryUnlocked,false);});
test('Album and menu pause world simulation',()=>{const g=new Game();g.navigate({x:700,y:820});g.openJourney(true);const x=g.state.player.x;tick(g,4);assert.equal(g.state.player.x,x);g.closeJourney();g.openJourney();tick(g,4);assert.equal(g.state.player.x,x);g.openJourney();tick(g,.5);assert.ok(g.state.player.x>x);});
test('A completed memory and pending departure survive a new runtime',()=>{
 const store=mem(),g=new Game(store);completeTable(g);const b=new Game(store);
 assert.equal(b.memoryUnlocked,true);assert.equal(b.state.stage,'together');assert.ok(b.nav.walkable(b.state.player));
 assert.ok(b.progress.scenes['modena-2019'].scriptSections.includes('greet'));
 assert.ok(!b.progress.scenes['modena-2019'].scriptSections.includes('depart'));
 assert.ok(b.activeInteractions.some(interaction=>interaction.id==='exit'));
});
test('Corrupt storage fails safely',()=>{const store=mem();store.setItem('no-expiration-date.v04','{broken');assert.equal(new SaveStore(store).load(),null);const g=new Game(store);assert.equal(g.state.stage,'arrive');});
test('Storage denied does not break gameplay',()=>{const store={getItem:()=>{throw Error('denied');},setItem:()=>{throw Error('quota');},removeItem:()=>{throw Error('denied');}};const g=new Game(store);completeTable(g);assert.equal(g.memoryUnlocked,true);});
test('Removed menu settings and old number shortcuts do not alter progress',()=>{
 const g=new Game();completeTable(g);const before=JSON.stringify(g.progress);
 for(const key of ['v','o','delete','0','5'])g.keyDown(key);
 assert.equal(g.state.mode,'journey');assert.equal(JSON.stringify(g.progress),before);
 for(const field of ['reducedMotion','muted','confirmingReset','journalPage','journeyPage','dialogueReturn'])assert.equal(field in g.state,false);
});

test('Focus loss releases held movement keys',()=>{const g=new Game();g.keyDown('d');g.focusLost();const x=g.state.player.x;tick(g,1);assert.equal(g.state.player.x,x);});
test('Left and right use precisely the same authored frame',()=>{const a=new Game().state.player;a.moving=true;a.pose='walk';a.walkDistance=22;a.direction='left';const left=spriteFrame(a);a.direction='right';const right=spriteFrame(a);assert.equal(left.col,right.col);assert.equal(left.row,0);assert.equal(right.row,0);});
test('Vertical travel retains the last side-facing design',()=>{const g=new Game();g.state.player.direction='left';g.keyDown('w');tick(g,.2);assert.equal(g.state.player.direction,'left');g.keyUp('w');g.keyDown('s');tick(g,.2);assert.equal(g.state.player.direction,'left');});
test('Nearly vertical path segments cannot make the face twitch',()=>{const a=new Game().state.player;a.direction='right';face(a,{x:a.x-.1,y:a.y-90});assert.equal(a.direction,'right');face(a,{x:a.x-30,y:a.y});assert.equal(a.direction,'left');});
test('Idle and seated poses use registered static frames',()=>{const a=new Game().state.player;assert.equal(spriteFrame(a).col,0);a.walkDistance=999;assert.equal(spriteFrame(a).col,0);a.pose='sit';assert.equal(spriteFrame(a).col,9);a.walkDistance+=100;assert.equal(spriteFrame(a).col,9);});

test('Gait measures distance actually travelled',()=>{const g=new Game();const a=g.state.player;g.keyDown('d');tick(g,.2);assert.ok(a.walkDistance>0);g.keyUp('d');tick(g,.1);const d=a.walkDistance;tick(g,1);assert.equal(a.walkDistance,d);assert.equal(spriteFrame(a).col,0);});
test('Animation frame indices stay within one ten-cell row',()=>{const a=new Game().state.player;a.moving=true;a.pose='walk';for(let d=0;d<1000;d+=3.2){a.walkDistance=d;const f=spriteFrame(a);assert.ok(f.col>=1&&f.col<=8);assert.equal(f.row,0);}assert.equal(CHARACTER_ART.width,176);assert.equal(CHARACTER_ART.height,256);});
test('Only two protagonists exist; no mismatched ambient walkers',()=>{const g=new Game();assert.equal(g.snapshot().actorCount,2);assert.equal(g.state.citizens,undefined);assert.ok(!Object.keys(assets).some(x=>x.startsWith('citizen')));});
test('Animation uses one distance clock with readable held steps',()=>{const actor=new Game().state.player;for(const key of ['atlas','frameTime','heightScale','seatScale','depth'])assert.equal(key in actor,false);actor.pose='walk';actor.moving=true;actor.walkDistance=3;assert.equal(spriteFrame(actor).col,1);actor.walkDistance=7;assert.equal(spriteFrame(actor).col,2);actor.walkDistance=56;assert.equal(spriteFrame(actor).col,1);});

test('No approved screenshot or old cutout is a runtime asset',()=>{for(const path of Object.values(assets))assert.ok(!/approved|cutout|explore\.png/.test(path));});

test('All scenes use calibrated perspective instead of the old arbitrary curve',()=>{for(const c of sceneList){assert.ok(c.location.calibration);const k=c.location.calibration;assert.ok(Math.abs(perspective(k.near.feetY,k)*208-k.near.adultHeight)<.0001);assert.ok(Math.abs(perspective(k.far.feetY,k)*208-k.far.adultHeight)<.0001);}});
test('Seated scale comes from the same explicit chair calibration',()=>{const g=new Game();g.state.player.y=729;g.state.player.pose='sit';assert.ok(Math.abs(actorScale(g.state.player)-.988)<.0001);});

test('Crowd regions and deep piazza are not walkable',()=>{
 const g=new Game();for(const p of [{x:550,y:630},{x:700,y:540},{x:300,y:570},{x:1000,y:590}])assert.equal(g.nav.walkable(p),false);
 assert.equal(g.nav.walkable({x:707,y:685}),true);
});
for(const c of sceneList){
 test(`${c.location.id}: spawn and every interaction are reachable`,()=>{
  const l=c.location,n=new Navigation(l.walkArea,l.obstacles,l.width,l.height);assert.ok(n.walkable(l.spawn));
  for(const h of l.interactions){let start=l.spawn;const route=n.path(start,h.position);assert.ok(route.length>0,h.id);
   for(const q of route){assert.ok(n.line(start,q),h.id);start=q;}assert.ok(Math.hypot(start.x-h.position.x,start.y-h.position.y)<h.radius,h.id);
  }
 });
}
test('Windsor uses Enrico alone; Turin switches to Nur alone',()=>{
 const g=new Game(undefined,true);g.travel('windsor-town');tick(g,1);assert.equal(g.state.player.id,'enrico');assert.equal(g.actors.length,1);
 g.travel('turin-square');tick(g,1);assert.equal(g.state.player.id,'nur');assert.equal(g.actors.length,1);
});
test('Travel fades and clears held keys rather than moving on arrival',()=>{
 const g=new Game(undefined,true);g.keyDown('d');g.travel('windsor-town');assert.equal(g.isTransitioning,true);tick(g,.2);assert.ok(g.fade>0);tick(g,1);
 assert.equal(g.location.id,'windsor-town');const x=g.state.player.x;tick(g,1);assert.equal(g.state.player.x,x);
});
test('Finishing Modena continues to a playable Windsor scene',()=>{
 const g=new Game();completeTable(g);g.closeJourney();tick(g,5);g.activate('exit');finish(g);assert.equal(g.state.mode,'ending');g.action();tick(g,1);assert.equal(g.location.id,'windsor-town');assert.equal(g.state.mode,'world');
});
test('Review visits do not invent collected memories',()=>{const g=new Game(undefined,true);g.openJourney();g.selectJourneyScene('turin-apartment');g.visitJourneyScene();tick(g,1);assert.equal(g.location.id,'turin-apartment');assert.equal(g.collectedMemories.length,0);});

test('All 18 memories unlock once through ordered source sections and survive save/replay',()=>{
 const store=mem();let g=new Game(store,true);const earned=new Set();
 const catalog=sceneList.flatMap(scene=>scene.memories.map(memory=>memory.id));
 assert.equal(catalog.length,18);assert.equal(new Set(catalog).size,18);
 for(let pass=0;pass<2;pass++){
  for(const scene of sceneList){
   if(g.location.id!==scene.location.id){g.travel(scene.location.id);tick(g,1);}
   assert.equal(g.location.id,scene.location.id);
   for(const section of scene.script.sections.filter(section=>!section.optional)){
    const previousCount=g.collectedMemories.length;
    assert.ok(section.interactions.length,section.id);
    assert.ok(g.activeInteractions.some(interaction=>interaction.id===section.interactions[0]),`${scene.location.id}/${section.id} is available in source order (pass ${pass+1}, mode ${g.state.mode})`);
    g.activate(section.interactions[0]);finish(g);
    assert.ok(g.progress.scenes[scene.location.id].scriptSections.includes(section.id));
    assert.notEqual(g.state.mode,'journey','a source reward leaves the player in the scene');
    for(const id of section.memory_ids)earned.add(id);
    assert.equal(g.collectedMemories.map(memory=>memory.id).sort().join(','),[...earned].sort().join(','));
    assert.equal(g.progress.memories.length,new Set(g.progress.memories).size);
    if(pass===1)assert.equal(g.collectedMemories.length,previousCount,'replaying a source section cannot duplicate rewards');
   }
  }
  assert.equal(g.collectedMemories.map(memory=>memory.id).sort().join(','),[...catalog].sort().join(','));
  g=new Game(store,true);
  assert.equal(g.collectedMemories.length,18);
 }
});
test('Journey memories belong to the selected scene without changing the active location',()=>{
 const g=new Game();g.unlockMemory('modena-evenings');g.unlockMemory('windsor-independence');g.openJourney(true);assert.equal(g.journey.selectedSceneId,'modena-2019');g.selectJourneyScene('tenerife-coast');g.memoryPage(1);assert.equal(g.journey.memoryIndex,1);g.memoryPage(1);assert.equal(g.journey.memoryIndex,0);assert.equal(g.location.id,'modena-2019');assert.equal(g.collectedMemories.length,2);
});
test('Escape and J share Journey and restore a paused dialogue',()=>{
 const g=new Game();g.activate('enrico');const sequence=g.state.sequence,line=g.state.lineIndex;
 g.keyDown('escape');assert.equal(g.state.mode,'journey');tick(g,2);assert.equal(g.state.lineIndex,line);
 g.keyDown('j');assert.equal(g.state.mode,'dialogue');assert.equal(g.state.sequence,sequence);
 g.keyDown('m');assert.equal(g.state.mode,'journey');g.keyDown('escape');assert.equal(g.state.mode,'dialogue');
});
test('Ordinary play honors progression and review access is explicit at construction',()=>{
 const g=new Game();assert.equal(g.reviewMode,false);g.openJourney();g.selectJourneyScene('tokyo-night');g.visitJourneyScene();tick(g,1);assert.equal(g.location.id,'modena-2019');assert.equal(g.progress.visited.length,1);
 const review=new Game(undefined,true);review.travel('tokyo-night');tick(review,1);assert.equal(review.location.id,'tokyo-night');assert.equal(review.collectedMemories.length,0);
});

test('Review history never unlocks Story access, while earned memories permit revisits',()=>{
 const store=mem(),review=new Game(store,true);review.travel('tokyo-night');tick(review,1);review.travel('modena-2019');tick(review,1);
 const ordinary=new Game(store);ordinary.openJourney();ordinary.selectJourneyScene('tokyo-night');ordinary.visitJourneyScene();tick(ordinary,1);
 assert.equal(ordinary.location.id,'modena-2019');assert.ok(ordinary.progress.visited.includes('tokyo-night'));assert.equal(ordinary.collectedMemories.length,0);
 review.travel('tokyo-night');tick(review,1);const memory=review.content.memories[0];const interaction=review.location.interactions.find(h=>h.memoryId===memory.id);
 review.activate(interaction.id);finish(review);assert.ok(review.progress.memories.includes(memory.id));review.closeJourney();review.travel('modena-2019');tick(review,1);
 const replay=new Game(store);replay.travel('tokyo-night');tick(replay,1);assert.equal(replay.location.id,'tokyo-night');assert.equal(replay.progress.scenes['castle-top-rope'],undefined);assert.equal(replay.collectedMemories.length,1);
});

test('Multi-location save restores actor, memories and observations',()=>{
 const store=mem(),g=new Game(store,true);g.travel('windsor-town');tick(g,1);g.activate('my-door');finish(g);g.closeJourney();
 g.travel('turin-apartment');tick(g,1);g.activate('kitchen');finish(g);g.persist();const b=new Game(store);
 assert.equal(b.location.id,'turin-apartment');assert.equal(b.state.player.id,'nur');assert.ok(b.state.observations.has('kitchen'));assert.ok(b.progress.memories.includes('windsor-independence'));
});
test('Legacy v0.4/v0.5 progress migrates without losing the Modena memory',()=>{
 const store=mem();store.setItem('no-expiration-date.v04',JSON.stringify({version:4,sceneId:'modena-2019',completedConversation:true,memories:['modena-evenings'],observations:['board']}));
 const g=new Game(store);assert.equal(g.progress.version,6);assert.equal(g.state.stage,'together');assert.equal(g.collectedMemories.length,1);assert.ok(g.state.observations.has('board'));
});
test('Unknown travel target has no effect',()=>{const g=new Game();g.travel('unknown');assert.equal(g.location.id,'modena-2019');assert.equal(g.isTransitioning,false);});
test('Turin fountains and apartment furniture are out of bounds',()=>{
 const g=new Game(undefined,true);g.travel('turin-square');tick(g,1);assert.equal(g.nav.walkable({x:380,y:770}),false);
 g.travel('turin-apartment');tick(g,1);assert.equal(g.nav.walkable({x:1260,y:560}),false);
});

test('Focus loss pauses click paths and the scene clock until focus returns',()=>{
 const g=new Game();g.navigate({x:700,y:820});tick(g,.2);g.focusLost();const x=g.state.player.x,elapsed=g.state.elapsed;
 tick(g,4);assert.equal(g.state.player.x,x);assert.equal(g.state.elapsed,elapsed);
 g.focusGained();tick(g,.2);assert.ok(g.state.player.x>x);
});
test('Nearest interaction uses the closest enabled point without reordering content',()=>{
 const g=new Game();const original=g.location.interactions.map(x=>x.id).join(',');
 Object.assign(g.state.player,{x:945,y:789});g.refreshNearest();assert.equal(g.state.nearest.id,'enrico');
 assert.equal(g.location.interactions.map(x=>x.id).join(','),original);
});

fs.mkdirSync('tests/results',{recursive:true});fs.writeFileSync('tests/results/core-report.json',JSON.stringify({total:results.length,passed:results.filter(x=>x.pass).length,results},null,2));
if(results.some(x=>!x.pass))process.exitCode=1;
