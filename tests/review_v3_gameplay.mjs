/** V4 acceptance uses only real keys/pointer events and the read-only snapshot.
 * Fixture saves seed isolated browser contexts; no runtime debug mutator drives play. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import { launchBrowser, openGame } from '../scripts/browser-tool.mjs';
import { bundle } from '../scripts/build-portable.mjs';
import { readMasterScriptSource } from '../scripts/script-source.mjs';
import { finishScript, playMemories, visitJourney } from './story-driver.mjs';

const url=new URL(process.env.NE_URL??'http://127.0.0.1:5173/');url.searchParams.delete('review');
const phase=process.env.NE_V3_PHASE??(process.env.NE_HOST_KIND==='portable'?'portable':url.port==='4173'?'production':'developer');
const output=process.env.NE_V3_OUTPUT??`tests/results/v4/${phase}/${process.argv[2]??'gameplay'}`;
const scope=process.env.NE_V3_SCOPE?.split(',')??process.argv.slice(2);
const run=kind=>scope.length===0||scope.includes(kind)||(kind!=='story'&&scope.includes('activities'));
const {journeyStops}=vm.runInNewContext(bundle('src/content/journey.ts'));
const {sceneList,assets:runtimeAssets}=vm.runInNewContext(bundle('src/content/scenes.ts'));
const {ACTIVITY_UI}=vm.runInNewContext(bundle('src/ui/ActivityInterface.ts'));
const {document:master,sourceHash}=readMasterScriptSource();
const artifactBytes=url.protocol==='file:'?await fs.readFile(fileURLToPath(url)):null;
const artifact=artifactBytes?{bytes:artifactBytes.length,sha256:crypto.createHash('sha256').update(artifactBytes).digest('hex')}:undefined;
await fs.mkdir(output,{recursive:true});
const browser=await launchBrowser();
const context=await browser.newContext({viewport:{width:1672,height:941},deviceScaleFactor:1});
// Freeze this acceptance page's loaded Vite modules if another task saves a file.
// The game itself has no WebSocket; production/portable behavior is unchanged.
await context.routeWebSocket('**',socket=>{socket.onMessage(()=>{});});
await context.addInitScript(assetPaths=>{
 const imageIds=new WeakMap();
 window.__v3AssetDraws={};
 const assetId=image=>{
  if(imageIds.has(image))return imageIds.get(image);
  const src=image.src;
  const id=typeof src==='string'?Object.entries(assetPaths).find(([key,file])=>src.endsWith('/'+file)||src===window.NE_ASSETS?.[key])?.[0]:undefined;
  imageIds.set(image,id);return id;
 };
 const clear=CanvasRenderingContext2D.prototype.clearRect,draw=CanvasRenderingContext2D.prototype.drawImage,fill=CanvasRenderingContext2D.prototype.fillText;
 CanvasRenderingContext2D.prototype.fillText=function(text,...args){
  if(this.canvas===window.__v3Surface&&/^202[456]$/.test(text))window.__v3PaintedYear=String(text);
  return fill.call(this,text,...args);
 };
 CanvasRenderingContext2D.prototype.clearRect=function(...args){
  // Phaser may also clear a 1672x941 display canvas. Only the game
  // surface draws the actual scene assets. Keep that surface across fades.
  if(this.canvas===window.__v3Surface){
   window.__v3DrawScene=window.__NE__?.snapshot().scene;
   window.__v3PaintedYear=undefined;
   window.__v3Illustration=undefined;
  }
  return clear.apply(this,args);
 };
 CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
  if(!window.__v3Surface && this.canvas.width===1672 && this.canvas.height===941 && assetId(image)){
   window.__v3Surface=this.canvas;
   window.__v3DrawScene=window.__NE__?.snapshot().scene;
  }
  if(this.canvas===window.__v3Surface){
   const id=assetId(image);
   if(id){
    const record=window.__v3AssetDraws[id]??={count:0,scenes:[],sourceRects:[]};record.count++;
    if(window.__v3DrawScene&&!record.scenes.includes(window.__v3DrawScene))record.scenes.push(window.__v3DrawScene);
    const rect=JSON.stringify(args.length===8?args.slice(0,4):[0,0,image.width,image.height]);
    if(!record.sourceRects.includes(rect))record.sourceRects.push(rect);
    if(assetPaths[id].includes('assets/memories/')){
     window.__v3Illustration={id,source:JSON.parse(rect),width:image.width,height:image.height,
      destination:args.length===8?args.slice(4):args};
    }
   }
  }
  return draw.call(this,image,...args);
 };
},runtimeAssets);
const checks=[],errors=[],captures=[],recordings=[],speech=[],visits=[],memories=[],runtimeAssetDraws={};
let currentPage,fatal;
const state=page=>page.evaluate(()=>window.__NE__.snapshot());
function check(name,condition){checks.push({name,pass:!!condition});console.log((condition?'PASS ':'FAIL ')+name);assert.ok(condition,name);}
async function pageFor(sceneId,flowIndex=journeyStops.find(s=>s.sceneId===sceneId).flowIndex){
 const page=await context.newPage();currentPage=page;
 page.on('pageerror',error=>errors.push(String(error)));
 page.on('response',response=>{if(response.status()>=400)errors.push(`${response.status()} ${response.url()}`);});
 if(sceneId!=='modena-2019')await page.addInitScript(fixture=>{
  if(!sessionStorage.getItem('ne-v3-seeded')){
   localStorage.setItem('ne.v06',JSON.stringify(fixture));
   sessionStorage.setItem('ne-v3-seeded','yes');
  }
 },{version:6,sceneId,storyFlowIndex:flowIndex,visited:[sceneId],memories:['modena-evenings','future-stable-id'],
  scenes:{[sceneId]:{completedConversation:false,observations:['future-observation']}},activityBests:{surf:13}});
 await openGame(page, url.href);
 await page.waitForFunction(()=>window.__NE__||document.querySelector('#loading')?.textContent?.startsWith('Unable to start:'),null,{timeout:60000});
 await page.bringToFront();
 assert.equal((await state(page))?.scene,'modena-2019',await page.locator('#loading').textContent());
 if(sceneId==='modena-2019') {
  await page.getByRole('button',{name:'New Game',exact:true}).click();
  // A combined activities + story run has an earlier fixture in this
  // isolated context. Follow the same confirmation a player sees.
  const confirm=page.getByRole('button',{name:'Start over',exact:true});
  if(await confirm.isVisible())await confirm.click();
  await page.waitForFunction(()=>window.__NE__.snapshot().mode!=='title'&&!window.__NE__.snapshot().transitioning);
 }else await visitJourney(page,sceneId,flowIndex);
 return page;
}
async function capture(page,name){
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 const saved=await page.evaluate(()=>{
  const canvas=window.__v3Surface,snapshot=window.__NE__.snapshot();
  if(!canvas)throw Error('The actual 2D game surface has not painted.');
  const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data,colors=new Set();
  for(let i=0;i<data.length;i+=1600)colors.add(`${data[i]},${data[i+1]},${data[i+2]}`);
  if(!snapshot.interlude&&!snapshot.transitioning&&!snapshot.scriptPresentation.passage&&colors.size<8)throw Error(`Canvas capture lacks painted scene detail: ${colors.size} colors.`);
  return {png:canvas.toDataURL('image/png').split(',')[1],snapshot,colors:colors.size};
 });
 await fs.writeFile(`${output}/${name}.png`,Buffer.from(saved.png,'base64'));captures.push({name,snapshot:saved.snapshot});
}
async function captureMemory(page,id,s){
 await capture(page,'memory-'+id);
 const {draw,year,corners}=await page.evaluate(()=>{
  const c=window.__v3Surface.getContext('2d');
  return {draw:window.__v3Illustration,year:window.__v3PaintedYear,
   corners:[[3,3],[1668,937]].flatMap(([x,y])=>[...c.getImageData(x,y,1,1).data.slice(0,3)])};
 });
 assert.equal(draw?.id,id);
 // The party print trims the empty wall at the right edge.
 const width=id==='vonder-group'?Math.round(draw.width*.965):draw.width;
 assert.deepEqual(draw.source,[0,0,width,draw.height]);
 const [x,y,w,h]=draw.destination;
 check(id+': the print is centred over the dimmed scene without stretching',
  x>0&&y>0&&x+w<1672&&y+h<941&&Math.abs(x+w/2-836)<=1&&Math.abs(w/h-width/draw.height)<.004&&Math.max(...corners)<36);
 check(id+': only Osaka paints its year',year===(id.startsWith('osaka-')?id.slice(-4):undefined));
 memories.push({id,scene:s.scene,flowIndex:s.storyFlowIndex,year,draw});
}
async function recordStart(page,key='__v3Capture'){
 await page.evaluate(async key=>{
  const surface=window.__v3Surface, movie=document.createElement('canvas');
  movie.width=surface.width;movie.height=surface.height;
  const context=movie.getContext('2d'),copy=()=>context.drawImage(surface,0,0);
  const chunks=[],recorder=new MediaRecorder(movie.captureStream(30),{mimeType:'video/webm',videoBitsPerSecond:1800000});
  const started=new Promise(resolve=>{recorder.onstart=resolve;});
  // Sample the painted frame without forcing the runtime to repaint an idle canvas.
  window[key]={recorder,timer:setInterval(copy,1000/30),ready:new Promise(resolve=>{
   recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data);};
   recorder.onstop=()=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(new Blob(chunks,{type:'video/webm'}));};
  })};recorder.start();await started;copy();
 },key);
}
async function recordEnd(page,name,key='__v3Capture'){
 const bytes=Buffer.from(await page.evaluate(key=>{
  const {recorder,timer,ready}=window[key];clearInterval(timer);recorder.stop();return ready;
 },key),'base64');
 await fs.writeFile(`${output}/${name}.webm`,bytes);
 const review=await context.newPage();
 const strip=await review.evaluate(async base64=>{
  const video=document.createElement('video');video.muted=true;video.src='data:video/webm;base64,'+base64;
  await new Promise((resolve,reject)=>{video.onloadedmetadata=resolve;video.onerror=reject;});
  if(!Number.isFinite(video.duration)){video.currentTime=1e10;await new Promise(resolve=>video.onseeked=resolve);}
  const canvas=document.createElement('canvas');canvas.width=1338;canvas.height=800;const c=canvas.getContext('2d');
  c.fillStyle='#252023';c.fillRect(0,0,1338,800);
  for(const [index,fraction]of[.08,.35,.64,.92].entries()){
   const time=Math.max(.01,Math.min(video.duration-.03,video.duration*fraction));video.currentTime=time;
   await new Promise(resolve=>video.onseeked=resolve);const x=index%2*669,y=Math.floor(index/2)*400;
   c.drawImage(video,x,y,669,376);c.font='17px Segoe UI';c.fillStyle='#f8f1e7';c.fillText(`${time.toFixed(2)}s / actual recording`,x+12,y+394);
  }
  return {png:canvas.toDataURL('image/png').split(',')[1],duration:video.duration,width:video.videoWidth,height:video.videoHeight};
 },bytes.toString('base64'));
 await fs.writeFile(`${output}/${name}-filmstrip.png`,Buffer.from(strip.png,'base64'));
 check(`${name}: actual canvas motion recording saved`,bytes.length>0&&strip.width===1672&&strip.height===941&&Number.isFinite(strip.duration)&&strip.duration>0);
 recordings.push({name,bytes:bytes.length,duration:strip.duration});await review.close();await page.bringToFront();
}
async function platformerPage() {
 const page=await pageFor('vonder-apartment');
 if((await state(page)).script.entering)await finishScript(page);
 const action=(await state(page)).interactions.find(item=>item.id==='games'&&item.enabled);
 assert.ok(action?.label,'The TV is available through the room choice');
 await recordStart(page);
 await page.mouse.click(action.marker.x,action.marker.y);
 await page.waitForFunction(id=>window.__NE__.snapshot().script.currentSectionId===id,action.sequence);
 await finishScript(page);
 await page.waitForFunction(()=>window.__NE__.snapshot().platformer?.phase==='practice');
 await capture(page,'platformer-ready');
 return page;
}
async function held(page,key,ms){await page.keyboard.down(key);await page.waitForTimeout(ms);await page.keyboard.up(key);}
async function waitActivity(page,predicate,timeout=10000){await page.waitForFunction(predicate,undefined,{timeout,polling:'raf'});}

async function standInRange(page,index,left,right,min,max,surfaceY){
 const player=async()=>(await state(page)).platformer.players[index];
 // Release and settle after each short input. The boost and takeoff depend
 // on where both players stand, including under a slow portable redraw.
 for(let attempt=0;attempt<32;attempt++){
  const p=await player();
  assert.ok(p.grounded&&p.y===surfaceY,'Player is on the expected surface');
  if(p.x>=min&&p.x<=max)return;
  const gap=p.x<min?min-p.x:p.x-max;
  await page.keyboard.press(p.x<min?right:left,{delay:gap>40?145:50});
  await page.waitForFunction(i=>window.__NE__.snapshot().platformer.players[i].vx===0,index);
 }
 throw Error(`Could not settle player ${index} between ${min} and ${max}`);
}
async function jumpFromLedge(page,index,left,right,jump){
 await standInRange(page,index,left,right,603,627,385);
 await page.keyboard.down(right);
 await page.keyboard.press(jump);
}

async function finishPlatformer(page) {
 const completed=await state(page);
 check('Both players reached the door',completed.platformer.phase==='complete'&&completed.platformer.players.every(p=>p.atExit));
 await capture(page,'platformer-complete');
 await waitActivity(page,()=>{const s=window.__NE__.snapshot();return !s.transitioning&&!s.platformer;});
 const room=await state(page);
 check('Victory returns to the same Vonder visit',room.scene===completed.scene&&room.storyFlowIndex===completed.storyFlowIndex&&room.couchReturnMs!==null);
 await waitActivity(page,()=>window.__NE__.snapshot().couchReturnMs>=420);
 await capture(page,'vonder-high-five');
 await waitActivity(page,()=>window.__NE__.snapshot().couchReturnMs>=1500);
 await capture(page,'vonder-standing-up');
 await waitActivity(page,()=>window.__NE__.snapshot().couchReturnMs>=2200);
 await capture(page,'vonder-leaving-sofa');
 await waitActivity(page,()=>window.__NE__.snapshot().couchReturnMs===null);
 const floor=await state(page);
 check('Both walk from the sofa to their own floor positions',floor.player.x<650&&floor.companion.x<680&&floor.player.y>745&&floor.companion.y>745&&floor.walkDistance>150);
 await capture(page,'platformer-returned-room');
 await held(page,'a',150);
 const walking=await state(page);
 check('Walking resumes from the end of the celebration',walking.player.x<floor.player.x&&walking.walkDistance>floor.walkDistance);
 await recordEnd(page,'vonder-victory','__vonderVictory');
 await recordEnd(page,'platformer');
 check('The completed TV interaction is consumed',!walking.interactions.some(item=>item.id==='games'));
 await collectAssetTrace(page);
 await openGame(page);await page.waitForFunction(()=>!!window.__NE__);
 check('Reload opens the title',(await state(page)).mode==='title');
 await page.getByRole('button',{name:'Continue',exact:true}).click();
 await page.waitForFunction(()=>window.__NE__.snapshot().mode!=='title'&&!window.__NE__.snapshot().transitioning);
 const restored=await state(page);
 check('Continue restarts Vonder from the kitchen',restored.scene===room.scene&&restored.storyFlowIndex===room.storyFlowIndex&&restored.sequence==='home-routine');
 check('The TV game is available again after the opening',(await finishScript(page)).interactions.some(item=>item.id==='games'));
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ne.v06')));
 check('Continue retains both memories and the previous surf record',saved.version===6&&saved.memories.includes('future-stable-id')&&saved.memories.includes('modena-evenings')&&saved.activityBests.surf===13);
 await page.close();
}

try{
 if(run('canoe')){
  const page=await pageFor('toya-lake');
  const button=(await state(page)).interactions.find(item=>item.id==='view');
  await recordStart(page);await page.mouse.click(button.marker.x,button.marker.y);
  await waitActivity(page,()=>!!window.__NE__.snapshot().scriptPresentation.canoe);
  const first=await state(page);
  for(const key of ['a','l','a','a']){
   await page.keyboard.press(key);await page.waitForTimeout(205);
  }
  const strokes=await state(page);
  check('Both seats paddle, including successive solo strokes, while the line stays open',
   strokes.scriptPresentation.canoe.strokes.nur>0&&strokes.scriptPresentation.canoe.strokes.enrico>0&&strokes.player.x>first.player.x&&strokes.line===first.line);
  await capture(page,'canoe-paddling');
  await page.keyboard.press('e');
  await waitActivity(page,()=>window.__NE__.snapshot().script.currentLine?.text==='VESPAAAHHH!');
  await page.waitForTimeout(240);await page.keyboard.press('l');await capture(page,'canoe-wasp');
  const wasp=await state(page);
  check('The wasp speeds up their strokes on the authored shout',wasp.scriptPresentation.canoe.frantic&&wasp.scriptPresentation.effects.wasp==='in-use');
  while((await state(page)).script.currentLine){
   await page.waitForTimeout(320);await page.keyboard.press('e');
   await page.keyboard.press('a');await page.keyboard.press('l');
  }
  await waitActivity(page,()=>window.__NE__.snapshot().mode==='world',18000);
  check('Toya lands at the right with its section saved',(await state(page)).player.x>first.player.x+500&&(await state(page)).script.completedSectionIds.includes('view'));
  await capture(page,'canoe-landed');await recordEnd(page,'canoe');
  await collectAssetTrace(page);await page.close();
 }
 for(const kind of ['surf','windsurf']){
  if(!run(kind))continue;
  const page=await pageFor('tenerife-coast'), s=await finishScript(page);
  const button=s.interactions.find(item=>item.id===kind+'-marker');
  await recordStart(page);await page.mouse.click(button.marker.x,button.marker.y);
  await page.waitForFunction(kind=>window.__NE__.snapshot().coast.phase===kind,kind);
  const water=await state(page);
  await page.waitForFunction(()=>window.__NE__.snapshot().coast.elapsed>=1.55);
  await capture(page,kind+'-glide');
  await waitActivity(page,()=>window.__NE__.snapshot().coast.phase==='beach');
  await page.waitForTimeout(400);
  const landed=await state(page);
  check(kind+' returns on its own to the same grounded walkers and leaves the other marker available',
   landed.mode==='world'&&landed.player.x===water.player.x&&landed.player.y===water.player.y
   &&landed.script.completedSectionIds.includes(kind)&&landed.interactions.some(item=>item.id===(kind==='surf'?'windsurf-marker':'surf-marker')));
  await capture(page,kind+'-returned');await recordEnd(page,kind);await collectAssetTrace(page);await page.close();
 }
 // Platformer: head boost, switch, real lift and two separate exit arrivals.
 if(run('platformer')){
  const page=await platformerPage();
  const start=ACTIVITY_UI.start;
  await page.mouse.click(start.x+start.w/2,start.y+start.h/2);
  check('platformer: the visible Start button begins the run',(await state(page)).platformer.phase==='running');
  await standInRange(page,1,'ArrowLeft','ArrowRight',335,355,500);
  const partnerX=(await state(page)).platformer.players[1].x;
  await standInRange(page,0,'a','d',partnerX-10,partnerX+10,500);
  await page.keyboard.press('w');
  await waitActivity(page,()=>window.__NE__.snapshot().platformer.players[0].standingOn===1,4000);
  check('platformer: Nur physically stands on Enrico to reach the raised platform',(await state(page)).platformer.players[0].standingOn===1);
  await capture(page,'platformer-head-boost');
  await page.keyboard.down('d');await page.keyboard.press('w');await waitActivity(page,()=>window.__NE__.snapshot().platformer.switch.active,5000);await page.keyboard.up('d');
  await waitActivity(page,()=>window.__NE__.snapshot().platformer.lift===385,4000);
  check('platformer: upper switch raises the partner on the lift',(await state(page)).platformer.players[1].y===385);
  await capture(page,'platformer-lift');
  await jumpFromLedge(page,0,'a','d','w');
  await waitActivity(page,()=>window.__NE__.snapshot().platformer.players[0].atExit,8000);await page.keyboard.up('d');
  check('platformer: one exit arrival does not finish the cooperative level',(await state(page)).platformer.phase==='running');
  await page.keyboard.down('ArrowRight');await page.keyboard.press('ArrowUp');
  await waitActivity(page,()=>{const p=window.__NE__.snapshot().platformer.players[1];return p.x>492&&p.grounded&&p.y===385;},8000);
  await page.keyboard.up('ArrowRight');
  await waitActivity(page,()=>window.__NE__.snapshot().platformer.players[1].vx===0);
  await recordStart(page,'__vonderVictory');
  await jumpFromLedge(page,1,'ArrowLeft','ArrowRight','ArrowUp');
  await waitActivity(page,()=>window.__NE__.snapshot().platformer.phase==='complete',8000);await page.keyboard.up('ArrowRight');
  await finishPlatformer(page);
 }
 if(run('climb')){
  const page = await pageFor('castle-top-rope');
  await finishScript(page);
  const marker = (await state(page)).interactions.find(item => item.id === 'climb' && item.enabled);
  check('Castle offers the ascent after the entry conversation', !!marker);
  // Sample the painted side panels outside the ropes, actors and interface.
  // A camera move or a replacement close-up changes these pixels immediately.
  const wallEdges = () => page.evaluate(() => {
    const ctx = window.__v3Surface.getContext('2d');
    return [115, 1530].map(x => Array.from(ctx.getImageData(x, 355, 4, 4).data));
  });
  const roomEdges = await wallEdges();
  await recordStart(page);
  await page.mouse.click(marker.marker.x, marker.marker.y);
  await page.waitForFunction(()=>window.__NE__.snapshot().climbElapsedMs !== null);
  await page.waitForFunction(()=>window.__NE__.snapshot().climbElapsedMs >= 520);
  await capture(page,'castle-prepare');
  await page.waitForFunction(()=>window.__NE__.snapshot().climbElapsedMs >= 3000);
  await capture(page,'castle-ascent');
  check('Both painted side walls keep their original framing during the ascent',
    JSON.stringify(await wallEdges()) === JSON.stringify(roomEdges));
  await page.waitForFunction(()=>window.__NE__.snapshot().climbElapsedMs >= 5300);
  await capture(page,'castle-upper-wall');
  await page.waitForFunction(()=>{
   const s = window.__NE__.snapshot();
   return s.climbElapsedMs === null && s.activityDialogue && !s.transitioning;
  });
  const returned = await state(page);
  const ending = sceneList.find(scene => scene.location.id === 'castle-top-rope').script.activity_completion;
  check('Castle returns to the hall and plays the authored Enrico line once',
    returned.scene === 'castle-top-rope' && returned.mode === 'dialogue' &&
    returned.activityDialogue.speaker === ending.dialogue.speaker && returned.activityDialogue.text === ending.dialogue.text);
  await page.waitForFunction(()=>{ const s=window.__NE__.snapshot(); return s.revealed >= s.activityDialogue.text.length; });
  await capture(page,'castle-dialogue');
  await recordEnd(page,'castle');
  await collectAssetTrace(page);
  await openGame(page);
  await page.getByRole('button',{name:'Continue',exact:true}).click();
  await page.waitForFunction(()=>{const s=window.__NE__.snapshot();return s.sequence==='yingruo' && !s.transitioning;});
  check('Continue opens the hall with Yingruo', !(await state(page)).activityDialogue);
  const restarted=await finishScript(page);
  check('The climb is available again after the opening',
    restarted.interactions.some(item => item.id === 'climb') && restarted.mode === 'world');
  await page.close();
 }
 // Exercise both the leader and follower on the real floor. Rest must come
 // from the same atlas as the stride, even in the middle of the party.
 if(scope.includes('gait')){
  for(const [scene,suffix] of [['vonder-common',''],['wembley-olympic-way','-city'],['castle-top-rope','-active']]){
   const page=await pageFor(scene);
   await finishScript(page);
   const idle=()=>page.waitForFunction(()=>{
    const {player,companion}=window.__NE__.snapshot();
    return player.pose==='idle'&&companion.pose==='idle';
   });
   await idle();
   await capture(page,scene+'-rest');
   await recordStart(page);
   await page.waitForTimeout(380);
   await page.evaluate(()=>{window.__v3AssetDraws={};});
   for(const direction of ['ArrowRight','ArrowLeft']){
    await page.keyboard.down(direction);
    await page.waitForFunction(()=>window.__NE__.snapshot().player.pose==='walk');
    await page.waitForTimeout(520);
    await capture(page,scene+'-'+direction);
    await page.keyboard.up(direction);
    await idle();
    await page.waitForTimeout(360);
   }
   await capture(page,scene+'-settled');
   await recordEnd(page,scene+'-gait');
   const trace=await page.evaluate(()=>window.__v3AssetDraws);
   for(const who of ['nur','enrico']){
    const frames=trace[who+suffix]?.sourceRects??[];
    check(scene+' uses the same '+who+' sheet for rest and stride',
      frames.includes('[0,0,352,512]')&&frames.some(rect=>JSON.parse(rect)[0]>0));
   }
   await collectAssetTrace(page);await page.close();
  }
 }
 // Use Journey, the three independent guest markers and Candice's forward-only line.
 if(scope.includes('party')){
  const page=await pageFor('vonder-common');
  const [birthday,...guests]=sceneList.find(s=>s.location.id==='vonder-common').script.sections;
  const chats=guests.filter(section=>section.trigger!=='exit'),group=guests.find(section=>section.trigger==='exit');
  const ids=birthday.beats[0].action_options.guests;
  const ensemble=s=>s.supporting.actors.filter(a=>a.visible).map(a=>a.id).sort();
  const first=await state(page);
  check('The birthday begins with only Paul behind the door',first.script.entering &&
   ensemble(first).join()===ids.filter(id=>id!=='paul').sort().join());
  if(phase==='developer')await recordStart(page);
  const markers=s=>s.interactions.filter(item=>item.kind==='chat'&&item.enabled);
  const remaining=new Set(chats.map(section=>section.id));
  check('Three independent chats, hidden for the opening',remaining.size===3&&!markers(first).length);
  // Speak to the friends out of script order. Candice waits for forward travel.
  for(const section of [birthday,...chats.slice().reverse()]){
   if(section!==birthday){
    const button=markers(await state(page)).find(item=>item.sequence===section.id);
    assert.ok(button&&button.marker.y<520);
    await page.mouse.click(button.marker.x,button.marker.y);
    await page.waitForFunction(id=>window.__NE__.snapshot().script.currentSectionId===id,section.id);
    remaining.delete(section.id);
   }
   for(const [index,beat] of section.beats.entries()){
    if(beat.type!=='dialogue')continue;
    await page.waitForFunction(index=>{
     const script=window.__NE__.snapshot().script;
     return script.currentLine && script.currentBeatIndex===index;
    },index);
    const s=await state(page);
    assert.equal(s.script.currentLine.speaker,beat.speaker);assert.equal(s.script.currentLine.text,beat.text);
    speech.push({section:section.id,speaker:beat.speaker,text:beat.text});
    assert.ok(!markers(s).length);
    if(section.id==='party-friends')assert.deepEqual(s.supporting.actors.filter(a=>a.expression==='speaking').map(a=>a.id),
     beat.speaker==='Jonathan'?['jonathan']:[]);
    // Let the line type out. A second press within the game's 180 ms
    // input guard can be ignored, especially in the faster packaged hosts.
    await page.waitForFunction(length=>window.__NE__.snapshot().revealed>=length,Array.from(beat.text).length);
    await page.waitForTimeout(phase==='developer'?780:260);
    if(section!==birthday||['Paul','Ollie'].includes(beat.speaker))await capture(page,section.id+'-'+beat.speaker+'-'+index);
    await page.keyboard.press('e');
   }
   await page.waitForFunction(()=>!window.__NE__.snapshot().script.currentSectionId);
   const party=await state(page);
   check(section.id+' has exactly 16 friends beside the two leads',ids.length===16&&ensemble(party).join()===[...ids].sort().join());
   check(section.id+' leaves the other chat points available',
    markers(party).map(p=>p.sequence).sort().join()===[...remaining].sort().join());
   await capture(page,section.id+'-room');
  }
  if(phase==='developer')await recordEnd(page,'party');
  await visitJourney(page,'tokyo-night');await visitJourney(page,'vonder-common');
  const arrival=await state(page);
  check('Journey repeats the birthday with Paul behind the door',arrival.script.entering && ensemble(arrival).join()===ensemble(first).join());
  const back=await finishScript(page);
  check('Paul rejoins the group after the introduction',ensemble(back).join()===[...ids].sort().join());
  check('Returning restores all three choices, without a dedicated photo button',
   markers(back).length===3&&!markers(back).some(p=>p.id==='photo'||p.sequence===group.id));
  await page.setViewportSize({width:860,height:540});
  await page.waitForFunction(()=>document.querySelector('canvas').getBoundingClientRect().width<=860);
  const canvas=page.locator('canvas'),box=await canvas.boundingBox();
  const clickMarker=p=>page.mouse.click(box.x+p.x*box.width/1672,box.y+p.y*box.height/941);
  await canvas.screenshot({path:output+'/chat-points-small.png'});
  await clickMarker(markers(back).find(p=>p.id==='siblings').marker);
  await page.waitForFunction(()=>window.__NE__.snapshot().script.currentLine?.speaker==='Sophie');
  check('The siblings can be approached first in a smaller window',(await state(page)).sequence==='party-siblings');
  await clickMarker(back.interactions.find(p=>p.id==='@next').marker);
  check('A premature departure cannot interrupt the current chat',(await state(page)).sequence==='party-siblings');
  await finishScript(page);
  await clickMarker(back.interactions.find(p=>p.id==='@next').marker);
  await page.waitForFunction(()=>window.__NE__.snapshot().script.currentLine?.speaker==='Candice');
  await page.waitForFunction(()=>{const s=window.__NE__.snapshot();return s.revealed>=s.script.currentLine.text.length;});
  await page.keyboard.press('e');
  await playMemories(page,group.beats.find(beat=>beat.action==='memory-photo'),captureMemory);
  await page.waitForFunction(()=>window.__NE__.snapshot().scene==='tokyo-night');
  check('The group picture leads to Concon House',(await state(page)).scene==='tokyo-night');
  await collectAssetTrace(page);await page.close();
 }
 // The complete authored route includes Vonder twice and three mapless interludes.
 if(run('story')){
  const page=await pageFor('modena-2019',0);
  const firstMemory=memories.length;
  for(let index=0;index<journeyStops.length;index++){
   const stop=journeyStops[index];await page.waitForFunction(flowIndex=>{const s=window.__NE__.snapshot();return s.storyFlowIndex===flowIndex&&!s.transitioning;},stop.flowIndex);
   const s=await state(page);visits.push({scene:s.scene,flowIndex:s.storyFlowIndex});
   check(`route ${index+1}: ${stop.sceneId} uses its exact authored visit`,s.scene===stop.sceneId&&s.script.sourceHash===sourceHash);
   await capture(page,`route-${String(index+1).padStart(2,'0')}-${stop.sceneId}`);
   const scene=sceneList.find(scene=>scene.location.id===stop.sceneId),flow=master.story_flow[stop.flowIndex];
   for(const sectionId of flow.sections){
    const section=scene.script.sections.find(section=>section.id===sectionId);
    if(section.trigger==='exit'&&scene.script.activity_completion?.kind==='climb'){
     const marker=(await state(page)).interactions.find(action=>action.id==='climb');
     assert.ok(marker?.enabled);
     await page.mouse.click(marker.marker.x,marker.marker.y);
     await page.waitForFunction(()=>!!window.__NE__.snapshot().activityDialogue);
     const line=(await state(page)).activityDialogue;
     assert.equal(line.text,scene.script.activity_completion.dialogue.text);
     assert.equal(line.speaker,scene.script.activity_completion.dialogue.speaker);
     speech.push({scene:stop.sceneId,activity:'climb',...line});
     await finishScript(page);
    }
    const before=await state(page),point=before.interactions.find(p=>p.enabled&&(section.trigger==='exit'?p.id==='@next':p.sequence===sectionId));
    const entering=section.trigger==='entry';
    const memory=section.beats.find(b=>b.action==='memory-photo');
    if(section.trigger==='exit')check(`${stop.sceneId}: only forward travel starts ${sectionId}`,
     before.mode==='world'&&point&&!before.interactions.some(p=>p.sequence===sectionId));
    if(entering){
     check(`${stop.sceneId}/${sectionId}: entry advances the scene without a trigger button`,before.script.entering&&before.script.currentSectionId===sectionId&&before.interactions.every(p=>p.id.startsWith("@")));
    }else if(!point){
     check(`${stop.sceneId}/${sectionId}: pending writing has no fallback interaction`,section.beats.every(b=>b.type==='direction')
      &&['wip','tbd'].includes(section.review_status));continue;
    }
    const movie=phase==='developer'&&(section.trigger==='exit'||['greet','weekend','phone','running','book','home','visit','dinner','home-routine','birthday','party-friends','sushi','night','barilla','water-intro','canal','unpack'].includes(sectionId));
    if(movie)await recordStart(page);
    if(!entering)await page.mouse.click(point.marker.x,point.marker.y);
    await page.waitForFunction(id=>{const s=window.__NE__.snapshot();return s.script.currentSectionId===id||s.script.completedSectionIds.includes(id);},sectionId,{timeout:30000});
    const heard=new Map(),eventFrames=new Set(),deadline=Date.now()+45000;
    while(Date.now()<deadline){
     const now=await state(page);
     // A short exit can already be drawing the destination when Playwright
     // gets its next frame. Confirm the outgoing section in its saved visit.
     const departed=now.storyFlowIndex!==stop.flowIndex;
     if(departed){
      assert.equal(section.trigger,'exit');
      assert.equal(now.storyFlowIndex,stop.flowIndex+1);
      assert.ok(await page.evaluate(([scene,id])=>JSON.parse(localStorage.getItem('ne.v06')).scenes[scene].scriptSections.includes(id),[stop.sceneId,sectionId]));
     }
     if(departed||now.script.currentSectionId!==sectionId&&now.script.completedSectionIds.includes(sectionId)){
      const expected=section.beats.filter(b=>b.type==='dialogue');
      check(`${stop.sceneId}/${sectionId}: all exact ordered V4 lines played`,heard.size===expected.length);
      check(`${stop.sceneId}/${sectionId}: section completes without gating the route`,departed||now.script.completedSectionIds.includes(sectionId));break;
     }
     const p=now.scriptPresentation;
     if(p.photo){
      assert.ok(memory,'Closing memories wait for the forward arrow');
      await playMemories(page,memory,captureMemory);
      continue;
     }
     const moment=p.reactionPortrait??(now.supporting.lastCue==='cover-ears'?'ears':p.pointing?'pointing':null)??(p.timelapse?.active?`timelapse-${p.timelapse.frame}`:p.sushiSteal?`sushi-${Math.min(2,Math.floor(p.sushiSteal.elapsedMs/800))}`:p.reading?'silent-reading':null);
     if(moment&&!eventFrames.has(moment)){
      eventFrames.add(moment);await capture(page,`${stop.sceneId}-${sectionId}-${moment}`);
     }
     if(p.passage?.kind==='montage'&&!eventFrames.has(p.tableau)&&p.passage.elapsedMs%1200>720){
      eventFrames.add(p.tableau);await capture(page,'modena-'+p.tableau);
     }
     if(stop.sceneId==='toya-lake') await page.keyboard.press(heard.size % 2 ? 'a' : 'l');
     const actual=now.script.currentLine;
     if(actual){
      assert.ok(!now.interactions.some(item=>item.id==='@next'&&item.enabled));
      const beat=section.beats[now.script.currentBeatIndex];assert.equal(beat.type,'dialogue');assert.equal(actual.text,beat.text);assert.equal(actual.speaker,beat.speaker);assert.equal(actual.delivery,beat.delivery);
      if (!heard.has(now.script.currentBeatIndex)) {
       heard.set(now.script.currentBeatIndex,actual);
       speech.push({scene:stop.sceneId,section:sectionId,beat:now.script.currentBeatIndex,...actual});
       if(now.revealed<Array.from(actual.text).length)await page.keyboard.press('e');
       await page.waitForTimeout(movie?490:225);
       if(now.rendering.dissolve>0)await page.waitForFunction(()=>window.__NE__.snapshot().rendering.dissolve===0);
       const key=['greet','depart','phone','home-routine','party-friends','night','water-intro','canal','unpack'].includes(sectionId)?'line':p.tableau??sectionId;
       if(key==='line'||!eventFrames.has(key)||actual.speaker==='Giulia'||actual.speaker==='Paul'||sectionId==='unpack'&&heard.size===section.beats.filter(b=>b.type==='dialogue').length){
        eventFrames.add(key);await capture(page,stop.sceneId+'-'+sectionId+'-'+key+'-'+heard.size);
       }
      }
      // A reveal can land just as the last glyph paints. Never pass a
      // second advance through to a newly enabled nearest world action.
      const current=await state(page);
      if(current.script.currentSectionId===sectionId&&current.script.currentBeatIndex===now.script.currentBeatIndex)
       await page.keyboard.press('e');
     }else await page.waitForTimeout(30);
    }
    check(`${stop.sceneId}/${sectionId}: source cursor settles`,(await state(page)).script.currentSectionId!==sectionId);
    if(sectionId==='home')check('Windsor: Nur reacts silently in the phone portrait slot',
     eventFrames.has('nurFacepalm')&&await page.evaluate(()=>window.__v3AssetDraws.nurFacepalm?.scenes.includes('windsor-town')));
    if((await state(page)).platformer){
     await page.keyboard.press('x');
     await page.waitForFunction(()=>{const s=window.__NE__.snapshot();return !s.platformer && !s.transitioning;});
    }
    if(sectionId==='book'){
     await page.waitForFunction(()=>window.__NE__.snapshot().scriptPresentation.readingPhase==='closing');
     await capture(page,'long-walk-book-closing');
     await page.waitForFunction(()=>window.__NE__.snapshot().interactions.some(item=>item.id==='@next'&&item.enabled));
     check('Enrico stands after reading without needing another tap',(await state(page)).player.pose==='idle');
    }
    if(movie&&section.trigger==='exit')await page.waitForFunction(()=>!window.__NE__.snapshot().transitioning);
    if(movie)await recordEnd(page,`story-${stop.sceneId}-${sectionId}`);
   }
   if(index===journeyStops.length-1)break;
   if(scene.script.sections.some(section=>flow.sections.includes(section.id)&&section.trigger==='exit'))continue;
   const next=master.story_flow[stop.flowIndex+1];
   if(next.type==='interlude'){
    const film=phase==='developer';
    if(film)await recordStart(page);
    await page.mouse.click(1608,500);
    await page.waitForFunction(()=>!!window.__NE__.snapshot().interlude);
    const heard=new Map(),interlude=master.interludes.find(i=>i.id===next.id),frames=new Set();
    const timeout=Date.now()+50000;
    while(Date.now()<timeout){
     const current=await state(page),call=current.interlude;
     if(!call||call.finished)break;
     assert.equal(call.id,interlude.id);
     if((call.action==='scenery'&&call.remainingMs<(call.broadcast?2450:1300)||call.display&&call.phoneOpacity===1)&&!frames.has(call.beatIndex)){
      frames.add(call.beatIndex);await capture(page,call.id+'-'+call.action+'-'+call.beatIndex);
     }
     if(call.line){
      const beat=interlude.beats[call.beatIndex];assert.equal(call.line.text,beat.text);assert.equal(call.line.speaker,beat.speaker);
      assert.equal(call.line.delivery,beat.delivery);
      if(!heard.has(call.beatIndex)){
       heard.set(call.beatIndex,call.line);speech.push({interlude:call.id,beat:call.beatIndex,...call.line});
       if(current.revealed<Array.from(beat.text).length)await page.keyboard.press('e');
       await page.waitForTimeout(film?700:245);
       await capture(page,call.id+'-line-'+call.beatIndex);
      }
      if((await state(page)).interlude?.beatIndex===call.beatIndex)await page.keyboard.press('e');
     }else await page.waitForTimeout(40);
    }
    check(next.id+' plays all authored lines',heard.size===interlude.beats.filter(b=>b.type==='dialogue').length);
    if(film)await recordEnd(page,'story-'+next.id);
   }else await page.mouse.click(1608,500);
  }
  const expectedMemories=[
   ['lake-garda-2019',0],
   ['windsor-drinks',1],['turin-switch',5],['wembley-stadium',7],
   ['vonder-kitchen',8],['vonder-group',9],['castle-friends',12],
   ['osaka-2024',14],['osaka-2025',14],['osaka-2026',14],
  ];
  assert.deepEqual(memories.slice(firstMemory).map(m=>[m.id,m.flowIndex]),expectedMemories);
  check('Each memory appeared once in its intended visit, with no repeat during Barilla',memories.length-firstMemory===expectedMemories.length);
  const expectedLines=master.story_flow.flatMap(step=>{
   if(step.type==='interlude')return master.interludes.find(item=>item.id===step.id).beats.filter(beat=>beat.type==='dialogue');
   const scene=master.acts.flatMap(act=>act.scenes).find(item=>item.runtime_id===step.runtime_id);
   const lines=step.sections.flatMap(id=>scene.sections.find(section=>section.id===id).beats.filter(beat=>beat.type==='dialogue'));
   if(scene.activity_completion?.dialogue)lines.push(scene.activity_completion.dialogue);
   return lines;
  });
  const spoken=({speaker,text,delivery})=>[speaker,text,delivery];
  assert.deepEqual(speech.map(spoken),expectedLines.map(spoken));
  check('All lines, including the Castle return and three interludes, are accounted for',speech.length===expectedLines.length);
  check('all 17 existing maps and all 18 authored scene visits are traversed',new Set(visits.map(v=>v.scene)).size===17&&visits.length===18);
  check('Vonder gaming and later Barilla remain two separate visits',visits.filter(v=>v.scene==='vonder-apartment').length===2);
  check('route never grants or replaces saved personal memories',(await state(page)).memories.join(',')==='');
  const completed=await page.evaluate(()=>JSON.parse(localStorage.getItem('ne.v06')).scenes['amsterdam-apartment']);
  check('The ending saves completion after the fade',completed.completedConversation&&completed.scriptSections.includes('unpack'));
  const card=await state(page);
  check('The closing card holds after the shared smile',card.scriptPresentation.passage?.title==='to a happy new life' && !card.interactions.length);
  await capture(page,'closing-title');
  await page.mouse.click(836,470);
  await page.waitForFunction(()=>!window.__NE__.snapshot().scriptPresentation.passage);
  for(const stop of journeyStops.slice(0,-1).reverse()){
   await page.mouse.click(64,500);
   await page.waitForFunction(index=>{
    const snapshot=window.__NE__.snapshot();
    return snapshot.storyFlowIndex===index&&!snapshot.transitioning;
   },stop.flowIndex);
   const back=await state(page);
   check(`previous arrow returns to ${stop.sceneId} without a memory`,back.scene===stop.sceneId&&!back.scriptPresentation.photo);
  }
  check('the first scene visibly disables its previous arrow',(await state(page)).interactions.some(action=>action.id==='@previous'&&!action.enabled));
  await collectAssetTrace(page);await page.close();
 }
 check('no page exceptions or missing assets',errors.length===0);
}catch(error){fatal=String(error.stack??error);console.error(fatal);if(currentPage&&!currentPage.isClosed()){
 try{await capture(currentPage,'failure');}catch{} }
}finally{
 await fs.writeFile(`${output}/report.json`,JSON.stringify({phase,scope,url:url.href,sourceHash,artifact,checks,errors,captures,recordings,speech,visits,memories,runtimeAssetDraws,fatal},null,2));
 await browser.close();
}
if(fatal||checks.some(c=>!c.pass)||errors.length)process.exitCode=1;

async function collectAssetTrace(page){
 const trace=await page.evaluate(()=>window.__v3AssetDraws??{});
 for(const [id,value]of Object.entries(trace)){
  const record=runtimeAssetDraws[id]??={count:0,scenes:[],sourceRects:[]};record.count+=value.count;
  record.scenes=[...new Set([...record.scenes,...value.scenes])];record.sourceRects=[...new Set([...record.sourceRects,...value.sourceRects])];
 }
}
