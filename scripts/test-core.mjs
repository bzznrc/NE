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
const {journeyStops}=vm.runInNewContext(bundle('src/content/journey.ts'));
const {SaveStore}=vm.runInNewContext(bundle('src/systems/SaveStore.ts'));
const results=[];
function test(name,fn){try{fn();results.push({name,pass:true});console.log('PASS',name);}catch(error){results.push({name,pass:false,error:String(error)});console.error('FAIL',name,error);}}
function tick(g,seconds){for(let i=0;i<Math.ceil(seconds*50);i++)g.tick(20);}
function entry(g,sectionId){const section=sectionId?g.content.script.sections.find(section=>section.id===sectionId):g.content.script.sections.find(section=>!section.optional);assert.ok(section,'source section exists');const action=g.activeInteractions.find(action=>section.interactions.includes(action.id));assert.ok(action,'source section has an enabled point: '+section.id);return action;}
function play(g,sectionId){
 const section=sectionId?g.content.script.sections.find(section=>section.id===sectionId):g.content.script.sections.find(section=>!section.optional);
 assert.ok(section,'source section exists');
 if(section.trigger==='entry'){
  if(!g.scriptSectionCompleted(section.id)){
   assert.ok(g.snapshot().script.currentSectionId,'an incomplete entry starts automatically');finish(g);
  }
  assert.ok(g.scriptSectionCompleted(section.id));return;
 }
 if(section.onward){g.activate('@next');finish(g);return;}
 const action=entry(g,section.id);g.activate(action.id);finish(g);return action;
}
function completeTable(g){play(g,'greet');assert.ok(g.progress.scenes['modena-2019'].scriptSections.includes('greet'));if(g.state.mode!=='journey')g.openJourney();}
const mem=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};
function firstLine(g) {
 for(let n=0;n<400&&!g.line;n++)g.tick(20);
 assert.ok(g.line);
}
function explore(g=new Game()){
 finish(g);g.standUp();tick(g,4);
 g.navigate(modena.spawn);tick(g,7);
 return g;
}
test('Nur approaches Enrico on the playable Modena arrival',()=>{
 const g=new Game();assert.equal(g.state.mode,'dialogue');assert.equal(g.state.sequence,'greet');
 assert.equal(g.state.player.id,'nur');assert.equal(g.state.stage,'arrive');assert.equal(g.progress.memories.length,0);
});
test('Walking changes world-space feet and the distance gait',()=>{const g=explore();g.keyDown('d');tick(g,.3);assert.ok(g.state.player.x>modena.spawn.x);assert.ok(g.state.player.walkDistance>0);assert.ok(spriteFrame(g.state.player).col>0);assert.equal(g.state.player.direction,'right');assert.equal(g.state.player.pose,'walk');});

