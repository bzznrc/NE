import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import {bundle} from './build-portable.mjs';
import {finishSection as finish} from './test-story-helpers.mjs';
const {Game}=vm.runInNewContext(bundle('src/core/Game.ts'));
const {sceneList,assets}=vm.runInNewContext(bundle('src/content/scenes.ts'));
const {JapanStage}=vm.runInNewContext(bundle('src/render/JapanStage.ts'));
const {mealSnapshot,mealFrame,drawMealPhone}=vm.runInNewContext(bundle('src/actors/MealAppearance.ts'));
const tests=[];const check=(name,f)=>{try{f();tests.push({name,pass:true});console.log('PASS',name);}catch(e){tests.push({name,pass:false,error:String(e)});console.error('FAIL',name,e);}};
function tick(g,n=1){for(let i=0;i<n*50;i++)g.tick(20);}
function go(g,id){g.travel(id);tick(g);assert.equal(g.location.id,id);}
const mem=()=>{const m=new Map;return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
check('Four Japan scenes remain alongside earlier places and v0.9 additions',()=>{assert.equal(sceneList.length,17);assert.equal(sceneList.filter(s=>s.location.worldId==='japan').length,4);});
check('Every registered art file exists locally',()=>{for(const a of Object.values(assets))assert.ok(fs.existsSync('public/'+a),a);});
check('Journey keyboard selection reaches Tokyo without registry paging',()=>{const g=new Game(undefined,true);g.openJourney();for(let i=0;i<10;i++)g.keyDown('arrowdown');assert.equal(g.journey.selectedSceneId,'tokyo-night');g.keyDown('enter');tick(g);assert.equal(g.location.id,'tokyo-night');});
check('Reopening Journey selects the current Japan setting and its memories',()=>{const g=new Game(undefined,true);go(g,'toya-farm');g.openJourney();assert.equal(g.journey.selectedSceneId,'toya-farm');g.keyDown('arrowup');assert.equal(g.journey.selectedSceneId,'toya-lake');g.keyDown('m');assert.equal(g.journey.selectedSceneId,'toya-farm');});
check('Retired numeric shortcuts never travel somewhere else',()=>{const g=new Game(undefined,true);go(g,'toya-farm');g.openJourney();g.keyDown('0');tick(g);assert.equal(g.location.id,'toya-farm');});
check('Osaka is seated: movement keys cannot walk through the table',()=>{const g=new Game(undefined,true);go(g,'osaka-sushi');const {x,y}=g.state.player;g.keyDown('d');g.keyDown('w');tick(g,2);assert.equal(g.state.player.x,x);assert.equal(g.state.player.y,y);assert.equal(g.state.player.pose,'sit');});
check('Seated pointer interactions start the single ordered dinner without fake navigation',()=>{const g=new Game(undefined,true);go(g,'osaka-sushi');g.navigate({x:526,y:840},'translate');assert.equal(g.state.sequence,'sushi');assert.equal(g.line.text,g.content.dialogues.sushi.lines[0].text);});
check('Phone translation uses exact source delivery and one attached handset through passing and long reads',()=>{
 const g=new Game(undefined,true);go(g,'osaka-sushi');g.activate('translate');
 assert.ok(g.content.dialogues.sushi.lines.some(l=>l.speaker==='Natsumi'&&l.delivery==='via translator'));
 assert.ok(g.content.dialogues.sushi.beats.some(b=>b.type==='direction'&&b.action==='phone'));
 for(let guard=0;guard<30&&g.scriptPresentation.meal.phase!=='phone-pass';guard++){
  if(g.line){g.advance();g.advance();}else g.tick(20);
 }
 assert.equal(g.scriptPresentation.meal.phase,'phone-pass');
 assert.equal(mealSnapshot(g.scriptPresentation).phone.heldBy,'nur');
 assert.equal(mealFrame('nur',g.scriptPresentation),3);
 tick(g,.8);let phone=mealSnapshot(g.scriptPresentation).phone;
 assert.equal(phone.moving,true);assert.equal(phone.heldBy,null);assert.equal(mealFrame('nur',g.scriptPresentation),0);
 tick(g,.82);phone=mealSnapshot(g.scriptPresentation).phone;
 assert.equal(g.line.delivery,'via translator');assert.equal(phone.moving,false);assert.equal(phone.heldBy,'natsumi');
 assert.equal(mealFrame('family',g.scriptPresentation),1);
 const before=g.scriptPresentation.meal.elapsedMs;g.openJourney();tick(g,10);
 assert.equal(g.scriptPresentation.meal.elapsedMs,before);g.closeJourney();tick(g,10);
 assert.equal(g.scriptPresentation.meal.elapsedMs,g.scriptPresentation.meal.durationMs);
 phone=mealSnapshot(g.scriptPresentation).phone;assert.equal(phone.heldBy,'natsumi');
 assert.deepEqual(JSON.parse(JSON.stringify(phone.position)),JSON.parse(JSON.stringify(phone.to)));
});
check('Phone transfer slides flat on the clear tabletop with a contact shadow and one handset',()=>{
 const presentation={phone:true,meal:{phase:'phone-pass',elapsedMs:0,durationMs:1600,speaker:'nur'}};
 const start=mealSnapshot(presentation).phone;let previous=start.position;
 for(let elapsedMs=0;elapsedMs<=1600;elapsedMs+=20){
  presentation.meal.elapsedMs=elapsedMs;const phone=mealSnapshot(presentation).phone;
  const count=Number(phone.moving)+Number(mealFrame('nur',presentation)===3)+Number(mealFrame('family',presentation)===1);
  assert.equal(count,1,'held drawings and transfer prop never duplicate or lose the phone');
  assert.ok(Math.hypot(phone.position.x-previous.x,phone.position.y-previous.y)<22,'lower/slide/lift stays continuous');
  assert.ok(phone.position.x>=start.from.x&&phone.position.x<=start.to.x);
  if(phone.progress>=.3&&phone.progress<=.7){
   assert.equal(phone.onTable,true);assert.equal(phone.position.y,674);
   assert.equal(phone.rotation,0,'the sliding handset never tilts above the sushi');
   assert.equal(phone.contact,1);
  }
  previous=phone.position;
 }
 assert.deepEqual(JSON.parse(JSON.stringify(previous)),JSON.parse(JSON.stringify(start.to)));
 presentation.meal.elapsedMs=800;
 const shadows=[],shapes=[],rotations=[],context={
  save(){},restore(){},translate(){},rotate(angle){rotations.push(angle);},
  beginPath(){},ellipse(...args){shadows.push(args);},roundRect(...args){shapes.push(args);},
  fill(){},stroke(){},fillRect(){},
 };
 drawMealPhone(context,presentation);
 assert.equal(shadows.length,1);assert.equal(shadows[0][1],676);
 assert.equal(shapes.length,1);assert.deepEqual(shapes[0].slice(0,4),[-23,-11,46,22]);
 assert.deepEqual(rotations,[0]);
});
check('Dinner draws both protagonists and the complete guest family behind the table',()=>{
 const g=new Game(undefined,true);go(g,'osaka-sushi');
 const images={};
 for(const id of ['mealNur','mealEnrico','mealYugo','mealFamily','sushiFront']){
  const png=fs.readFileSync('public/'+assets[id]);
  images[id]={id,width:png.readUInt32BE(16),height:png.readUInt32BE(20)};
 }
 const draws=[],stack=[];let transform={x:0,y:0,sx:1,sy:1};
 const context={
  save(){stack.push({...transform});},restore(){transform=stack.pop();},
  translate(x,y){transform.x+=x*transform.sx;transform.y+=y*transform.sy;},
  scale(x,y){transform.sx*=x;transform.sy*=y;},
  drawImage(image,...coordinates){
   const source=coordinates.length===8?coordinates.slice(0,4):[0,0,image.width,image.height];
   const [x,y,w,h]=coordinates.slice(-4);
   draws.push({id:image.id,source,uncropped:coordinates.length===4,
    x:transform.x+x*transform.sx,y:transform.y+y*transform.sy,
    width:w*Math.abs(transform.sx),height:h*Math.abs(transform.sy)});
  },
 };
 new JapanStage(context,images,g).render();
 assert.equal(draws.map(draw=>draw.id).join(','),'mealNur,mealEnrico,mealYugo,mealFamily,sushiFront');
 for(const draw of draws.slice(0,4))
  assert.ok(Math.abs(draw.width/draw.height-draw.source[2]/draw.source[3])<1e-9,draw.id+' is uniformly projected');
 for(const draw of draws.slice(0,4)){
  assert.equal(draw.source[0],0,'initial complete seated/upper-body pose, never a walking-atlas crop');
  assert.ok(draw.source[2]>0&&draw.source[3]>0);
  assert.ok(draw.source[0]+draw.source[2]<=images[draw.id].width);
  assert.ok(draw.source[1]+draw.source[3]<=images[draw.id].height);
 }
 const snapshot=mealSnapshot(g.scriptPresentation),ids=snapshot.actors.map(actor=>actor.id);
 assert.equal(ids.join(','),'nur,enrico,yugo,natsumi,naru');assert.equal(new Set(ids).size,5);
 const child=snapshot.actors.find(actor=>actor.id==='naru'),mother=snapshot.actors.find(actor=>actor.id==='natsumi');
 assert.equal(child.sharesCompletePoseWith,'natsumi');assert.equal(child.asset,mother.asset);
 assert.equal(child.scale,mother.scale,'child remains part of the complete mother/high-chair drawing');
 assert.ok(child.uprightEquivalentHeight<mother.uprightEquivalentHeight*.5,'Naru uses child proportions, not a small adult');
 assert.ok(child.pelvis.x>=1400&&child.pelvis.x<=1560&&child.pelvis.y>=600&&child.pelvis.y<=700,'Naru stays in the authored high-chair contact area');
 const front=draws.at(-1);
 assert.deepEqual([front.x,front.y,front.width,front.height],[0,0,1672,941]);
});
check('Natsumi care follows the authored Naru directions and then settles',()=>{const g=new Game(undefined,true);go(g,'osaka-sushi');tick(g,10);assert.equal(g.activity.care,0);g.activate('sushi');finish(g);assert.ok(g.activity.care>0);assert.ok(g.snapshot().script.directionLedger.some(d=>d.action==='care'&&d.status==='enacted'));tick(g,7);assert.equal(g.activity.care,0);});
check('The child interaction preserves dinner order before enacting care',()=>{const g=new Game(undefined,true);go(g,'osaka-sushi');g.activate('naru');assert.equal(g.state.sequence,'sushi');assert.equal(g.line.text,g.content.dialogues.sushi.lines[0].text);finish(g);assert.ok(g.activity.care>0);});
check('Dinner memory follows the complete ordered conversation including translation',()=>{const g=new Game(undefined,true);go(g,'osaka-sushi');g.activate('sushi');assert.equal(g.collectedMemories.length,0);finish(g);assert.ok(g.progress.memories.includes('osaka-table-memory'));assert.ok(g.snapshot().script.directionLedger.some(d=>d.action==='phone'));g.activate('translate');finish(g);assert.equal(g.progress.memories.filter(id=>id==='osaka-table-memory').length,1);});
check('Closing dinner memories never starts Modena standing animation',()=>{const g=new Game(undefined,true);go(g,'osaka-sushi');g.activate('sushi');finish(g);g.activate('translate');finish(g);g.closeJourney();tick(g);assert.equal(g.state.stage,'together');assert.equal(g.state.player.pose,'sit');});
check('Dinner exit does not require completing optional conversations',()=>{const g=new Game(undefined,true);go(g,'osaka-sushi');g.activate('toya');tick(g);assert.equal(g.location.id,'toya-lake');});
check('Canoe E remembers the lake instead of unexpectedly travelling',()=>{const g=new Game(undefined,true);go(g,'toya-lake');g.action();assert.equal(g.state.sequence,'view');assert.equal(g.location.id,'toya-lake');});
check('A judged canoe stroke moves the craft while its invisible follower stays seated',()=>{const g=new Game(undefined,true);go(g,'toya-lake');const x=g.state.player.x,cx=g.state.companion.x;g.startActivity();g.keyDown('a');g.keyUp('a');tick(g,1.7);g.keyDown('a');g.keyUp('a');tick(g,.4);assert.ok(g.state.player.x>x);assert.equal(g.state.companion.x,cx);assert.ok(g.timing.snapshot().flow>0);});
check('Holding Shift or a direction cannot automatically paddle',()=>{const g=new Game(undefined,true);go(g,'toya-lake');const x=g.state.player.x;g.startActivity();g.keyDown('a');g.keyDown('shift');tick(g,6);assert.equal(g.timing.progress,0);assert.equal(g.state.player.x,x);});
check('The wasp encounter is triggered by its master direction rather than invented paddle progress',()=>{const g=new Game(undefined,true);go(g,'toya-lake');g.startActivity();g.activityAction('assist');tick(g,12);assert.equal(g.activity.beeTriggered,false);g.clearActivity();g.activate('bees');finish(g);assert.ok(g.snapshot().script.directionLedger.some(d=>d.action==='wasp'&&d.status==='enacted'));assert.ok(g.activity.beeTriggered);});
check('The scripted wasp moment expires without a failed state',()=>{const g=new Game(undefined,true);go(g,'toya-lake');g.activate('bees');finish(g);tick(g,10);assert.equal(g.activity.bees,0);assert.equal(g.state.mode,'world');});
check('Every assisted craft contact stays inside the clear water area',()=>{const g=new Game(undefined,true);go(g,'toya-lake');g.startActivity();g.activityAction('assist');for(let i=0;i<1600;i++){g.tick(20);assert.ok(g.nav.walkable(g.state.player));assert.ok(g.state.player.y>=568);}assert.equal(g.timing.phase,'complete');});
check('Journey pauses canoe motion and bee timers',()=>{const g=new Game(undefined,true);go(g,'toya-lake');g.activity.bees=5;g.keyDown('d');g.openJourney(true);const x=g.state.player.x;tick(g,4);assert.equal(g.state.player.x,x);assert.equal(g.activity.bees,5);});
check('Canoe can go ashore without hunting a hidden foot-position target',()=>{const g=new Game(undefined,true);go(g,'toya-lake');g.navigate({x:220,y:650},'farm');tick(g);assert.equal(g.location.id,'toya-farm');});
check('Ice cream unlocks a complete memory, no fragments',()=>{const g=new Game(undefined,true);go(g,'toya-farm');g.activate('icecream');finish(g);assert.ok(g.progress.memories.includes('toya-icecream-memory'));assert.ok(g.state.observations.has('icecream'));});
check('All four Japan scene links are valid and usable',()=>{const g=new Game(undefined,true);go(g,'tokyo-night');g.activate('osaka');tick(g);g.activate('toya');tick(g);g.activate('farm');tick(g);g.activate('tokyo');tick(g);assert.equal(g.location.id,'tokyo-night');});
check('Japan progress restores with schema-6 storage',()=>{const s=mem(),g=new Game(s,true);go(g,'toya-farm');g.activate('icecream');finish(g);g.closeJourney();g.persist();const resumed=new Game(s,true);assert.equal(resumed.location.id,'toya-farm');assert.ok(resumed.state.observations.has('icecream'));assert.ok(resumed.progress.memories.includes('toya-icecream-memory'));});
check('No family photograph or uploaded child image is distributed as a runtime asset',()=>{for(const path of Object.values(assets))assert.ok(!/Screenshot|IMG_|DSC_/.test(path));});
fs.mkdirSync('tests/results',{recursive:true});fs.writeFileSync('tests/results/japan-report.json',JSON.stringify({total:tests.length,passed:tests.filter(t=>t.pass).length,tests},null,2));if(tests.some(t=>!t.pass))process.exitCode=1;
