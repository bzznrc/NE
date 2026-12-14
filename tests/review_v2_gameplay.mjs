/** V2 acceptance uses only real keys/pointer events and the read-only snapshot.
 * Fixture saves seed isolated browser contexts; no runtime debug mutator drives play. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import { launchBrowser } from '../scripts/browser-tool.mjs';
import { bundle } from '../scripts/build-portable.mjs';
import { readMasterScriptSource } from '../scripts/script-source.mjs';
import { finishScript, visitJourney } from './story-driver.mjs';

const url=new URL(process.env.NE_URL??'http://127.0.0.1:5173/');url.searchParams.delete('review');
const phase=process.env.NE_V2_PHASE??(process.env.NE_HOST_KIND==='portable'?'portable':url.port==='4173'?'production':'developer');
const output=process.env.NE_V2_OUTPUT??`tests/results/v2/${phase}/gameplay`;
const scope=process.env.NE_V2_SCOPE?.split(',')??[];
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
 window.__v2AssetDraws={};
 const assetId=image=>{
  if(imageIds.has(image))return imageIds.get(image);
  const src=image.src;
  const id=typeof src==='string'?Object.entries(assetPaths).find(([key,file])=>src.endsWith('/'+file)||src===window.NE_ASSETS?.[key])?.[0]:undefined;
  imageIds.set(image,id);return id;
 };
 const clear=CanvasRenderingContext2D.prototype.clearRect,draw=CanvasRenderingContext2D.prototype.drawImage;
 CanvasRenderingContext2D.prototype.clearRect=function(...args){
  if(this.canvas.width===1672&&this.canvas.height===941){window.__v2Surface=this.canvas;window.__v2DrawScene=window.__NE__?.snapshot().scene;}
  return clear.apply(this,args);
 };
 CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
  if(this.canvas===window.__v2Surface){
   const id=assetId(image);
   if(id){
    const record=window.__v2AssetDraws[id]??={count:0,scenes:[],sourceRects:[]};record.count++;
    if(window.__v2DrawScene&&!record.scenes.includes(window.__v2DrawScene))record.scenes.push(window.__v2DrawScene);
    const rect=JSON.stringify(args.length===8?args.slice(0,4):[0,0,image.width,image.height]);
    if(!record.sourceRects.includes(rect))record.sourceRects.push(rect);
   }
  }
  return draw.call(this,image,...args);
 };
},runtimeAssets);
const checks=[],errors=[],captures=[],recordings=[],speech=[],visits=[],runtimeAssetDraws={};
let currentPage,fatal;
const state=page=>page.evaluate(()=>window.__NE__.snapshot());
function check(name,condition){checks.push({name,pass:!!condition});console.log((condition?'PASS ':'FAIL ')+name);assert.ok(condition,name);}
async function pageFor(sceneId,flowIndex=journeyStops.find(s=>s.sceneId===sceneId).flowIndex){
 const page=await context.newPage();currentPage=page;
 page.on('pageerror',error=>errors.push(String(error)));
 page.on('response',response=>{if(response.status()>=400)errors.push(`${response.status()} ${response.url()}`);});
 await page.addInitScript(fixture=>{
  if(!sessionStorage.getItem('ne-v2-seeded')){
   localStorage.removeItem('ne.v06');localStorage.setItem('no-expiration-date.v06',JSON.stringify(fixture));
   sessionStorage.setItem('ne-v2-seeded','yes');
  }
 },{version:6,sceneId,storyFlowIndex:flowIndex,visited:[sceneId],memories:['legacy-personal-memory','future-stable-id'],
  scenes:{[sceneId]:{completedConversation:false,observations:['future-observation']}},activityBests:{surf:13}});
 await page.goto(url.href);
 await page.waitForFunction(()=>window.__NE__||document.querySelector('#loading')?.textContent?.startsWith('Unable to start:'),null,{timeout:60000});
 await page.bringToFront();
 assert.equal((await state(page))?.scene,'modena-2019',await page.locator('#loading').textContent());
 await visitJourney(page,sceneId,flowIndex);
 return page;
}
async function capture(page,name){
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 const saved=await page.evaluate(()=>{
  const canvas=window.__v2Surface,snapshot=window.__NE__.snapshot();
  if(!canvas)throw Error('The actual 2D game surface has not painted.');
  const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data,colors=new Set();
  for(let i=0;i<data.length;i+=1600)colors.add(`${data[i]},${data[i+1]},${data[i+2]}`);
  if(!snapshot.interlude&&colors.size<8)throw Error(`Canvas capture lacks painted scene detail: ${colors.size} colors.`);
  return {png:canvas.toDataURL('image/png').split(',')[1],snapshot,colors:colors.size};
 });
 await fs.writeFile(`${output}/${name}.png`,Buffer.from(saved.png,'base64'));captures.push({name,snapshot:saved.snapshot});
}
async function recordStart(page,key='__v2Capture'){
 await page.evaluate(async key=>{
  const surface=window.__v2Surface, movie=document.createElement('canvas');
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
async function recordEnd(page,name,key='__v2Capture'){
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
 await page.reload();await page.waitForFunction(()=>!!window.__NE__);
 check('Reload opens the title',(await state(page)).mode==='title');
 await page.getByRole('button',{name:'Continue',exact:true}).click();
 await page.waitForFunction(()=>window.__NE__.snapshot().mode!=='title'&&!window.__NE__.snapshot().transitioning);
 const restored=await state(page);
 check('Continue restores the visit and the completed interaction',restored.scene===room.scene&&restored.storyFlowIndex===room.storyFlowIndex&&!restored.interactions.some(item=>item.id==='games'));
 const saved=await page.evaluate(()=>({canonical:JSON.parse(localStorage.getItem('ne.v06')),legacy:localStorage.getItem('no-expiration-date.v06')}));
 check('Legacy backup, both personal memories and historical records survive',saved.canonical.version===6&&!!saved.legacy&&saved.canonical.memories.includes('future-stable-id')&&saved.canonical.memories.includes('legacy-personal-memory')&&saved.canonical.activityBests.surf===13);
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
  const page=await pageFor('tenerife-coast'), s=await state(page);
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
    const ctx = window.__v2Surface.getContext('2d');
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
  await page.reload();
  await page.getByRole('button',{name:'Continue',exact:true}).click();
  await page.waitForFunction(()=>{const s=window.__NE__.snapshot();return s.activityDialogue && !s.transitioning;});
  check('Continue restores the unread Castle return line', (await state(page)).activityDialogue.text===ending.dialogue.text);
  await finishScript(page);
  check('Castle hall remains explorable after the ascent',
    !(await state(page)).interactions.some(item => item.id === 'climb') && (await state(page)).mode === 'world');
  await page.close();
 }
 // The complete authored route includes Vonder twice and the mapless Uniqlo call.
 if(run('story')){
  const page=await pageFor('modena-2019',0);
  for(let index=0;index<journeyStops.length;index++){
   const stop=journeyStops[index];await page.waitForFunction(flowIndex=>{const s=window.__NE__.snapshot();return s.storyFlowIndex===flowIndex&&!s.transitioning;},stop.flowIndex);
   const s=await state(page);visits.push({scene:s.scene,flowIndex:s.storyFlowIndex});
   check(`route ${index+1}: ${stop.sceneId} uses its exact authored visit`,s.scene===stop.sceneId&&s.script.sourceHash===sourceHash&&!s.reviewMode);
   await capture(page,`route-${String(index+1).padStart(2,'0')}-${stop.sceneId}`);
   const scene=sceneList.find(scene=>scene.location.id===stop.sceneId),flow=master.story_flow[stop.flowIndex];
   for(const sectionId of flow.sections){
    const section=scene.script.sections.find(section=>section.id===sectionId);
    const before=await state(page),point=before.interactions.find(p=>p.sequence===sectionId&&p.enabled);
    const entering=section.trigger==='entry';
    if(entering){
     check(`${stop.sceneId}/${sectionId}: entry advances the scene without a trigger button`,before.script.entering&&before.script.currentSectionId===sectionId&&before.interactions.length===2);
    }else if(!point){
     check(`${stop.sceneId}/${sectionId}: pending writing/photo has no fallback interaction`,section.beats.every(b=>b.type==='direction')
      &&(['wip','tbd'].includes(section.review_status)||section.beats.some(b=>b.action==='memory-photo')));continue;
    }
    const movie=['adulting','book','visit','carbonara-heat','birthday','sushi','yingruo','flora'].includes(sectionId);
    if(movie)await recordStart(page);
    if(!entering)await page.mouse.click(point.marker.x,point.marker.y);
    await page.waitForFunction(id=>{const s=window.__NE__.snapshot();return s.script.currentSectionId===id||s.script.completedSectionIds.includes(id);},sectionId,{timeout:30000});
    const heard=new Map(),eventFrames=new Set(),deadline=Date.now()+45000;
    while(Date.now()<deadline){
     const now=await state(page);
     if(now.script.currentSectionId!==sectionId&&now.script.completedSectionIds.includes(sectionId)){
      const expected=section.beats.filter(b=>b.type==='dialogue');
      check(`${stop.sceneId}/${sectionId}: all exact ordered V2 lines played`,heard.size===expected.length);
      check(`${stop.sceneId}/${sectionId}: section completes without gating the route`,now.script.completedSectionIds.includes(sectionId));break;
     }
     const p=now.scriptPresentation;
     const moment=p.reactionPortrait??(p.timelapse?.active?`timelapse-${p.timelapse.frame}`:p.sushiSteal?`sushi-${Math.min(2,Math.floor(p.sushiSteal.elapsedMs/800))}`:p.reading?'silent-reading':null);
     if(moment&&!eventFrames.has(moment)){
      eventFrames.add(moment);await capture(page,`${stop.sceneId}-${sectionId}-${moment}`);
     }
     if(stop.sceneId==='toya-lake') await page.keyboard.press(heard.size % 2 ? 'a' : 'l');
     const actual=now.script.currentLine;
     if(actual){
      const beat=section.beats[now.script.currentBeatIndex];assert.equal(beat.type,'dialogue');assert.equal(actual.text,beat.text);assert.equal(actual.speaker,beat.speaker);assert.equal(actual.delivery,beat.delivery);
      if (!heard.has(now.script.currentBeatIndex)) {
       heard.set(now.script.currentBeatIndex,actual);
       speech.push({scene:stop.sceneId,section:sectionId,beat:now.script.currentBeatIndex,...actual});
      }
      await page.keyboard.press('e');
     }else await page.waitForTimeout(30);
    }
    check(`${stop.sceneId}/${sectionId}: source cursor settles`,(await state(page)).script.currentSectionId!==sectionId);
    if(sectionId==='adulting')check('Windsor: Nur reacts silently in the phone portrait slot',
     eventFrames.has('nurFacepalm')&&await page.evaluate(()=>window.__v2AssetDraws.nurFacepalm?.scenes.includes('windsor-town')));
    if((await state(page)).platformer){
     await page.keyboard.press('x');
     await page.waitForFunction(()=>{const s=window.__NE__.snapshot();return !s.platformer && !s.transitioning;});
    }
    if(movie)await recordEnd(page,`story-${stop.sceneId}-${sectionId}`);
   }
   if(index===journeyStops.length-1)break;
   if(stop.sceneId==='tenerife-coast'){
    await recordStart(page);await page.mouse.click(1608,500);
    await page.waitForFunction(()=>!!window.__NE__.snapshot().interlude);
    const heard=new Map(),interlude=master.interludes.find(i=>i.id==='uniqlo-call');let calling=false;
    while((await state(page)).interlude){
     const current=await state(page),call=current.interlude;
     if(call.display&&!calling){calling=true;await capture(page,'uniqlo-calling');check('Uniqlo call: exact caller display on black-screen intermezzo',call.display==='Nur is calling…');}
     if(call.line){
      const beat=interlude.beats[call.beatIndex];assert.equal(call.line.text,beat.text);assert.equal(call.line.speaker,beat.speaker);
      heard.set(call.beatIndex,call.line);await page.keyboard.press('e');
     }else await page.waitForTimeout(30);
    }
    await page.waitForFunction(()=>{const s=window.__NE__.snapshot();return s.scene==='amsterdam-canal'&&!s.transitioning;});
    check('Uniqlo call: exact source speech and direct transition into Amsterdam',heard.size===4&&(await state(page)).scene==='amsterdam-canal');
    await recordEnd(page,'story-uniqlo-call');
   }else await page.mouse.click(1608,500);
  }
  check('all 17 existing maps and all18 authored scene visits are traversed',new Set(visits.map(v=>v.scene)).size===17&&visits.length===18);
  check('Vonder gaming and later Barilla remain two separate visits',visits.filter(v=>v.scene==='vonder-apartment').length===2);
  check('route never grants or replaces saved personal memories',(await state(page)).memories.join(',')==='legacy-personal-memory,future-stable-id');
  for(const stop of journeyStops.slice(0,-1).reverse()){
   await page.mouse.click(64,500);
   await page.waitForFunction(index=>{
    const snapshot=window.__NE__.snapshot();
    return snapshot.storyFlowIndex===index&&!snapshot.transitioning;
   },stop.flowIndex);
   check(`previous arrow returns to ${stop.sceneId}`, (await state(page)).scene===stop.sceneId);
  }
  check('the first scene visibly disables its previous arrow',(await state(page)).interactions.some(action=>action.id==='@previous'&&!action.enabled));
  await collectAssetTrace(page);await page.close();
 }
 check('no page exceptions or missing assets',errors.length===0);
}catch(error){fatal=String(error.stack??error);console.error(fatal);if(currentPage&&!currentPage.isClosed()){
 try{await capture(currentPage,'failure');}catch{} }
}finally{
 await fs.writeFile(`${output}/report.json`,JSON.stringify({phase,scope,url:url.href,sourceHash,artifact,checks,errors,captures,recordings,speech,visits,runtimeAssetDraws,fatal},null,2));
 await browser.close();
}
if(fatal||checks.some(c=>!c.pass)||errors.length)process.exitCode=1;

async function collectAssetTrace(page){
 const trace=await page.evaluate(()=>window.__v2AssetDraws??{});
 for(const [id,value]of Object.entries(trace)){
  const record=runtimeAssetDraws[id]??={count:0,scenes:[],sourceRects:[]};record.count+=value.count;
  record.scenes=[...new Set([...record.scenes,...value.scenes])];record.sourceRects=[...new Set([...record.sourceRects,...value.sourceRects])];
 }
}