test('A walk pushes off, stops on key release and checkpoints the planted foot',()=>{
 const store=mem(),game=explore(new Game(store)),player=game.state.player;
 const x=player.x;game.keyDown('d');game.tick(20);const first=player.x-x;
 tick(game,.2);const cruising=player.x;game.tick(20);
 assert.ok(first>0&&first<(player.x-cruising)*.4);
 const stop=player.x;game.keyUp('d');tick(game,.2);
 assert.equal(player.x,stop);assert.equal(spriteFrame(player).col,CHARACTER_ART.idle);
 assert.equal(new SaveStore(store).load().scenes['modena-2019'].player.x,stop);
});
test('A path carries a stride through a corner and brakes onto its exact endpoint',()=>{
 const actor=createActor('nur',{x:0,y:0});actor.path=[{x:24,y:0},{x:24,y:38}];
 const steps=[];let passedCorner=false;
 for(let i=0;i<100&&actor.path.length;i++){
  const {x,y}=actor,hadCorner=actor.path.length===2;
  followPath(actor,.02);
  if(hadCorner&&actor.path.length===1){assert.ok(actor.y>0&&actor.moving);passedCorner=true;}
  steps.push(Math.hypot(actor.x-x,actor.y-y));
 }
 assert.ok(passedCorner);assert.equal(actor.x,24);assert.equal(actor.y,38);
 assert.ok(steps.at(-2)<Math.max(...steps)*.75);assert.equal(actor.path.length,0);
});
test('Diagonal speed is normalised',()=>{const a=explore(),b=explore();a.keyDown('d');b.keyDown('d');b.keyDown('w');tick(a,.1);tick(b,.1);const da=Math.hypot(a.state.player.x-modena.spawn.x,a.state.player.y-modena.spawn.y),db=Math.hypot(b.state.player.x-modena.spawn.x,b.state.player.y-modena.spawn.y);assert.ok(Math.abs(da-db)<.5);});
test('Feet remain inside the walkable area on a sustained boundary push',()=>{const g=explore();g.keyDown('a');tick(g,20);assert.ok(g.nav.walkable(g.state.player));assert.ok(g.state.player.x>140);});
test('Independent table collision blocks the feet',()=>{const g=explore();Object.assign(g.state.player,{x:980,y:800});g.keyDown('w');tick(g,5);assert.ok(g.state.player.y>=762);assert.ok(g.nav.walkable(g.state.player));});
test('Point paths route around the table, every segment walkable',()=>{const n=new Navigation(modena.walkArea,modena.obstacles,1672,941);let a={x:850,y:790};const route=n.path(a,{x:1200,y:805});assert.ok(route.length>0);for(const b of route){assert.ok(n.line(a,b));a=b;}});
test('Automatic approach reaches Enrico and opens greeting',()=>{const g=new Game();tick(g,8);assert.equal(g.state.sequence,'greet');assert.equal(g.state.mode,'dialogue');});
test('Dialogue locks player movement',()=>{const g=new Game();firstLine(g);const x=g.state.player.x;g.keyDown('d');tick(g,2);assert.equal(g.state.player.x,x);});
test('First dialogue advance reveals; the next advances the line',()=>{const g=new Game();firstLine(g);g.advance();assert.equal(g.state.lineIndex,0);assert.ok(g.state.revealed>0);g.advance();assert.equal(g.state.lineIndex,1);});
test('Greeting completion waits for source seating and grants no new picture reward',()=>{
 const g=new Game();g.progress.memories=['modena-evenings','legacy-stable-picture'];const legacy=JSON.stringify(g.progress.memories);firstLine(g);
 for(let advance=0;g.state.stage!=='seating'&&advance<20;advance++){
  assert.ok(!g.progress.scenes['modena-2019']?.scriptSections?.includes('greet'));g.advance();
 }
 assert.equal(g.state.stage,'seating');assert.ok(!g.progress.scenes['modena-2019']?.scriptSections?.includes('greet'));
 finish(g);assert.equal(JSON.stringify(g.progress.memories),legacy);
 assert.ok(g.progress.scenes['modena-2019'].scriptSections.includes('greet'));
 assert.ok(!g.progress.scenes['modena-2019'].scriptSections.includes('depart'));
});

