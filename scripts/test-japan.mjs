import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import {bundle} from './build-portable.mjs';
import {finishSection as finish} from './test-story-helpers.mjs';
import {imageInfo} from './image-info.mjs';
const {Game}=vm.runInNewContext(bundle('src/core/Game.ts'));
const {journeyStops}=vm.runInNewContext(bundle('src/content/journey.ts'));
const {sceneList,assets}=vm.runInNewContext(bundle('src/content/scenes.ts'));
const {JapanStage}=vm.runInNewContext(bundle('src/render/JapanStage.ts'));
const {mealSnapshot,drawMealPhone}=vm.runInNewContext(bundle('src/actors/MealAppearance.ts'));
const {characterSourceRect,ATLAS_SEAT_PIVOT_Y}=vm.runInNewContext(bundle('src/actors/atlasLayout.ts'));
const tests=[];const check=(name,f)=>{try{f();tests.push({name,pass:true});console.log('PASS',name);}catch(e){tests.push({name,pass:false,error:String(e)});console.error('FAIL',name,e);}};
function tick(g,n=1){for(let i=0;i<n*50;i++)g.tick(20);}
function go(g,id){g.travel(id);tick(g);assert.equal(g.location.id,id);}
const mem=(data)=>{const m=new Map(data?[['ne.v06',JSON.stringify(data)]]:[]);return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
check('Hanoi and three Japan scenes keep the total at 17 settings',()=>{assert.equal(sceneList.length,17);assert.equal(sceneList.filter(s=>s.location.worldId==='japan').length,3);assert.equal(sceneList.filter(s=>s.location.worldId==='vietnam').length,1);});
check('Every registered art file exists locally',()=>{for(const a of Object.values(assets))assert.ok(fs.existsSync('public/'+a),a);});
check('Journey keyboard selection reaches Hanoi through the stable scene ID',()=>{const g=new Game();g.openJourney();g.keyDown('home');for(let i=0;i<journeyStops.findIndex(s=>s.sceneId==='tokyo-night');i++)g.keyDown('arrowdown');assert.equal(g.journey.selectedSceneId,'tokyo-night');g.keyDown('enter');tick(g);assert.equal(g.location.id,'tokyo-night');assert.equal(g.location.title,'Hanoi');assert.equal(g.routeStop.place,'Vietnam · Hanoi');});
check('Hanoi restores the steps over old checkpoints and stays seated while the discussion is pending',()=>{
 const g=new Game(mem({version:6,sceneId:'tokyo-night',visited:['tokyo-night'],memories:['tokyo-night-memory'],scenes:{'tokyo-night':{completedConversation:false,player:{x:800,y:830},observations:['lights'],scriptSections:['night']}}}));
 go(g,'tokyo-night');
 g.navigate({x:810,y:815});g.keyDown('d');g.keyDown('w');tick(g);
 for(const [actor,direction] of [[g.state.player,'right'],[g.state.companion,'left']]){
  assert.equal(actor.x,g.location.seats[actor.id].x);assert.equal(actor.y,g.location.seats[actor.id].y);
  assert.equal(actor.pose,'sit');assert.equal(actor.direction,direction);
 }
 assert.equal(g.line,undefined);
 assert.equal(g.location.interactions.length,0);
 assert.ok(g.progress.memories.includes('tokyo-night-memory'));
 assert.ok(g.state.observations.has('lights'));
});
check('Reopening Journey selects the current Japan place without a collection gallery',()=>{const g=new Game();go(g,'toya-farm');g.openJourney();assert.equal(g.journey.selectedSceneId,'toya-farm');g.keyDown('arrowup');assert.equal(g.journey.selectedSceneId,'toya-lake');g.keyDown('escape');g.keyDown('j');assert.equal(g.journey.selectedSceneId,'toya-farm');assert.equal('memoryIndex' in g.journey,false);});
check('Retired numeric shortcuts never travel somewhere else',()=>{const g=new Game(undefined,true);go(g,'toya-farm');g.openJourney();g.keyDown('0');tick(g);assert.equal(g.location.id,'toya-farm');});
check('Osaka is seated: movement keys cannot walk through the table',()=>{const g=new Game(undefined,true);go(g,'osaka-sushi');const {x,y}=g.state.player;g.keyDown('d');g.keyDown('w');tick(g,2);assert.equal(g.state.player.x,x);assert.equal(g.state.player.y,y);assert.equal(g.state.player.pose,'sit');});
check('Seated pointer interactions start the single ordered dinner without fake navigation',()=>{const g=new Game(undefined,true);go(g,'osaka-sushi');g.navigate({x:526,y:840},'sushi');assert.equal(g.state.sequence,'sushi');assert.equal(g.line.text,g.content.dialogues.sushi.lines[0].text);});
check('Natsumi types on one phone while Naru steals sushi in three complete coordinated poses',()=>{
 const g=new Game(undefined,true);go(g,'osaka-sushi');g.activate('sushi');
 assert.ok(g.content.dialogues.sushi.lines.some(l=>l.speaker==='Natsumi'&&l.delivery==='via translator'));
 for(let guard=0;guard<200&&!g.scriptPresentation.sushiSteal;guard++){
  if(g.line){g.advance();g.advance();}else g.tick(20);
 }
 assert.ok(g.scriptPresentation.sushiSteal);assert.equal(g.scriptPresentation.meal.phase,'phone-use');
 assert.equal(mealSnapshot(g.scriptPresentation).phone.heldBy,'natsumi');
 for(let frame=0;frame<3;frame++){
  const snapshot=mealSnapshot(g.scriptPresentation),mother=snapshot.actors.find(a=>a.id==='natsumi'),child=snapshot.actors.find(a=>a.id==='naru');
  assert.equal(mother.asset,'mealFamilySteal');assert.equal(child.asset,mother.asset);assert.equal(mother.frame,frame);
  assert.equal(child.sharesCompletePoseWith,'natsumi');assert.equal(snapshot.phone.heldBy,'natsumi');
  if(frame<2)tick(g,.8);
 }
 const before=g.scriptPresentation.sushiSteal.elapsedMs;g.openJourney();tick(g,10);
 assert.equal(g.scriptPresentation.sushiSteal.elapsedMs,before);g.closeJourney();tick(g,.82);
 assert.equal(g.line.text,'Naru!');g.advance();g.advance();assert.equal(g.line.text,'He also wants sushi.');
 g.advance();g.advance();assert.equal(g.line.delivery,'via translator');
 tick(g,10);assert.equal(mealSnapshot(g.scriptPresentation).phone.heldBy,'natsumi');
});
check('Phone transfer slides flat on the clear tabletop with a contact shadow and one handset',()=>{
 const presentation={effects:{phone:'in-use'},meal:{phase:'phone-pass',elapsedMs:0,durationMs:1600,speaker:'nur'}};
 const start=mealSnapshot(presentation).phone;let previous=start.position;
 for(let elapsedMs=0;elapsedMs<=1600;elapsedMs+=20){
  presentation.meal.elapsedMs=elapsedMs;const {phone,actors}=mealSnapshot(presentation);
  const count=Number(phone.moving)+Number(actors[0].asset==='mealNur')+Number(actors[3].frame===1);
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
check('Dinner reuses both everyday seated atlas cells and places the complete guest family behind the table',()=>{
 const g=new Game(undefined,true);go(g,'osaka-sushi');
 const images={};
 for(const id of ['nur','enrico','mealNur','mealEnrico','mealYugo','mealFamily','osakaSushi']){
  const png=fs.readFileSync('public/'+assets[id]);
  images[id]={id,...imageInfo(png)};
 }
 const draws=[],stack=[];let transform={x:0,y:0,sx:1,sy:1};
 const context={
  save(){stack.push({...transform});},restore(){transform=stack.pop();},
  beginPath(){},moveTo(){},lineTo(){},closePath(){},clip(){},rect(){},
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
 assert.equal(draws.map(draw=>draw.id).join(','),'nur,enrico,mealYugo,mealFamily,osakaSushi');
 for(const draw of draws.slice(0,4))
  assert.ok(Math.abs(draw.width/draw.height-draw.source[2]/draw.source[3])<1e-9,draw.id+' is uniformly projected');
 for(const draw of draws.slice(0,4)){
  assert.ok(draw.source[2]>0&&draw.source[3]>0);
  assert.ok(draw.source[0]+draw.source[2]<=images[draw.id].width);
  assert.ok(draw.source[1]+draw.source[3]<=images[draw.id].height);
 }
 const snapshot=mealSnapshot(g.scriptPresentation),ids=snapshot.actors.map(actor=>actor.id);
 assert.equal(ids.join(','),'nur,enrico,yugo,natsumi,naru');assert.equal(new Set(ids).size,5);
 for(let index=0;index<2;index++){
  const draw=draws[index],actor=snapshot.actors[index],cell=characterSourceRect(images[draw.id],9);
  assert.equal(actor.frame,9);
  assert.deepEqual(draw.source,[cell.x,cell.y,cell.width,cell.height]);
  assert.ok(Math.abs(draw.y+ATLAS_SEAT_PIVOT_Y*draw.height/256-actor.pelvis.y)<1e-9);
 }
 const child=snapshot.actors.find(actor=>actor.id==='naru'),mother=snapshot.actors.find(actor=>actor.id==='natsumi');
 assert.equal(child.sharesCompletePoseWith,'natsumi');assert.equal(child.asset,mother.asset);
 assert.equal(child.scale,mother.scale,'child remains part of the complete mother/high-chair drawing');
 assert.ok(child.uprightEquivalentHeight<mother.uprightEquivalentHeight*.5,'Naru uses child proportions, not a small adult');
 assert.ok(child.pelvis.x>=1400&&child.pelvis.x<=1560&&child.pelvis.y>=600&&child.pelvis.y<=700,'Naru stays in the authored high-chair contact area');
 const front=draws.at(-1);
 assert.deepEqual([front.x,front.y,front.width,front.height],[0,0,1672,941]);
 for(const [actor,phase] of [['nur','eat'],['enrico','drink']]){
  draws.length=0;g.scriptPresentation.meal={phase,speaker:actor,elapsedMs:0,durationMs:1500};
  new JapanStage(context,images,g).render();
  const gesture=draws[actor==='nur'?0:1];
  assert.equal(gesture.id,actor==='nur'?'mealNur':'mealEnrico');
  assert.ok(gesture.source[0]+gesture.source[2]<=images[gesture.id].width);
 }
});
check('Natsumi care follows the authored Naru directions and then settles',()=>{const g=new Game(undefined,true);go(g,'osaka-sushi');tick(g,10);assert.equal(g.activity.care,0);g.activate('sushi');finish(g);assert.ok(g.activity.care>0);assert.ok(g.snapshot().script.directionLedger.some(d=>d.action==='care'&&d.status==='enacted'));tick(g,7);assert.equal(g.activity.care,0);});
check('Osaka exposes exactly one dinner point and retired child/translator aliases do nothing',()=>{const g=new Game();go(g,'osaka-sushi');assert.deepEqual(Array.from(g.location.interactions.map(i=>i.id)),['sushi']);for(const id of ['naru','translate']){g.activate(id);assert.equal(g.state.sequence,'');}g.activate('sushi');assert.equal(g.line.text,g.content.dialogues.sushi.lines[0].text);});
check('Dinner completes ordered translator and care beats without adding a collectible',()=>{const g=new Game();go(g,'osaka-sushi');g.activate('sushi');finish(g);assert.deepEqual(Array.from(g.progress.memories),[]);assert.ok(g.progress.scenes['osaka-sushi'].scriptSections.includes('sushi'));assert.ok(g.snapshot().script.directionLedger.some(d=>d.action==='phone'));});
check('Closing Journey after dinner preserves fixed seating',()=>{const g=new Game();go(g,'osaka-sushi');g.activate('sushi');finish(g);g.openJourney();g.closeJourney();tick(g);assert.equal(g.state.stage,'together');assert.equal(g.state.player.pose,'sit');});
check('Dinner global next arrow works without completing its conversation',()=>{const g=new Game();go(g,'osaka-sushi');g.activate('@next');tick(g);assert.equal(g.location.id,'toya-lake');});
check('Canoe E remembers the lake instead of unexpectedly travelling',()=>{const g=new Game(undefined,true);go(g,'toya-lake');g.action();assert.equal(g.state.sequence,'view');assert.equal(g.location.id,'toya-lake');});
check('Alternating canoe strokes move the craft while its invisible follower stays seated',()=>{const g=new Game(undefined,true);go(g,'toya-lake');const x=g.state.player.x,cx=g.state.companion.x;g.startActivity();g.keyDown('a');g.keyUp('a');tick(g,.2);g.keyDown('l');g.keyUp('l');tick(g,.4);assert.ok(g.state.player.x>x);assert.equal(g.state.companion.x,cx);assert.ok(g.timing.snapshot().flow>0);});
check('A animates Enrico right paddle and L animates Nur left paddle in the complete canoe artwork',()=>{
 for(const key of ['a','l']){
  const g=new Game(undefined,true);go(g,'toya-lake');g.startActivity();g.keyDown(key);g.keyUp(key);tick(g,.15);
  const paddle={id:'paddle'},boat={id:'canoe',width:1000,height:500},draws=[],stack=[];let pose={x:0,angle:0};
  const c={save(){stack.push({...pose});},restore(){pose=stack.pop();},translate(x){pose.x+=x;},scale(){},rotate(angle){pose.angle+=angle;},
   beginPath(){},ellipse(){},stroke(){},moveTo(){},lineTo(){},quadraticCurveTo(){},fill(){},fillRect(){},
   createRadialGradient(){return {addColorStop(){}};},
   drawImage(image){if(image===paddle)draws.push({...pose});}};
  new JapanStage(c,{canoe:boat,paddle},g).render();assert.equal(draws.length,2);
  const left=draws[0],right=draws[1];assert.ok(left.x<right.x);
  if(key==='a')assert.ok(right.angle>left.angle+.04,'Enrico is the right-hand occupant');
  else assert.ok(left.angle>right.angle+.04,'Nur is the left-hand occupant');
 }
});
check('Holding Shift or a paddle never repeats a physical stroke',()=>{const g=new Game(undefined,true);go(g,'toya-lake');const x=g.state.player.x;g.startActivity();g.keyDown('a');g.keyDown('shift');tick(g,6);assert.ok(g.timing.progress>0&&g.timing.progress<.04);assert.ok(g.state.player.x>x);assert.equal(g.timing.snapshot().canoe.streak,1);assert.equal(g.timing.score,100);});
check('The wasp encounter is triggered by its master direction rather than invented paddle progress',()=>{const g=new Game(undefined,true);go(g,'toya-lake');g.startActivity();g.activityAction('assist');tick(g,12);assert.equal(g.activity.beeTriggered,false);g.clearActivity();g.activate('view');finish(g);assert.ok(g.snapshot().script.directionLedger.some(d=>d.action==='wasp'&&d.status==='enacted'));assert.ok(g.activity.beeTriggered);});
check('The scripted wasp waits in practice and expires once the canoe moves',()=>{const g=new Game(undefined,true);go(g,'toya-lake');g.activate('view');finish(g);tick(g,4);assert.equal(g.scriptPresentation.effects.wasp,'in-use');g.activityAction('start');g.keyDown('a');g.keyUp('a');tick(g,5);assert.equal(g.activity.bees,0);assert.equal(g.state.mode,'world');assert.equal(g.timing.failed,false);});
check('Every assisted craft contact stays inside the clear water area',()=>{const g=new Game(undefined,true);go(g,'toya-lake');g.startActivity();g.activityAction('assist');for(let i=0;i<1600;i++){g.tick(20);assert.ok(g.nav.walkable(g.state.player));assert.ok(g.state.player.y>=568);}assert.equal(g.timing.phase,'complete');});
check('Journey pauses canoe motion and bee timers',()=>{const g=new Game(undefined,true);go(g,'toya-lake');g.activity.bees=5;g.keyDown('d');g.openJourney();const x=g.state.player.x;tick(g,4);assert.equal(g.state.player.x,x);assert.equal(g.activity.bees,5);});
check('Canoe global next arrow reaches the farm without a hidden target',()=>{const g=new Game();go(g,'toya-lake');g.activate('@next');tick(g);assert.equal(g.location.id,'toya-farm');});
check('Ice cream completes its distinct source section without collectible fragments',()=>{const g=new Game();go(g,'toya-farm');g.activate('icecream');finish(g);assert.deepEqual(Array.from(g.progress.memories),[]);assert.ok(g.progress.scenes['toya-farm'].scriptSections.includes('icecream'));});
check('Hanoi and Japan follow one forward/back route',()=>{const g=new Game();go(g,'tokyo-night');for(const id of ['osaka-sushi','toya-lake','toya-farm']){g.activate('@next');tick(g);assert.equal(g.location.id,id);}for(const id of ['toya-lake','osaka-sushi','tokyo-night']){g.activate('@previous');tick(g);assert.equal(g.location.id,id);}});
check('Japan script sections and old schema6 IDs survive reload without new awards',()=>{const s=mem({version:6,sceneId:'toya-farm',visited:['toya-farm'],memories:['future-memory','osaka-table-memory'],scenes:{'toya-farm':{completedConversation:false,observations:['future-observation']}}}),g=new Game(s);go(g,'toya-farm');g.activate('icecream');finish(g);g.persist();const resumed=new Game(s);assert.equal(resumed.location.id,'modena-2019');go(resumed,'toya-farm');assert.equal(resumed.location.id,'toya-farm');assert.ok(resumed.progress.scenes['toya-farm'].scriptSections.includes('icecream'));assert.ok(resumed.progress.scenes['toya-farm'].observations.includes('future-observation'));assert.deepEqual(Array.from(resumed.progress.memories),['future-memory','osaka-table-memory']);});
check('No family photograph or uploaded child image is distributed as a runtime asset',()=>{for(const path of Object.values(assets))assert.ok(!/Screenshot|IMG_|DSC_/.test(path));});
fs.mkdirSync('tests/results',{recursive:true});fs.writeFileSync('tests/results/japan-report.json',JSON.stringify({total:tests.length,passed:tests.filter(t=>t.pass).length,tests},null,2));if(tests.some(t=>!t.pass))process.exitCode=1;
