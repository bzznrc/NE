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
const {ACTIVITY_UI,CLIMB_VIEW,CLIMB_WALL,climbWallPoint}=vm.runInNewContext(bundle('src/render/ActivityStage.ts'));
const {document:master,sourceHash}=readMasterScriptSource();
const activityChoice = { platformer: 'games', climb: 'climb', canoe: 'view', surf: 'surf-marker', windsurf: 'windsurf-marker' };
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
  if(this.canvas.width===1672&&this.canvas.height===941){window.__v2Surface=this.canvas;window.__v2Paddles=[];window.__v2DrawScene=window.__NE__?.snapshot().scene;}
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
   if(id==='paddle'){const m=this.getTransform();window.__v2Paddles.push({x:m.e,angle:Math.atan2(m.b,m.a)});}
  }
  return draw.call(this,image,...args);
 };
},runtimeAssets);
const checks=[],errors=[],captures=[],recordings=[],speech=[],visits=[],notes=[],runtimeAssetDraws={};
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
async function recordStart(page){
 await page.evaluate(async()=>{
  const surface=window.__v2Surface, movie=document.createElement('canvas');
  movie.width=surface.width;movie.height=surface.height;
  const context=movie.getContext('2d'),copy=()=>context.drawImage(surface,0,0);
  const chunks=[],recorder=new MediaRecorder(movie.captureStream(30),{mimeType:'video/webm',videoBitsPerSecond:1800000});
  const started=new Promise(resolve=>{recorder.onstart=resolve;});
  // Sample the painted frame without forcing the runtime to repaint an idle canvas.
  window.__v2Capture={recorder,timer:setInterval(copy,1000/30),ready:new Promise(resolve=>{
   recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data);};
   recorder.onstop=()=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(new Blob(chunks,{type:'video/webm'}));};
  })};recorder.start();await started;copy();
 });
}
async function recordEnd(page,name){
 const bytes=Buffer.from(await page.evaluate(()=>{
  const {recorder,timer,ready}=window.__v2Capture;clearInterval(timer);recorder.stop();return ready;
 }),'base64');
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
async function activityPage(id,kind){
 const page=await pageFor(id);
 if((await state(page)).script.entering)await finishScript(page);
 if(kind==='surf'||kind==='windsurf'){
  const fresh=await state(page),marks=fresh.interactions.filter(p=>['surf-marker','windsurf-marker'].includes(p.id)&&p.enabled);
  check(`${kind}: both independent optional beach markers are available`,marks.length===2);
  const marker=marks.find(p=>p.id===activityChoice[kind]);
  await page.mouse.click(marker.marker.x,marker.marker.y);
 }else{
  const actionId=activityChoice[kind];
  const action=(await state(page)).interactions.find(item=>item.id===actionId&&item.enabled);
  assert.ok(action?.label,kind+' is available through its labeled button');
  await page.mouse.click(action.marker.x,action.marker.y);
  if(action.sequence){
   await page.waitForFunction(id=>window.__NE__.snapshot().script.currentSectionId===id,action.sequence);
   await finishScript(page);
  }
 }
 await page.waitForFunction(kind=>window.__NE__.snapshot().timing?.kind===kind,kind,{timeout:25000});
 check(`${kind}: genuine activity starts without legacy dialogue`,(await state(page)).timing.phase==='practice');
 await capture(page,kind+'-ready');await recordStart(page);return page;
}
async function held(page,key,ms){await page.keyboard.down(key);await page.waitForTimeout(ms);await page.keyboard.up(key);}
async function waitActivity(page,predicate,timeout=10000){await page.waitForFunction(predicate,undefined,{timeout,polling:'raf'});}

async function standInRange(page,index,left,right,min,max,surfaceY){
 const player=async()=>(await state(page)).timing.platformer.players[index];
 // Release and settle after each short input. The boost and takeoff depend
 // on where both players stand, including under a slow portable redraw.
 for(let attempt=0;attempt<32;attempt++){
  const p=await player();
  assert.ok(p.grounded&&p.y===surfaceY,'Player is on the expected surface');
  if(p.x>=min&&p.x<=max)return;
  const gap=p.x<min?min-p.x:p.x-max;
  await page.keyboard.press(p.x<min?right:left,{delay:gap>40?145:50});
  await page.waitForFunction(i=>window.__NE__.snapshot().timing.platformer.players[i].vx===0,index);
 }
 throw Error(`Could not settle player ${index} between ${min} and ${max}`);
}
async function jumpFromLedge(page,index,left,right,jump){
 await standInRange(page,index,left,right,603,627,385);
 await page.keyboard.down(right);
 await page.keyboard.press(jump);
}

async function finishActivity(page,kind){
 const s=await state(page);check(`${kind}: manual play reaches a real completed state`,s.timing.phase==='complete'&&!s.timing.assisted&&s.timing.progress===1);
 check(`${kind}: completed manual score is saved`,s.activityBest>=s.timing.score&&s.activityBest>0);
 check(`${kind}: legacy personal memory IDs survive gameplay`,s.memories.join(',')==='legacy-personal-memory,future-stable-id');
 await capture(page,kind+'-complete');
 const ending=sceneList.find(scene=>scene.location.id===s.scene).script.activity_completion;
 if(ending?.kind===kind){
  await waitActivity(page,()=>{const snapshot=window.__NE__.snapshot();return snapshot.activityReturning&&snapshot.fade>.1&&snapshot.fade<.97;});
  await waitActivity(page,()=>{const snapshot=window.__NE__.snapshot();return !snapshot.transitioning&&!snapshot.timing;});
  const room=await state(page);
  check(`${kind}: completion fades into the same room and visit without an exit key`,room.scene===s.scene&&room.storyFlowIndex===s.storyFlowIndex);
  if(ending.dialogue){
   check(`${kind}: exact authored completion line starts in the room`,room.mode==='dialogue'&&JSON.stringify(room.activityDialogue)===JSON.stringify(ending.dialogue));
   await page.waitForTimeout(210);await capture(page,kind+'-return-dialogue');
   await page.keyboard.press('e');
   if((await state(page)).mode==='dialogue')await page.keyboard.press('e');
   await waitActivity(page,()=>window.__NE__.snapshot().mode==='world');
  }else check(`${kind}: returns to the couch and resumes room controls`,room.mode==='world'&&!room.activityDialogue&&room.couchAfterGame);
  await capture(page,kind+'-returned-room');
  if(kind==='platformer'){
   await held(page,'a',150);
   const walking=await state(page);
   check('platformer: walking clears the seated presentation',!walking.couchAfterGame&&walking.walkDistance>room.walkDistance);
  }
  await page.waitForTimeout(170);await recordEnd(page,kind);
 }else{
  await recordEnd(page,kind);
  await page.keyboard.press('x');await waitActivity(page,()=>window.__NE__.snapshot().timing===null);
 }
 const options = (await state(page)).interactions;
 check(`${kind}: completed activity is removed from the room choices`, !options.some(action => action.id === activityChoice[kind]));
 if (kind === 'surf' || kind === 'windsurf') {
  const other = kind === 'surf' ? 'windsurf' : 'surf';
  check(`${kind}: the other water sport remains available`, options.some(action => action.id === activityChoice[other] && action.enabled));
 }
 await collectAssetTrace(page);
 await page.reload();await page.waitForFunction(()=>!!window.__NE__);
 check(`${kind}: reload opens the title`,(await state(page)).mode==='title');
 await page.getByRole('button',{name:'Continue',exact:true}).click();
 await page.waitForFunction(()=>window.__NE__.snapshot().mode!=='title'&&!window.__NE__.snapshot().transitioning);
 const restored=await state(page);
 check(`${kind}: Continue restores the same visit and keeps its completed activity consumed`,
  restored.scene===s.scene&&restored.storyFlowIndex===s.storyFlowIndex&&!restored.interactions.some(action=>action.id===activityChoice[kind]));
 const saved=await page.evaluate(()=>({canonical:JSON.parse(localStorage.getItem('ne.v06')),legacy:localStorage.getItem('no-expiration-date.v06')}));
 check(`${kind}: schema6 canonical save and recoverable legacy backup remain`,saved.canonical.version===6&&!!saved.legacy&&saved.canonical.memories.includes('future-stable-id'));
 if(ending?.kind===kind)check(`${kind}: the return and line do not replay after loading`,!(await state(page)).activityDialogue&&saved.canonical.activityBests[kind]>=s.timing.score);
 await page.close();
}

try{
 // Platformer: head boost, switch, real lift and two separate exit arrivals.
 if(run('platformer')){
  const page=await activityPage('vonder-apartment','platformer');
  const start=ACTIVITY_UI.start;
  await page.mouse.click(start.x+start.w/2,start.y+start.h/2);
  check('platformer: the visible Start button begins the run',(await state(page)).timing.phase==='running');
  await standInRange(page,1,'ArrowLeft','ArrowRight',335,355,500);
  const partnerX=(await state(page)).timing.platformer.players[1].x;
  await standInRange(page,0,'a','d',partnerX-10,partnerX+10,500);
  await page.keyboard.press('w');
  await waitActivity(page,()=>window.__NE__.snapshot().timing.platformer.players[0].standingOn===1,4000);
  check('platformer: Nur physically stands on Enrico to reach the raised platform',(await state(page)).timing.platformer.players[0].standingOn===1);
  await capture(page,'platformer-head-boost');
  await page.keyboard.down('d');await page.keyboard.press('w');await waitActivity(page,()=>window.__NE__.snapshot().timing.platformer.switch.active,5000);await page.keyboard.up('d');
  await waitActivity(page,()=>window.__NE__.snapshot().timing.platformer.lift===385,4000);
  check('platformer: upper switch raises the partner on the lift',(await state(page)).timing.platformer.players[1].y===385);
  await capture(page,'platformer-lift');
  await jumpFromLedge(page,0,'a','d','w');
  await waitActivity(page,()=>window.__NE__.snapshot().timing.platformer.players[0].atExit,8000);await page.keyboard.up('d');
  check('platformer: one exit arrival does not finish the cooperative level',(await state(page)).timing.phase==='running');
  await page.keyboard.down('ArrowRight');await page.keyboard.press('ArrowUp');
  await waitActivity(page,()=>{const p=window.__NE__.snapshot().timing.platformer.players[1];return p.x>492&&p.grounded&&p.y===385;},8000);
  await page.keyboard.up('ArrowRight');
  await waitActivity(page,()=>window.__NE__.snapshot().timing.platformer.players[1].vx===0);
  await jumpFromLedge(page,1,'ArrowLeft','ArrowRight','ArrowUp');
  await waitActivity(page,()=>window.__NE__.snapshot().timing.phase==='complete',8000);await page.keyboard.up('ArrowRight');
  await finishActivity(page,'platformer');
 }
 // Four independently selected contacts; two unsupported limbs cause a real caught fall.
 if(run('climb')){
  const page=await activityPage('castle-top-rope','climb');
  await page.mouse.click(435, 405);
  const preview=await state(page);
  check('climb: the visible right-foot control changes the reach preview before starting',
   preview.timing.phase==='practice'&&preview.timing.climb.selected===3&&preview.timing.climb.limbs.every(limb=>limb.hold!==null));
  await page.keyboard.press('Enter');
  const wallScreen = contact => {
   const point = climbWallPoint(contact);
   return {
    x: CLIMB_VIEW.centerX + (point.x - CLIMB_WALL.x - CLIMB_WALL.width / 2) * CLIMB_VIEW.zoom,
    y: CLIMB_VIEW.centerY + (point.y - CLIMB_WALL.y - CLIMB_WALL.height / 2) * CLIMB_VIEW.zoom,
   };
  };
  for (const [limb, contact, name] of [
   [0, { x: .503, y: .49 }, 'hand'], [2, { x: .534, y: .52 }, 'foot'],
  ]) {
   if(limb===2) await page.mouse.click(260, 405);
   else await page.keyboard.press(String(limb + 1));
   const target = wallScreen(contact);
   // Observe the short skid on animation frames while the larger PNG is
   // being encoded. The three planted limbs can recover grip once it slips free.
   const skid = name === 'foot' ? page.waitForFunction(({ index, y }) => {
    const climb = window.__NE__.snapshot().timing.climb;
    return climb.grip < .9 && climb.limbs[index].y > y + .008;
   }, { index: limb, y: contact.y }) : null;
   await page.mouse.click(target.x, target.y);
   await page.waitForFunction(index => window.__NE__.snapshot().timing.climb.limbs[index].contact === 'wall', limb);
   const pose = (await state(page)).timing.climb;
   check(`climb: cross-body ${name} reaches the clicked plain wall without moving the other limbs`,
    Math.abs(pose.limbs[limb].x - contact.x) < .002 && pose.limbs.every((item, index) => index === limb || item.hold !== null));
   const sample = await page.evaluate(({ x, y }) => {
    const [red, green, blue] = window.__v2Surface.getContext('2d').getImageData(Math.round(x), Math.round(y), 1, 1).data;
    return red > green && green > blue && red < 120 && green < 90;
   }, target);
   check(`climb: rear hair occludes the overlapping ${name} and its wall cue`, sample);
   await capture(page, `climb-occluded-${name}`);
   if (skid) check('climb: a bare foot slides and weakens support', await (await skid).jsonValue());
   await page.keyboard.press('r');await page.keyboard.press('Enter');
  }
  const before=(await state(page)).timing.climb.limbs;
  await page.keyboard.press('ArrowUp');await page.waitForTimeout(180);let s=await state(page);
  check('climb: selected hand moves independently',s.timing.climb.limbs[0].y<before[0].y&&s.timing.climb.limbs.slice(1).every((p,i)=>p.hold===before[i+1].hold));
  await capture(page,'climb-independent-hand');
  await waitActivity(page,()=>!window.__NE__.snapshot().timing.climb.motion);
  await page.keyboard.press('Space');await page.keyboard.press('2');await page.keyboard.press('Space');
  await waitActivity(page,()=>window.__NE__.snapshot().timing.failed,3000);
  check('climb: loss of support causes a top-rope fall caught by Enrico',(await state(page)).timing.climb.falling);
  await page.waitForTimeout(250);await capture(page,'climb-caught-fall');await page.keyboard.press('r');await page.keyboard.press('Enter');
  for(let round=0;round<6&&(await state(page)).timing.phase!=='complete';round++)for(const key of ['1','2','3','4']){
   if((await state(page)).timing.phase==='complete')break;
   await page.keyboard.press(key);await page.keyboard.press('ArrowUp');
   await waitActivity(page,()=>!window.__NE__.snapshot().timing.climb.motion);await page.waitForTimeout(90);
  }
  await waitActivity(page,()=>window.__NE__.snapshot().timing.phase==='complete');await finishActivity(page,'climb');
 }
 // Canoe: held keys never repeat, two physical repeats wobble, three capsize.
 if(run('canoe')){
  const page=await activityPage('toya-lake','canoe');await page.keyboard.press('a');await page.waitForTimeout(120);
  const actualPaddles=await page.evaluate(()=>window.__v2Paddles??[]);
  check('canoe: A visibly animates Enrico right paddle while Nur left paddle rests',actualPaddles.length===2&&actualPaddles[1].x>actualPaddles[0].x&&actualPaddles[1].angle>actualPaddles[0].angle+.04);
  await capture(page,'canoe-enrico-A-stroke');let s=await state(page);const points=s.timing.score;
  await page.keyboard.down('a');await page.keyboard.down('a');await page.waitForTimeout(180);await page.keyboard.up('a');
  s=await state(page);check('canoe: a second physical A stroke wobbles and repeated held key cannot add a third',s.timing.canoe.streak===2&&!s.timing.failed&&s.timing.score<=points);
  await page.keyboard.press('a');await waitActivity(page,()=>window.__NE__.snapshot().timing.failed);await capture(page,'canoe-capsized');
  check('canoe: third consecutive same-player stroke capsizes both occupants',(await state(page)).timing.canoe.capsized);
  await page.keyboard.press('r');await page.keyboard.press('Enter');
  for(let i=0;i<190&&(await state(page)).timing.phase!=='complete';i++){
   await page.keyboard.press(i%2?'l':'a');await page.waitForTimeout(130);
   if(i===22){
    await capture(page,'canoe-paddling');await page.keyboard.press('j');const paused=await state(page);await page.waitForTimeout(700);
    check('canoe: Journey freezes speed, position, clock and stroke animation',JSON.stringify((await state(page)).timing)===JSON.stringify(paused.timing));
    await page.keyboard.press('Escape');
   }
  }
  await waitActivity(page,()=>window.__NE__.snapshot().timing.phase==='complete');await finishActivity(page,'canoe');
 }
 // Surf: a sustained lean falls; small corrective inputs ride a moving crest.
 if(run('surf')){
  const page=await activityPage('tenerife-coast','surf');await page.keyboard.down('ArrowRight');await waitActivity(page,()=>window.__NE__.snapshot().timing.failed,3000);await page.keyboard.up('ArrowRight');
  await capture(page,'surf-fall');check('surf: excessive lean causes an actual fall',(await state(page)).timing.surf.falling);
  await page.keyboard.press('r');await page.keyboard.press('Enter');const keys=new Set();let captured=false;
  for(let i=0;i<1800;i++){
   const s=(await state(page)).timing;if(s.phase==='complete')break;checkNoFailure(s,'surf');const p=s.surf;
   const desired=new Set();if(p.balance>.025)desired.add('ArrowLeft');else if(p.balance<-.025)desired.add('ArrowRight');
   if(p.position>p.wave+.025)desired.add('ArrowUp');else if(p.position<p.wave-.025)desired.add('ArrowDown');
   await keysTo(page,keys,desired);await page.waitForTimeout(22);
   if(!captured&&s.progress>.35){captured=true;await keysTo(page,keys,new Set());await capture(page,'surf-riding-wave');}
  }
  await keysTo(page,keys,new Set());await waitActivity(page,()=>window.__NE__.snapshot().timing.phase==='complete');await finishActivity(page,'surf');
 }
 // Windsurf: two independent axes, meaningful bad trim, and a steered route to buoy.
 if(run('windsurf')){
  const page=await activityPage('tenerife-coast','windsurf');await page.keyboard.press('Enter');
  await page.keyboard.down('ArrowRight');await page.keyboard.down('ArrowUp');await waitActivity(page,()=>window.__NE__.snapshot().timing.failed,4000);await page.keyboard.up('ArrowRight');await page.keyboard.up('ArrowUp');
  await capture(page,'windsurf-fall');check('windsurf: incorrect heading and trim can topple the rig',(await state(page)).timing.windsurf.falling);
  await page.keyboard.press('r');await page.keyboard.press('Enter');const keys=new Set();let captured=false,focused=false;
  for(let i=0;i<2200;i++){
   const s=(await state(page)).timing;if(s.phase==='complete')break;checkNoFailure(s,'windsurf');const p=s.windsurf;
   const desired=new Set();if(p.heading>p.targetHeading+.012)desired.add('ArrowLeft');else if(p.heading<p.targetHeading-.012)desired.add('ArrowRight');
   if(p.sail>p.targetTrim+.012)desired.add('ArrowDown');else if(p.sail<p.targetTrim-.012)desired.add('ArrowUp');
   await keysTo(page,keys,desired);await page.waitForTimeout(22);
   if(!captured&&s.progress>.35){captured=true;await keysTo(page,keys,new Set());await capture(page,'windsurf-trim-and-buoy');}
   if(!focused&&s.progress>.45){
    focused=true;await keysTo(page,keys,new Set());
    // Headless Edge keeps background pages visible/focused. Exercise the host's
    // actual window event boundary without mutating game state or its clock.
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
    await page.waitForFunction(()=>window.__NE__.snapshot().timing.paused);
    const paused=(await state(page)).timing;await page.waitForTimeout(700);
    check('windsurf: browser window blur lifecycle freezes physics',paused.paused&&JSON.stringify((await state(page)).timing)===JSON.stringify(paused));
    notes.push('Focus pause was driven through window blur/focus events in headless Edge; native desktop hidden-tab behavior is not claimed.');
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
   }
  }
  await keysTo(page,keys,new Set());await waitActivity(page,()=>window.__NE__.snapshot().timing.phase==='complete');await finishActivity(page,'windsurf');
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
     const actual=now.script.currentLine;
     if(actual){
      const beat=section.beats[now.script.currentBeatIndex];assert.equal(beat.type,'dialogue');assert.equal(actual.text,beat.text);assert.equal(actual.speaker,beat.speaker);assert.equal(actual.delivery,beat.delivery);
      heard.set(now.script.currentBeatIndex,actual);speech.push({scene:stop.sceneId,section:sectionId,beat:now.script.currentBeatIndex,...actual});await page.keyboard.press('e');
     }else await page.waitForTimeout(30);
    }
    check(`${stop.sceneId}/${sectionId}: source cursor settles`,(await state(page)).script.currentSectionId!==sectionId);
    if(sectionId==='adulting')check('Windsor: Nur reacts silently in the phone portrait slot',
     eventFrames.has('nurFacepalm')&&await page.evaluate(()=>window.__v2AssetDraws.nurFacepalm?.scenes.includes('windsor-town')));
    if((await state(page)).timing){await page.keyboard.press('x');await page.waitForTimeout(80);}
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
 await fs.writeFile(`${output}/report.json`,JSON.stringify({phase,scope,url:url.href,sourceHash,artifact,checks,errors,captures,recordings,speech,visits,notes,runtimeAssetDraws,fatal},null,2));
 await browser.close();
}
if(fatal||checks.some(c=>!c.pass)||errors.length)process.exitCode=1;

async function keysTo(page,current,desired){
 for(const key of current)if(!desired.has(key)){await page.keyboard.up(key);current.delete(key);}
 for(const key of desired)if(!current.has(key)){await page.keyboard.down(key);current.add(key);}
}
function checkNoFailure(snapshot,kind){assert.equal(snapshot.failed,false,`${kind}: corrective manual control avoids falling`);}

async function collectAssetTrace(page){
 const trace=await page.evaluate(()=>window.__v2AssetDraws??{});
 for(const [id,value]of Object.entries(trace)){
  const record=runtimeAssetDraws[id]??={count:0,scenes:[],sourceRects:[]};record.count+=value.count;
  record.scenes=[...new Set([...record.scenes,...value.scenes])];record.sourceRects=[...new Set([...record.sourceRects,...value.sourceRects])];
 }
}