test('The source seating direction moves actors continuously into registered seated poses',()=>{
 const g=new Game();firstLine(g);
 for(let advance=0;g.state.stage!=='seating'&&advance<20;advance++)g.advance();
 assert.equal(g.state.stage,'seating');
 const x=g.state.player.x;tick(g,.2);assert.notEqual(g.state.player.x,x);
 assert.equal(g.state.stage,'seating');finish(g);
 assert.equal(g.state.mode,'world');assert.equal(g.state.player.pose,'sit');assert.equal(g.state.companion.pose,'sit');
 assert.equal(g.state.player.x,modena.seats.nur.x);assert.equal(g.state.player.y,modena.seats.nur.y);
 assert.equal(g.state.companion.x,modena.seats.enrico.x);assert.equal(g.state.companion.y,modena.seats.enrico.y);
});
test('Completed greeting opens the ordinary places Journey without a collection view',()=>{const g=new Game();completeTable(g);assert.equal(g.state.mode,'journey');assert.equal(g.journey.selectedSceneId,'modena-2019');assert.ok(g.progress.scenes['modena-2019'].scriptSections.includes('greet'));assert.equal(g.journey.memoryIndex,undefined);assert.deepEqual([...g.progress.memories],[]);});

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
 for(let frame=0;follower.path.length&&frame<20;frame++)followPath(follower,.02);
 assert.equal(follower.id,'enrico');assert.equal(follower.speed,123);
 assert.equal(follower.path,path);assert.notEqual(follower.path,target.path);
 assert.equal(follower.x,10);assert.equal(follower.y,10);
});
test('A follower settles beside a stopped player in Turin, including the edge of the floor',()=>{
 const g=new Game(undefined,true);g.travel('turin-apartment');tick(g,1);finish(g);
 for(const target of [{x:730,y:650},{x:720,y:900},{x:220,y:895}]) {
  g.navigate(target);tick(g,8);
  const c=g.state.companion;
  const settled={x:c.x,y:c.y,direction:c.direction,walkDistance:c.walkDistance};
  tick(g,3);
  assert.deepEqual({x:c.x,y:c.y,direction:c.direction,walkDistance:c.walkDistance},settled);
  assert.equal(c.pose,'idle');assert.equal(c.path.length,0);
  assert.ok(g.nav.walkable(c));
 }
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
 const g=new Game(undefined,true);g.travel('turin-apartment');tick(g,1);finish(g);
 const point=entry(g,'dinner');g.navigate(point.position,point.id);
 for(let frame=0;frame<200;frame++){
  const before={x:g.state.companion.x,y:g.state.companion.y};g.tick(20);
  assert.ok(Math.hypot(g.state.companion.x-before.x,g.state.companion.y-before.y)<8,'no repositioning jump');
 }
 assert.equal(g.state.sequence,point.sequence);assert.equal(g.state.mode,'dialogue');
 const gap=Math.hypot(g.state.player.x-g.state.companion.x,g.state.player.y-g.state.companion.y);
 assert.ok(gap>80*actorScale(g.state.player),'both silhouettes need their own standing space');
 assert.ok(g.nav.walkable(g.state.companion));
});
test('A companion at the canal boundary yields continuously back into the open promenade',()=>{
 const g=new Game(undefined,true);g.travel('amsterdam-canal');tick(g,1);finish(g);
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
test('A foreground companion leaves the smaller walker visible on Olympic Way',()=>{
 const game=new Game();game.travel('wembley-olympic-way');tick(game,1);finish(game);
 game.navigate({x:840,y:740});tick(game,8);
 const {player,companion}=game.state;
 assert.equal(player.x,840);assert.equal(player.y,740);
 assert.ok(Math.abs(companion.x-player.x)>=51*(actorScale(player)+actorScale(companion)));
 assert.ok(game.nav.walkable(companion));assert.equal(companion.pose,'idle');
 const settled={x:companion.x,y:companion.y};tick(game,2);
 assert.equal(companion.x,settled.x);assert.equal(companion.y,settled.y);
});
test('Restoring a saved player near the companion establishes free space before rendering',()=>{
 const store=mem(),g=new Game(store,true);g.travel('amsterdam-apartment');tick(g,1);finish(g);
 g.navigate({x:1270,y:717});tick(g,4);g.persist();
 const saved={x:g.state.player.x,y:g.state.player.y};
 const checkSpace=game=>{
  assert.equal(game.state.player.x,saved.x);assert.equal(game.state.player.y,saved.y);
  assert.equal(game.state.player.id,'nur');assert.equal(game.state.companion.id,'enrico');
  assert.ok(Math.hypot(game.state.player.x-game.state.companion.x,game.state.player.y-game.state.companion.y)>80*actorScale(game.state.player));
  assert.ok(game.nav.walkable(game.state.companion));
 };
 const restored=new Game(store,true);assert.equal(restored.location.id,'modena-2019');
 restored.travel('amsterdam-apartment');tick(restored,1);checkSpace(restored);
 g.travel('tenerife-coast');tick(g,1);g.travel('amsterdam-apartment');tick(g,1);checkSpace(g);
});
test('The move to Windsor follows the Modena montage and exact departure',()=>{
 const g=new Game();finish(g);
 g.activate('exit');g.activate('weekend');g.beginDialogue('depart');g.action();
 assert.equal(g.state.mode,'world');assert.equal(g.activeInteractions.length,0);
 g.activate('@next');assert.equal(g.state.sequence,'depart');
 assert.equal(g.line.text,'Quindi il 24 parti per Windsor?');
 g.activate('@next');assert.equal(g.isTransitioning,false);assert.equal(g.state.sequence,'depart');
 finish(g);
 assert.deepEqual([...g.progress.scenes['modena-2019'].scriptSections].sort(),['depart','greet']);
 assert.deepEqual([...g.progress.memories],[]);tick(g,1);assert.equal(g.location.id,'windsor-town');
});








test('An unavailable departure does not falsely complete the meeting or create a reward',()=>{const g=new Game();g.activate('@next');assert.equal(g.isTransitioning,false);assert.equal(g.state.stage,'arrive');assert.ok(!g.progress.scenes['modena-2019']?.scriptSections?.includes('depart'));assert.deepEqual([...g.progress.memories],[]);});

test('Both Journey entry paths pause world simulation',()=>{const g=new Game();g.navigate({x:700,y:820});g.openJourney(true);const x=g.state.player.x;tick(g,4);assert.equal(g.state.player.x,x);g.closeJourney();g.openJourney();tick(g,4);assert.equal(g.state.player.x,x);g.openJourney();tick(g,.5);assert.ok(g.state.player.x>x);});
test('A completed source section and pending departure survive a new runtime',()=>{
 const store=mem(),g=new Game(store);completeTable(g);const b=new Game(store);
 assert.equal(b.state.stage,'arrive');assert.equal(b.state.player.x,modena.spawn.x);assert.equal(b.state.player.y,modena.spawn.y);assert.ok(b.nav.walkable(b.state.player));
 assert.ok(b.progress.scenes['modena-2019'].scriptSections.includes('greet'));
 assert.ok(!b.progress.scenes['modena-2019'].scriptSections.includes('depart'));
 assert.ok(!b.activeInteractions.some(interaction=>interaction.sequence==='depart'));assert.deepEqual([...b.progress.memories],[]);
});

test('Corrupt storage fails safely',()=>{const store=mem();store.setItem('no-expiration-date.v04','{broken');assert.equal(new SaveStore(store).load(),null);const g=new Game(store);assert.equal(g.state.stage,'arrive');});
test('Storage denied does not break gameplay',()=>{const store={getItem:()=>{throw Error('denied');},setItem:()=>{throw Error('quota');},removeItem:()=>{throw Error('denied');}};const g=new Game(store);completeTable(g);assert.ok(g.progress.scenes['modena-2019'].scriptSections.includes('greet'));assert.deepEqual([...g.progress.memories],[]);});
test('Removed menu settings and old number shortcuts do not alter progress',()=>{
 const g=new Game();completeTable(g);const before=JSON.stringify(g.progress);
 for(const key of ['v','o','delete','0','5'])g.keyDown(key);
 assert.equal(g.state.mode,'journey');assert.equal(JSON.stringify(g.progress),before);
 for(const field of ['reducedMotion','muted','confirmingReset','journalPage','journeyPage','dialogueReturn'])assert.equal(field in g.state,false);
});

test('Focus loss releases held movement keys',()=>{const g=explore();g.keyDown('d');g.focusLost();const x=g.state.player.x;tick(g,1);assert.equal(g.state.player.x,x);});
test('Left and right use precisely the same authored frame',()=>{const a=new Game().state.player;a.moving=true;a.pose='walk';a.walkDistance=22;a.direction='left';const left=spriteFrame(a);a.direction='right';const right=spriteFrame(a);assert.equal(left.col,right.col);assert.equal(left.row,0);assert.equal(right.row,0);});
test('Vertical travel retains the last side-facing design',()=>{const g=explore();g.state.player.direction='left';g.keyDown('w');tick(g,.2);assert.equal(g.state.player.direction,'left');g.keyUp('w');g.keyDown('s');tick(g,.2);assert.equal(g.state.player.direction,'left');});
test('Nearly vertical path segments cannot make the face twitch',()=>{const a=new Game().state.player;a.direction='right';face(a,{x:a.x-.1,y:a.y-90});assert.equal(a.direction,'right');face(a,{x:a.x-30,y:a.y});assert.equal(a.direction,'left');});
test('Idle and seated poses use registered static frames',()=>{const a=new Game().state.player;assert.equal(spriteFrame(a).col,0);a.walkDistance=999;assert.equal(spriteFrame(a).col,0);a.pose='sit';assert.equal(spriteFrame(a).col,9);a.walkDistance+=100;assert.equal(spriteFrame(a).col,9);});

test('Gait measures distance actually travelled',()=>{const g=explore();const a=g.state.player;g.keyDown('d');tick(g,.2);assert.ok(a.walkDistance>0);g.keyUp('d');tick(g,.1);const d=a.walkDistance;tick(g,1);assert.equal(a.walkDistance,d);assert.equal(spriteFrame(a).col,0);});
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
   assert.ok(n.walkable(h.position),h.id+': exact source approach is walkable');
   assert.ok(Math.hypot(start.x-h.position.x,start.y-h.position.y)<.01,h.id+': path reaches the authored approach');
  }
 });
}
test('Windsor and Turin square retain their solo lead; Turin apartment has Nur and Enrico',()=>{
 const g=new Game(undefined,true);g.travel('windsor-town');tick(g,1);assert.equal(g.state.player.id,'enrico');assert.equal(g.actors.length,1);
 g.travel('turin-square');tick(g,1);assert.equal(g.state.player.id,'nur');assert.equal(g.actors.length,1);
 g.travel('turin-apartment');tick(g,1);assert.equal(g.state.player.id,'nur');assert.equal(g.state.companion.id,'enrico');assert.equal(g.actors.length,2);
 assert.ok(g.nav.walkable(g.state.player)&&g.nav.walkable(g.state.companion));
});
test('Travel fades and clears held keys rather than moving on arrival',()=>{
 const g=new Game(undefined,true);g.keyDown('d');g.travel('windsor-town');assert.equal(g.isTransitioning,true);tick(g,.2);assert.ok(g.fade>0);tick(g,1);
 assert.equal(g.location.id,'windsor-town');const x=g.state.player.x;tick(g,1);assert.equal(g.state.player.x,x);
});
test('Finishing Modena leaves world play and the ordinary next arrow reaches Windsor',()=>{
 const g=new Game();finish(g);g.activate('@next');assert.equal(g.state.sequence,'depart');finish(g);tick(g,1);assert.equal(g.location.id,'windsor-town');assert.equal(g.state.sequence,'phone');
});

test('Ordinary Journey visits do not create new collectible IDs',()=>{const g=new Game();const before=JSON.stringify(g.progress.memories);g.openJourney();g.selectJourneyScene('turin-apartment');g.visitJourneyScene();tick(g,1);assert.equal(g.location.id,'turin-apartment');assert.equal(JSON.stringify(g.progress.memories),before);});

test('All 17 required timelines remain playable after reload without awards or lost legacy IDs',()=>{
 const store=mem(),legacy=['modena-evenings','windsor-independence','future-stable-picture'];
 store.setItem('ne.v06',JSON.stringify({version:6,sceneId:'modena-2019',visited:['modena-2019'],memories:legacy,
  scenes:{'modena-2019':{completedConversation:false,observations:['legacy-observation'],scriptSections:['future-stable-section']}}}));
 let g=new Game(store);
 for(let pass=0;pass<2;pass++){
  for(const stop of journeyStops){
   const scene=scenes[stop.sceneId];g.travel(stop.sceneId,stop.flowIndex);tick(g,1);
   assert.equal(g.location.id,scene.location.id);
   assert.equal(g.flowIndex,stop.flowIndex);
   for(const section of g.content.script.sections.filter(section=>!section.optional&&g.scriptSectionAvailable(section.id)&&!['wip','tbd'].includes(section.review_status))){
    play(g,section.id);
    assert.ok(g.progress.scenes[scene.location.id].scriptSections.includes(section.id));
    assert.equal(g.state.mode,'world','story completion stays in its place');
    assert.equal(JSON.stringify(g.progress.memories),JSON.stringify(legacy),'no source beat creates or erases picture IDs');
    if(g.platformer){g.activityAction('exit');tick(g,1);}
   }
  }
  g.persist();g=new Game(store);assert.equal(JSON.stringify(g.progress.memories),JSON.stringify(legacy));
  assert.ok(g.progress.scenes['modena-2019'].observations.includes('legacy-observation'));
  assert.ok(g.progress.scenes['modena-2019'].scriptSections.includes('future-stable-section'));
 }
});

test('Journey place selection has no collection pagination and does not change the active scene',()=>{
 const g=new Game();g.progress.memories=['modena-evenings','legacy-picture'];const before=JSON.stringify(g.progress.memories);g.openJourney();g.selectJourneyScene('tenerife-coast');assert.equal(g.journey.selectedSceneId,'tenerife-coast');assert.equal(g.journey.memoryIndex,undefined);assert.equal(g.memoryPage,undefined);assert.equal(g.unlockMemory,undefined);assert.equal(g.location.id,'modena-2019');assert.equal(JSON.stringify(g.progress.memories),before);
});

test('Escape and J share Journey and restore a paused dialogue',()=>{
 const g=new Game();firstLine(g);const sequence=g.state.sequence,line=g.state.lineIndex;
 g.keyDown('escape');assert.equal(g.state.mode,'journey');tick(g,2);assert.equal(g.state.lineIndex,line);
 g.keyDown('j');assert.equal(g.state.mode,'dialogue');assert.equal(g.state.sequence,sequence);
 g.keyDown('m');assert.equal(g.state.mode,'journey');g.keyDown('escape');assert.equal(g.state.mode,'dialogue');
});
test('Ordinary play can visit every place without enabling the session Test control',()=>{
 const g=new Game();assert.equal(g.reviewMode,false);g.openJourney();g.selectJourneyScene('tokyo-night');g.visitJourneyScene();tick(g,1);assert.equal(g.location.id,'tokyo-night');assert.equal(g.reviewMode,false);assert.deepEqual([...g.progress.memories],[]);
 const review=new Game(undefined,true);review.travel('tokyo-night');tick(review,1);assert.equal(review.location.id,'tokyo-night');assert.deepEqual([...review.progress.memories],[]);
});

test('Fresh and previously visited saves both allow linear travel while legacy pictures remain inert',()=>{
 const store=mem(),first=new Game(store);first.progress.memories=['modena-evenings','future-stable-picture'];first.travel('tokyo-night');tick(first,1);first.travel('modena-2019');tick(first,1);
 const ordinary=new Game(store);ordinary.openJourney();ordinary.selectJourneyScene('tokyo-night');ordinary.visitJourneyScene();tick(ordinary,1);
 assert.equal(ordinary.location.id,'tokyo-night');assert.ok(ordinary.progress.visited.includes('tokyo-night'));assert.equal(ordinary.reviewMode,false);
 assert.equal(JSON.stringify(ordinary.progress.memories),JSON.stringify(['modena-evenings','future-stable-picture']));
 assert.equal(ordinary.progress.scenes['castle-top-rope'],undefined);
});

test('Multi-location saves restore identity, entry completion, observations and unchanged legacy picture IDs',()=>{
 const store=mem(),g=new Game(store);g.progress.memories=['windsor-independence','future-stable-picture'];g.travel('windsor-town');tick(g,1);play(g);
 g.travel('turin-apartment');tick(g,1);finish(g);play(g,'dinner');const action=play(g,'carbonara-heat');g.persist();const b=new Game(store);
 assert.equal(b.location.id,'modena-2019');b.openJourney();b.selectJourneyScene('turin-apartment');b.visitJourneyScene();tick(b,1);
 assert.equal(b.location.id,'turin-apartment');assert.equal(b.state.player.id,'nur');assert.equal(b.state.companion.id,'enrico');assert.equal(b.actors.length,2);
 assert.ok(b.progress.scenes['turin-apartment'].scriptSections.includes('news'));assert.ok(b.state.observations.has(action.id));assert.equal(JSON.stringify(b.progress.memories),JSON.stringify(['windsor-independence','future-stable-picture']));
});

test('Legacy v0.4/v0.5 progress migrates without losing the Modena memory',()=>{
 const store=mem();store.setItem('no-expiration-date.v04',JSON.stringify({version:4,sceneId:'modena-2019',completedConversation:true,memories:['modena-evenings'],observations:['board']}));
 const g=new Game(store);assert.equal(g.progress.version,6);assert.equal(g.state.stage,'arrive');assert.deepEqual([...g.progress.memories],['modena-evenings']);assert.ok(g.state.observations.has('board'));
});
test('Unknown travel target has no effect',()=>{const g=new Game();g.travel('unknown');assert.equal(g.location.id,'modena-2019');assert.equal(g.isTransitioning,false);});
test('Turin fountains and apartment furniture are out of bounds',()=>{
 const g=new Game(undefined,true);g.travel('turin-square');tick(g,1);assert.equal(g.nav.walkable({x:380,y:770}),false);
 g.travel('turin-apartment');tick(g,1);assert.equal(g.nav.walkable({x:1260,y:560}),false);
});

test('Focus loss pauses click paths and the scene clock until focus returns',()=>{
 const g=explore();g.navigate({x:700,y:820});tick(g,.2);g.focusLost();const x=g.state.player.x,elapsed=g.state.elapsed;
 tick(g,4);assert.equal(g.state.player.x,x);assert.equal(g.state.elapsed,elapsed);
 g.focusGained();tick(g,.2);assert.ok(g.state.player.x>x);
});
test('The former departure point has no invisible proximity action',()=>{
 const g=explore();const original=g.location.interactions.map(x=>x.id).join(',');
 Object.assign(g.state.player,modena.exit);g.refreshNearest();assert.equal(g.state.nearest,null);g.action();assert.equal(g.state.mode,'world');
 assert.equal(g.location.interactions.map(x=>x.id).join(','),original);
});

test('Read-only diagnostics cannot change V4 staging, route data or interlude source words',()=>{
 const g=new Game();g.scriptPresentation.timelapse={frame:2,elapsedMs:2200,durationMs:6600,active:true};
 g.scriptPresentation.sushiSteal={elapsedMs:250,durationMs:2400};const snap=g.snapshot(),next=g.routeStop.next;
 snap.scriptPresentation.timelapse.frame=99;snap.scriptPresentation.sushiSteal.elapsedMs=99999;snap.route.next='unknown';
 assert.equal(g.scriptPresentation.timelapse.frame,2);assert.equal(g.scriptPresentation.sushiSteal.elapsedMs,250);assert.equal(g.routeStop.next,next);
 g.travel('tenerife-coast');tick(g,1);g.activate('@next');tick(g,3.5);
 const call=g.snapshot();assert.equal(g.line.text,'Enrico...');call.interlude.line.text='changed';
 assert.equal(g.line.text,'Enrico...');
});
test('Cached pagehide pauses a live shared session; pageshow restores input and painting without duplicate listeners',()=>{
 const target=()=>{const listeners=new Map();return {listeners,
  addEventListener(name,fn){if(!listeners.has(name))listeners.set(name,new Set());listeners.get(name).add(fn);},
  removeEventListener(name,fn){listeners.get(name)?.delete(fn);},
  emit(name,event){for(const fn of [...listeners.get(name)??[]])fn(event);},
  count(name){return listeners.get(name)?.size??0;}};};
 const store=mem(),win=Object.assign(target(),{location:{search:''},localStorage:store});
 const nodes=new Map(),doc=Object.assign(target(),{hidden:false,getElementById(id){if(!nodes.has(id))nodes.set(id,{});return nodes.get(id);}});
 const title=Object.assign(target(),{style:{setProperty(){}},querySelector:()=>({}),querySelectorAll:()=>[]});
 doc.querySelector=()=>title;
 const surface=Object.assign(target(),{width:1672,height:941,style:{},setAttribute(){},focus(){}});
 const gradient={addColorStop(){}};
 const context=new Proxy({canvas:surface,measureText:text=>({width:String(text).length*12}),
  createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},
  {get:(object,key)=>key in object?object[key]:()=>{}});
 surface.getContext=()=>context;
 let now=0;
 const sandbox={window:win,document:doc,performance:{now:()=>now},location:win.location,
  innerWidth:1672,innerHeight:941,URLSearchParams,console};
 const {createSession}=vm.runInNewContext(bundle('src/platform/shared.ts'),sandbox);
 const {assets:paths}=vm.runInNewContext(bundle('src/content/scenes.ts'));
 const images=Object.fromEntries(Object.keys(paths).map(id=>[id,{width:2112,height:512}]));
 const session=createSession(surface,images),game=session.game,diagnostics=win.__NE__;
 assert.equal(game.state.mode,'title');assert.equal(game.newGame(),'started');tick(game,1);explore(game);
 now=20;assert.equal(session.update(20,now),true);
 const listenerCount=win.count('keydown');assert.equal(listenerCount,1);
 for(let cycle=0;cycle<3;cycle++){
  game.keyDown('d');now+=20;session.update(20,now);const x=game.state.player.x,elapsed=game.state.elapsed;
  win.emit('pagehide',{persisted:true});now+=10000;
  assert.equal(session.update(10000,now),false);assert.equal(game.state.elapsed,elapsed);assert.equal(game.state.player.x,x);
  assert.equal(win.__NE__,diagnostics);assert.equal(win.count('keydown'),listenerCount,'cached session keeps its handlers');
  win.emit('pageshow',{persisted:true});now+=20;assert.equal(session.update(20,now),true);
  assert.equal(game.state.player.x,x,'old held movement is released');
  game.keyDown('d');now+=20;session.update(20,now);game.keyUp('d');assert.ok(game.state.player.x>x);
  assert.equal(win.count('keydown'),listenerCount);assert.equal(win.count('pagehide'),1);assert.equal(win.count('pageshow'),1);
 }
 game.progress.memories.push('local-unflushed-memory');
 const external=JSON.parse(store.getItem('ne.v06'));external.sceneId='tenerife-coast';external.storyFlowIndex=15;
 external.memories=['external-memory'];store.setItem('ne.v06',JSON.stringify(external));
 win.emit('storage',{key:'ne.v06',newValue:JSON.stringify(external)});
 const merged=JSON.parse(store.getItem('ne.v06'));
 assert.deepEqual(merged.memories,['external-memory','local-unflushed-memory']);
 assert.equal(merged.sceneId,'tenerife-coast');assert.equal(merged.storyFlowIndex,15);
 assert.ok(game.progress.memories.includes('external-memory'));assert.equal(game.location.id,'modena-2019');
 const stable=store.getItem('ne.v06');win.emit('storage',{key:'ne.v06',newValue:stable});assert.equal(store.getItem('ne.v06'),stable);
 win.emit('storage',{key:'ne.v06',newValue:null});win.emit('storage',{key:'unrelated',newValue:'{}'});assert.equal(store.getItem('ne.v06'),stable);
 win.emit('pagehide',{persisted:false});assert.equal(win.__NE__,undefined);assert.equal(win.count('keydown'),0);
 assert.equal(win.count('pagehide'),0);assert.equal(win.count('pageshow'),0);assert.equal(win.count('storage'),0);assert.equal(doc.count('visibilitychange'),0);
 assert.equal(session.update(20,now+20),false);
});

fs.mkdirSync('tests/results',{recursive:true});fs.writeFileSync('tests/results/core-report.json',JSON.stringify({total:results.length,passed:results.filter(x=>x.pass).length,results},null,2));
if(results.some(x=>!x.pass))process.exitCode=1;
