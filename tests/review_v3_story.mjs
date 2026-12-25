/** V4 browser story acceptance. Only real pointer/keyboard input controls the game;
 * diagnostics are read-only and storage fixtures live in an isolated browser. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { launchBrowser, openGame } from '../scripts/browser-tool.mjs';
import { readMasterScriptSource } from '../scripts/script-source.mjs';
import { bundle } from '../scripts/build-portable.mjs';
import { finishScript, playMemories, visitJourney } from './story-driver.mjs';

const base = new URL(process.env.NE_URL ?? 'http://127.0.0.1:5173/');base.searchParams.delete('review');
const host = process.env.NE_HOST_KIND === 'portable' ? 'portable' : process.env.NE_HOST_KIND ?? (base.port==='4173'?'production':'developer');
const output = process.env.NE_V3_STORY_OUTPUT ?? `tests/results/v4/${host}/story`;
const dimensions=(process.env.NE_V3_STORY_VIEWPORT??'1672x941').split('x').map(Number);
assert.ok(dimensions.length===2&&dimensions.every(value=>Number.isInteger(value)&&value>=320));
const viewport={width:dimensions[0],height:dimensions[1]};
const requested=process.env.NE_V3_STORY_SCENES?.split(',');
const artifactBytes=host==='portable'?await fs.readFile(fileURLToPath(base)):null;
const portableArtifact=artifactBytes?{bytes:artifactBytes.length,sha256:createHash('sha256').update(artifactBytes).digest('hex')}:undefined;
await fs.mkdir(output,{recursive:true});
const {document:master,sourceHash}=readMasterScriptSource();
const {assets:runtimeAssets}=vm.runInNewContext(bundle('src/content/scenes.ts'));
const atlasModule=vm.runInNewContext(bundle('src/actors/atlasLayout.ts'));
const atlasLayout={columns:atlasModule.ATLAS_COLUMNS,cellWidth:atlasModule.ATLAS_CELL_WIDTH,
 cellHeight:atlasModule.ATLAS_CELL_HEIGHT,density:atlasModule.ATLAS_DENSITY,logicalToPacked:[...atlasModule.LOGICAL_TO_PACKED]};
const {READING_ART:readingArt}=vm.runInNewContext(bundle('src/actors/ReadingAppearance.ts'));
const {activityContactScale}=vm.runInNewContext(bundle('src/content/scaleProfiles.ts'));
const {ICECREAM_ART:icecreamArt}=vm.runInNewContext(bundle('src/actors/IcecreamAppearance.ts'));
const sources=master.acts.flatMap(act=>act.scenes);
if(requested)assert.ok(requested.every(id=>sources.some(scene=>scene.runtime_id===id)));
const checks=[],errors=[],missing=[],screenshots=[],recordings=[],sections=[],seenFrames={timelapse:new Set(),reading:new Set(),sushi:new Set()};
const drawPages=[],collectedPages=new Set();
const browser=await launchBrowser();
const context=await browser.newContext({viewport,deviceScaleFactor:1});
// Freeze each page's loaded developer modules while other work continues.
// The game still loads from Vite; its development reload client is test-only noise.
await context.routeWebSocket('**',socket=>{socket.onMessage(()=>{});});
let activePage;
function check(name,condition,detail){checks.push({name,pass:!!condition,...(detail===undefined?{}:{detail})});console.log(`${condition?'PASS':'FAIL'} ${name}`);assert.ok(condition,name);}
const state=page=>page.evaluate(()=>window.__NE__?.snapshot());
const normalize=text=>text.replace(/\s+/gu,' ').trim();
await context.addInitScript(({assets,atlas,icecream})=>{
 const stem=path=>path.replace(/^\/+/, '').replace(/\.(?:png|webp)$/i,'');
 const byPath=new Map();for(const [id,path]of Object.entries(assets)){const key=stem(path);const ids=byPath.get(key)??[];ids.push(id);byPath.set(key,ids);}
 const imageNames=new WeakMap();
 const identify=image=>{
  if(imageNames.has(image))return imageNames.get(image);
  const src=image.src??'';let ids=[],file=null;
  if(src.startsWith('data:')){ids=Object.entries(window.NE_ASSETS??{}).filter(([,value])=>value===src).map(([id])=>id);file=ids.length?assets[ids[0]]:'@embedded-unregistered';}
  else if(src){file=new URL(src,location.href).pathname.replace(/^\/+/, '');ids=byPath.get(stem(file))??[];}
  const name={assetIds:ids,assetId:ids[0]??(src?'@unregistered-image':'@canvas'),file};imageNames.set(image,name);return name;
 };
 const protagonistIds=new Set(['nur','enrico','nur-city','enrico-city','nur-active','enrico-active','nur-water','enrico-water']);
 window.__v3AssetDrawTrace=new Map();window.__v3FrameContext={};window.__v3CurrentImageDraws=[];
 window.__v3FrameNumber=0;window.__v3IcecreamQueued=-1;window.__v3IcecreamHeld=null;window.__v3IcecreamPaintSamples=[];
 window.__v3Paint=[];
 window.__v3TextBounds=[];
 window.__v3SushiFrames=[];
 window.__v3MealGestures=[];
 window.__v3ReactionFrames=[];
 window.__v3TimelapseFrames=[];
 window.__v3ReadingFrames=[];
 window.__v3PaintHistory=[];
 const clear=CanvasRenderingContext2D.prototype.clearRect,fill=CanvasRenderingContext2D.prototype.fillText,draw=CanvasRenderingContext2D.prototype.drawImage;
 CanvasRenderingContext2D.prototype.clearRect=function(...args){if(this.canvas.width===1672&&args[0]===0&&args[1]===0){
  if(window.__v3Paint.length){window.__v3PaintHistory.push({text:window.__v3Paint.join(' '),bounds:window.__v3TextBounds});if(window.__v3PaintHistory.length>240)window.__v3PaintHistory.shift();}
  window.__v3Paint=[];window.__v3TextBounds=[];
  window.__v3CurrentImageDraws=[];window.__v3FrameNumber++;
  const snapshot=window.__NE__?.snapshot();window.__v3FrameContext=snapshot?{scene:snapshot.scene,flowIndex:snapshot.storyFlowIndex,
   section:snapshot.script.currentSectionId,beat:snapshot.script.currentBeatIndex,mode:snapshot.mode,
   platformer:!!snapshot.platformer,climbing:snapshot.climbElapsedMs!==null,
   coast:snapshot.scene==='tenerife-coast'?snapshot.coast.phase:null,reading:snapshot.scriptPresentation.readingPhase??null,
   timelapse:snapshot.scriptPresentation.timelapse?.active?snapshot.scriptPresentation.timelapse.frame:null,
   meal:snapshot.scriptPresentation.meal.phase,icecream:snapshot.scriptPresentation.effects.icecream==='in-use'}:{};
 }return clear.apply(this,args);};
 CanvasRenderingContext2D.prototype.fillText=function(text,...args){
  if(this.canvas.width===1672){
   window.__v3Paint.push(String(text));
   const metric=this.measureText(text),m=this.getTransform(),x=args[0],y=args[1],offset=this.textAlign==='center'?metric.width/2:['right','end'].includes(this.textAlign)?metric.width:0;
   window.__v3TextBounds.push({text:String(text),font:this.font,left:m.a*(x-offset)+m.e,right:m.a*(x-offset+metric.width)+m.e,top:m.d*(y-(metric.actualBoundingBoxAscent??parseFloat(this.font)))+m.f,bottom:m.d*(y+(metric.actualBoundingBoxDescent??0))+m.f});
  }
  return fill.call(this,text,...args);
 };
 CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
  const result=draw.call(this,image,...args);
  if(this.canvas.width!==1672||image instanceof HTMLCanvasElement)return result;
  const name=identify(image),matrix=this.getTransform(),source=args.length===8?args.slice(0,4):[0,0,image.width,image.height];
  const destination=args.length===8?args.slice(4):args.length===4?args:[args[0],args[1],image.width,image.height];
  const transform={a:matrix.a,b:matrix.b,c:matrix.c,d:matrix.d,e:matrix.e,f:matrix.f};
  const context={...window.__v3FrameContext};
  const column=protagonistIds.has(name.assetId)&&args.length===8?source[0]/(atlas.cellWidth*image.height/atlas.cellHeight):null;
  const record={...name,imageSize:[image.width,image.height],source,destination,matrix:transform,context,
   ...(column===null?{}:{physicalColumn:column,possibleLogicalFrames:atlas.logicalToPacked.flatMap((packed,index)=>packed===column?[index]:[])}),draws:1};
  const traceKey=JSON.stringify([name.assetId,source,destination,transform,context]);
  const previous=window.__v3AssetDrawTrace.get(traceKey);if(previous)previous.draws++;else window.__v3AssetDrawTrace.set(traceKey,record);
  window.__v3CurrentImageDraws.push(record);
  if(context.icecream&&name.assetIds.includes(icecream.asset)&&window.__v3IcecreamQueued!==window.__v3FrameNumber){
   window.__v3IcecreamQueued=window.__v3FrameNumber;
   queueMicrotask(()=>{
    const bodies=window.__v3CurrentImageDraws.filter(draw=>draw.assetIds.includes(icecream.asset));
    const ordinary=window.__v3CurrentImageDraws.filter(draw=>draw.assetIds.some(id=>protagonistIds.has(id)));
    window.__v3IcecreamPaintSamples.push({context,bodies:bodies.map(draw=>({source:draw.source,matrix:draw.matrix})),ordinaryBodyCount:ordinary.length});
    if(!window.__v3IcecreamHeld){const snapshot=window.__NE__.snapshot();window.__v3IcecreamHeld={png:this.canvas.toDataURL('image/png').split(',')[1],player:snapshot.player,companion:snapshot.companion,actorCount:snapshot.actorCount};}
   });
  }
  const capture=(bucket,frame)=>{if(!bucket.some(item=>item.frame===frame)){const item={frame,assetId:name.assetId,source,destination,matrix:transform,png:null};bucket.push(item);queueMicrotask(()=>item.png=this.canvas.toDataURL('image/png').split(',')[1]);}};
  if(name.assetIds.includes('nurFacepalm'))capture(window.__v3ReactionFrames,'facepalm');
  if(args.length===8&&name.assetIds.includes('mealFamilySteal')){
   capture(window.__v3SushiFrames,Math.floor(args[0]/(image.width/3)));
  }
  if(name.assetIds.includes('mealEnrico'))capture(window.__v3MealGestures,'drink');
  if(name.assetIds.includes('mealNur')&&args[0]===0)capture(window.__v3MealGestures,'eat');
  if(name.assetIds.includes('mealFamily')&&args[0]===image.width/3)capture(window.__v3MealGestures,'translate');
  if(args.length===8&&name.assetIds.includes('enricoTimelapse'))capture(window.__v3TimelapseFrames,args[0]/args[2]);
  if(name.assetIds.includes('enricoReading')){
   const snapshot=window.__NE__?.snapshot();
   if(snapshot?.scriptPresentation.reading)capture(window.__v3ReadingFrames,snapshot.scriptPresentation.readingPhase);
  }
  return result;
 };
},{assets:runtimeAssets,atlas:atlasLayout,icecream:icecreamArt});
async function collectDraws(page,sceneId,flowIndex){if(collectedPages.has(page)||page.isClosed())return;collectedPages.add(page);drawPages.push({sceneId,flowIndex,draws:await page.evaluate(()=>[...window.__v3AssetDrawTrace.values()])});}
async function createPage(sceneId,flowIndex){
 const page=await context.newPage();activePage=page;
 page.on('pageerror',error=>errors.push(String(error)));
 page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
 page.on('response',response=>{if(response.status()>=400)missing.push({status:response.status(),url:response.url()});});
 await page.addInitScript(fixture=>{if(!sessionStorage.getItem('v3-story-fixture')){localStorage.setItem('ne.v06',JSON.stringify(fixture));sessionStorage.setItem('v3-story-fixture','1');}},{version:6,sceneId,storyFlowIndex:flowIndex,visited:[],memories:['future-memory'],activityBests:{climb:4321},scenes:sceneId==='toya-farm'?{'toya-farm':{completedConversation:false,observations:['icecream']}}:{}});
 await openGame(page, base.href);
 await visitJourney(page,sceneId,flowIndex);
 return page;
}
async function capture(page,name){const file=`${output}/${name}.png`;await page.screenshot({path:file});screenshots.push(file);}
const captureMemory=(page,id)=>capture(page,'memory-'+id);
async function captureRegion(page,name,rect){
 const box=await page.locator('canvas').boundingBox(),x=Math.max(0,rect.x),y=Math.max(0,rect.y);
 const right=Math.min(1672,rect.x+rect.w),bottom=Math.min(941,rect.y+rect.h),file=`${output}/${name}.png`;
 await page.screenshot({path:file,clip:{x:box.x+x*box.width/1672,y:box.y+y*box.height/941,width:(right-x)*box.width/1672,height:(bottom-y)*box.height/941}});screenshots.push(file);
}
async function click(page,point){const box=await page.locator('canvas').boundingBox();assert.ok(box);await page.mouse.click(box.x+point.x*box.width/1672,box.y+point.y*box.height/941);}
async function startMovie(page){await page.evaluate(()=>{
 const canvas=document.querySelector('canvas'),stream=canvas.captureStream(24),chunks=[],recorder=new MediaRecorder(stream,{mimeType:'video/webm'});
 window.__v3Movie={recorder,ready:new Promise(resolve=>{recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data);};recorder.onstop=()=>{stream.getTracks().forEach(track=>track.stop());const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.readAsDataURL(new Blob(chunks,{type:'video/webm'}));};})};recorder.start();
});}
async function finishMovie(page,name){
 const encoded=await page.evaluate(()=>{window.__v3Movie.recorder.stop();return window.__v3Movie.ready;});const bytes=Buffer.from(encoded,'base64'),file=`${output}/${name}.webm`;await fs.writeFile(file,bytes);check(`${name}: actual canvas motion recording`,bytes.length>10000);
 await page.keyboard.press('j');const review=await context.newPage();
 const film=await review.evaluate(async encoded=>{
  const video=document.createElement('video');video.muted=true;video.src='data:video/webm;base64,'+encoded;
  await new Promise((resolve,reject)=>{video.onloadedmetadata=resolve;video.onerror=reject;});
  if(!Number.isFinite(video.duration)){video.currentTime=1e10;await new Promise(resolve=>video.onseeked=resolve);}
  const canvas=document.createElement('canvas');canvas.width=1338;canvas.height=1200;const c=canvas.getContext('2d');c.fillStyle='#252023';c.fillRect(0,0,1338,1200);
  for(const [index,fraction] of [.08,.24,.4,.56,.72,.88].entries()){
   const time=Math.max(.01,Math.min(video.duration-.03,video.duration*fraction));video.currentTime=time;await new Promise(resolve=>video.onseeked=resolve);
   const x=index%2*669,y=Math.floor(index/2)*400;c.drawImage(video,x,y,669,376);c.fillStyle='#f8f1e7';c.font='17px Segoe UI';c.fillText(`${time.toFixed(2)}s / actual V4 event`,x+12,y+394);
  }
  return canvas.toDataURL('image/png').split(',')[1];
 },encoded);
 const strip=`${output}/${name}-filmstrip.png`;await fs.writeFile(strip,Buffer.from(film,'base64'));recordings.push({file,bytes:bytes.length,filmstrip:strip});await review.close();await page.bringToFront();await page.keyboard.press('Escape');
}
async function play(page,scene,section,replay=false){
 if(scene.runtime_id==='toya-farm'){
  await page.waitForFunction(()=>window.__v3CurrentImageDraws.length>0);
  check('Legacy ice-cream observation does not create held cones on arrival',!(await state(page)).scriptPresentation.icecream&&!(await page.evaluate(()=>window.__v3CurrentImageDraws.some(draw=>draw.assetIds.includes('icecreamHolding')))));
 }
 const before=await state(page),target=before.interactions.find(item=>item.sequence===section.id);
 if(target){
  const box=await page.locator('canvas').boundingBox();
  await page.mouse.move(box.x+target.marker.x*box.width/1672,box.y+target.marker.y*box.height/941);
  if(target.id==='stove'){
   await page.waitForFunction(()=>window.__v3Paint.includes('Help Friso'));
   await capture(page,'help-friso-tooltip');
  }
 }
 if(scene.runtime_id==='toya-lake'&&target){
  await page.waitForFunction(label=>window.__v3Paint.includes(label),target.label);
  check('The paddle action has a plain label',target.label==='Paddle');
 }
 const memory=section.beats.find(beat=>beat.action==='memory-photo');
 const hidden=['wip','tbd'].includes(section.review_status);
 if(hidden){check(`${scene.runtime_id}/${section.id}: unapproved/pending content has no interaction marker`,!target);sections.push({sceneId:scene.runtime_id,sectionId:section.id,availability:'pending-no-marker',speech:[]});return;}
 if(section.trigger==='entry'&&!replay){
  check(`${scene.runtime_id}/${section.id}: starts automatically with no action buttons`,before.script.entering&&before.script.currentSectionId===section.id&&before.interactions.every(p=>p.id.startsWith('@')));
 }else if(section.trigger==='exit'){
  const arrow=before.interactions.find(item=>item.id==='@next');
  check(`${scene.runtime_id}/${section.id} has only the regular forward arrow`,!target && arrow?.enabled);
  await click(page,arrow.marker);
 }else{
  check(`${scene.runtime_id}/${section.id}: one visible labeled source action`,!!target?.label&&target.enabled);
  await click(page,target.marker);
 }
 await page.waitForFunction(({id,replay})=>{
  const script=window.__NE__?.snapshot().script;
  return script?.currentSectionId===id||!replay&&script?.completedSectionIds.includes(id);
 },{id:section.id,replay},{timeout:25000});
 const expected=section.beats.filter(beat=>beat.type==='dialogue'&&(!replay||!beat.entry_only)).map(({speaker,text,delivery})=>({speaker,text,...(delivery?{delivery}:{})}));
 const speech=[],seenBeats=new Set(),until=Date.now()+65000;
 let final=before,completed=false;
 while(Date.now()<until){
  const s=await state(page);
  // The next room can already be visible after a short photo exit. Its
  // ledger belongs to a different visit, so keep the outgoing frame.
  if(s.storyFlowIndex!==before.storyFlowIndex){
   assert.equal(section.trigger,'exit');
   assert.equal(s.storyFlowIndex,before.storyFlowIndex+1);
   completed=await page.evaluate(([scene,id])=>JSON.parse(localStorage.getItem('ne.v06')).scenes[scene].scriptSections.includes(id),[scene.runtime_id,section.id]);
   break;
  }
  final=s;
  if(s.script.currentSectionId!==section.id&&s.script.completedSectionIds.includes(section.id)){completed=true;break;}
  if(s.scriptPresentation.photo){
   assert.ok(memory,'Closing memories wait for the forward arrow');
   await playMemories(page,memory,captureMemory);
   continue;
  }
  const line=s.script.currentLine;
  const passage=s.scriptPresentation.passage;
  if(passage && ['hanoi','ending'].includes(passage.kind)){
   const phase=passage.elapsedMs>1150?'response':passage.elapsedMs>250?'first':null;
   if(phase&&!seenBeats.has(phase)){seenBeats.add(phase);await capture(page,passage.kind+'-'+phase);}
  }
  if(s.scriptPresentation.pointing && !seenBeats.has('point')){
   seenBeats.add('point');await capture(page,'canal-pointing');
  }
  if(s.supporting.lastCue==='cover-ears' && !seenBeats.has('ears')){
   seenBeats.add('ears');await capture(page,'turin-ears');
  }
  if(line){
   if(!seenBeats.has(s.script.currentBeatIndex)){
    const next=expected[speech.length];assert.deepEqual(line,next,`${scene.runtime_id}/${section.id} exact speech`);speech.push(line);seenBeats.add(s.script.currentBeatIndex);
    if(section.id==='running'){
     check('Enrico reflects standing on the path without his book',s.player.pose==='idle' && !s.scriptPresentation.effects.book && !s.scriptPresentation.reading);
     if(speech.length===1){
      await page.waitForFunction(()=>{const s=window.__NE__.snapshot();return s.revealed>=s.script.currentLine.text.length;});
      await capture(page,'long-walk-reflection');
     }
    }
    const rendered = await page.waitForFunction(text => {
     const normal = value => value.replace(/\s+/gu, ' ').trim();
     const frames = [...window.__v3PaintHistory, {bounds: window.__v3TextBounds}];
     return frames.findLast(frame => normal(frame.bounds.filter(item => item.top > 600)
       .map(item => item.text).join(' ')).includes(normal(text)));
    }, line.text, {timeout: 15000});
    const painted = await rendered.jsonValue();
    await rendered.dispose();
    check(`${scene.runtime_id}/${section.id} beat ${s.script.currentBeatIndex}: exact speech paints`,!!painted);
    const bounds=painted.bounds;
    const overflow=bounds.filter(item=>item.left<0||item.right>1672||item.top<0||item.bottom>941);
    check(`${scene.runtime_id}/${section.id} beat ${s.script.currentBeatIndex}: painted text fits ${viewport.width}x${viewport.height}`,overflow.length===0,overflow);
    if(line.delivery==='via translator'){
     check('Osaka translated dialogue uses the regular caption without a phone panel',
      bounds.some(item=>item.text==='via translator')&&!bounds.some(item=>item.text==='Translation'));
    }
    if(requested&&((section.id==='birthday'&&line.speaker==='Paul')||line.delivery==='via translator'))await capture(page,`${scene.runtime_id}-${section.id}-responsive-${speech.length}`);
    if(section.id==='birthday'&&line.speaker==='Paul')await capture(page,`party-paul-${speech.length}`);
    if(scene.runtime_id==='castle-top-rope')await capture(page,`castle-${section.id}-${speech.length}`);
    if(section.id==='dinner')check('Friso cooks while Nur and Enrico are both standing',s.actorCount===2&&s.player.pose!=='sit'&&s.companion.pose!=='sit');
    if(['greet','depart','phone','dinner','barilla','home-routine','party-friends','night','water-intro','canal','unpack'].includes(section.id) && requested)
     await capture(page,`${section.id}-${s.scriptPresentation.tableau??'home'}-${speech.length}`);
    if(section.id==='carbonara-heat')await capture(page,'turin-carbonara-reaction');
    if(section.id==='games'&&speech.length===1)await capture(page,'vonder-games-couch');
    const after=await state(page);
    if(after.script.currentSectionId===section.id&&after.script.currentBeatIndex===s.script.currentBeatIndex)await page.keyboard.press('e');
   }else{await page.keyboard.press('e');}
  }else await page.waitForTimeout(45);
 }
 check(`${scene.runtime_id}/${section.id}: completes with exact ordered speech`,completed&&JSON.stringify(speech)===JSON.stringify(expected));
 if(section.id==='running'){
  await page.keyboard.press('e');await page.keyboard.press('Space');await page.keyboard.press('Enter');
  const waiting=await state(page);
  check('Exploration after the reflection waits for the Read button',
   waiting.mode==='world' && !waiting.script.currentSectionId && !waiting.scriptPresentation.effects.book &&
   waiting.interactions.some(item=>item.id==='book'&&item.label==='Read'&&item.enabled));
  await capture(page,'long-walk-read-choice');
 }
 if(section.id==='home'){
  const [pose]=await page.evaluate(()=>window.__v3ReactionFrames);
  check('Windsor phone reaction is drawn fully inside the phone composition',pose&&pose.destination[1]+pose.destination[3]<=941);
  const file=`${output}/windsor-facepalm.png`;
  await fs.writeFile(file,Buffer.from(pose.png,'base64'));screenshots.push(file);
 }
 if(scene.runtime_id==='toya-farm'){
  const paint=await page.evaluate(()=>({samples:window.__v3IcecreamPaintSamples,held:window.__v3IcecreamHeld}));
  const expected=Object.values(icecreamArt.poses).map(pose=>[pose.x,0,icecreamArt.width,icecreamArt.height]).sort((a,b)=>a[0]-b[0]);
  check('Ice-cream direction paints exactly two complete bodies and no empty-handed duplicates',paint.samples.length>0&&paint.samples.every(sample=>sample.bodies.length===2&&sample.ordinaryBodyCount===0&&JSON.stringify(sample.bodies.map(body=>body.source).sort((a,b)=>a[0]-b[0]))===JSON.stringify(expected)));
  const file=`${output}/toya-icecream-held.png`;await fs.writeFile(file,Buffer.from(paint.held.png,'base64'));screenshots.push(file);
  await fs.writeFile(`${output}/icecream-paint.json`,JSON.stringify({samples:paint.samples,actors:{player:paint.held.player,companion:paint.held.companion}},null,2));
  for(const actor of [paint.held.player,...(paint.held.actorCount>1?[paint.held.companion]:[])]){
   const k=activityContactScale('toya-farm','floor',actor.y),rect={x:actor.x-80*k,y:actor.y-150*k,w:160*k,h:130*k};
   const encoded=await page.evaluate(async({png,rect})=>{const image=new Image();image.src='data:image/png;base64,'+png;await image.decode();const canvas=document.createElement('canvas');canvas.width=Math.ceil(rect.w);canvas.height=Math.ceil(rect.h);canvas.getContext('2d').drawImage(image,rect.x,rect.y,rect.w,rect.h,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/png').split(',')[1];},{png:paint.held.png,rect});
   const path=`${output}/toya-icecream-${actor.id}-held-grip.png`;await fs.writeFile(path,Buffer.from(encoded,'base64'));screenshots.push(path);
  }
  await page.waitForTimeout(3300);
  check('The cones stay in hand after the conversation', (await state(page)).scriptPresentation.effects.icecream==='in-use');
  await capture(page,'toya-icecream-held-after-dialogue');
  const {player}=await state(page);
  await click(page,{x:player.x+100,y:player.y});
  await page.waitForFunction(()=>!window.__NE__.snapshot().scriptPresentation.icecream
    &&!window.__v3CurrentImageDraws.some(draw=>draw.assetIds.includes('icecreamHolding')));
  check('Actual pointer movement resumes empty-handed exploration',true);
 }
 if(section.id==='weekend'){
  await page.waitForTimeout(3300);
  const seated=await state(page);
  check('The Goblet beers stay while both characters remain seated',seated.scriptPresentation.effects.beers==='in-use'&&seated.player.pose==='sit'&&seated.companion.pose==='sit');
  await capture(page,'modena-beers-in-use');
  await page.keyboard.press('d');
  await page.waitForFunction(()=>{
   const state=window.__NE__.snapshot();
   return state.stage==='together'&&typeof state.scriptPresentation.effects.beers==='number';
  });
  await page.waitForFunction(()=>{
   const remaining=window.__NE__.snapshot().scriptPresentation.effects.beers;
   return remaining<=1620&&remaining>=1380;
  });
  await capture(page,'modena-beers-released-mid-fade');
  await page.waitForFunction(()=>window.__NE__.snapshot().scriptPresentation.effects.beers===undefined);
  check('The Goblet beers clear after the characters finish standing',true);
 }
 if(section.id==='sushi'){
  const gestures=await page.evaluate(()=>window.__v3MealGestures);
  for(const item of gestures){
   const file=`${output}/osaka-seated-${item.frame}.png`;
   await fs.writeFile(file,Buffer.from(item.png,'base64'));screenshots.push(file);
  }
  check('Osaka shows the seated drinking, eating and translation poses', ['drink','eat','translate'].every(id=>gestures.some(g=>g.frame===id)));
  const painted=await page.evaluate(()=>window.__v3SushiFrames);
  for(const item of painted){seenFrames.sushi.add(item.frame);const file=`${output}/osaka-sushi-steal-${item.frame}.png`;await fs.writeFile(file,Buffer.from(item.png,'base64'));if(!screenshots.includes(file))screenshots.push(file);}
  check('Osaka: every sushi pose is an actual complete sheet draw',JSON.stringify(painted.map(item=>item.frame))===JSON.stringify([0,1,2]));
 }
 if(section.id==='canal')check('Canal uses the registered city pointing gesture',seenBeats.has('point'));
 if(section.id==='dinner')check('The four dinner guests cover their ears after the shout',seenBeats.has('ears'));
 if(section.id==='visit'||section.id==='book'){
  if(section.id==='book'){
   await page.waitForTimeout(2100);
   const seated=await state(page);
   check('Walking before the reading timer ends closes the book',seated.player.pose==='sit'&&seated.scriptPresentation.readingPhase==='reading');
   await capture(page,'long-walk-book-open-and-held');
   await click(page,{x:620,y:790});
   await page.waitForFunction(()=>window.__NE__.snapshot().scriptPresentation.readingPhase==='closing');
   const closing=await state(page);
   check('Enrico remains seated while closing',closing.player.pose==='sit'&&closing.player.x===seated.player.x);
   await page.waitForFunction(()=>window.__NE__.snapshot().player.x>540);
   check('The original click moves Enrico after he stands',!(await state(page)).scriptPresentation.effects.book);
  }
  const isBook=section.id==='book',painted=await page.evaluate(isBook=>isBook?window.__v3ReadingFrames:window.__v3TimelapseFrames,isBook);
  for(const item of painted){seenFrames[isBook?'reading':'timelapse'].add(item.frame);const file=`${output}/${isBook?'long-walk-book-':'turin-timelapse-frame-'}${item.frame}.png`;await fs.writeFile(file,Buffer.from(item.png,'base64'));if(!screenshots.includes(file))screenshots.push(file);}
  const expectedFrames=isBook?['opening','reading','closing']:Array.from({length:section.beats.find(beat=>beat.action==='timelapse').action_options.frames},(_,i)=>i);
  check(`${isBook?'Long Walk':'Turin'}: all authored poses are actual complete sheet draws`,JSON.stringify(painted.map(item=>item.frame))===JSON.stringify(expectedFrames));
  if(isBook)check('Reading phases draw the correct whole closed/open illustrations',painted.every(item=>{
   const expected=readingArt.frames[item.frame==='reading'?1:0].source;return JSON.stringify(item.source)===JSON.stringify([expected.x,expected.y,expected.w,expected.h]);
  }));

 }
 const ledger=final.script.directionLedger.filter(item=>item.sectionId===section.id),directions=section.beats.filter(beat=>beat.type==='direction');
 check(`${scene.runtime_id}/${section.id}: preserves all ordered stage directions`,JSON.stringify(ledger.map(item=>item.text))===JSON.stringify(directions.map(beat=>beat.text)));
 check(`${scene.runtime_id}/${section.id}: preserves existing memory IDs`,JSON.stringify(final.memories)===JSON.stringify(['future-memory']));
 if(!replay)sections.push({sceneId:scene.runtime_id,sectionId:section.id,availability:'played',speech,directions:ledger});
 await page.waitForTimeout(100);await capture(page,`post-${scene.runtime_id}-${section.id}${replay?'-replay':''}`);
 if(scene.runtime_id==='toya-lake'){
  const s=await state(page),k=activityContactScale('toya-lake','boat',s.player.y);
  await captureRegion(page,'toya-canoe-paddle-grips',{x:s.player.x-160*k,y:s.player.y-150*k,w:320*k,h:120*k});
 }
 if(scene.runtime_id==='toya-farm'){
  const s=await state(page);for(const actor of [s.player,...(s.actorCount>1?[s.companion]:[])]){
   const k=activityContactScale('toya-farm','floor',actor.y);await captureRegion(page,`toya-icecream-${actor.id}-grip`,{x:actor.x-80*k,y:actor.y-135*k,w:160*k,h:120*k});
  }
  await collectDraws(page,scene.runtime_id,final.storyFlowIndex);collectedPages.delete(page);
  await openGame(page);await visitJourney(page,'toya-farm');
  await page.waitForFunction(()=>window.__v3CurrentImageDraws.length>0);
  check('Reloaded legacy ice-cream observation preserves progress without held cones',(await state(page)).observations.includes('icecream')&&!(await state(page)).scriptPresentation.icecream&&!(await page.evaluate(()=>window.__v3CurrentImageDraws.some(draw=>draw.assetIds.includes('icecreamHolding')))));
  await capture(page,'toya-farm-reloaded-empty-hands');
 }
 const sectionChoiceVisible = snapshot => snapshot.interactions.some(item => item.sequence === section.id && item.enabled);
 if (final.platformer) {
  await page.keyboard.press('x');
  await page.waitForFunction(() => !window.__NE__.snapshot().platformer && !window.__NE__.snapshot().transitioning);
  check(`${scene.runtime_id}/${section.id}: leaving an unfinished activity keeps its choice`, sectionChoiceVisible(await state(page)));
 } else if (section.interactions.length && (section.trigger !== 'entry' || replay)) {
  check(`${scene.runtime_id}/${section.id}: completed choice is removed`, !sectionChoiceVisible(final));
 } else if (section.trigger === 'entry' && section.beats.some(beat=>beat.entry_only)) {
  check(`${scene.runtime_id}/${section.id}: authored repeat is available after the opening`, sectionChoiceVisible(final));
 }
}
try{
 for(const [flowIndex,step] of master.story_flow.entries()){
  if(step.type!=='scene')continue;
  if(requested&&!requested.includes(step.runtime_id))continue;
  const scene=sources.find(scene=>scene.runtime_id===step.runtime_id),page=await createPage(step.runtime_id,flowIndex);
  const arrival=await state(page);
  check(`${step.runtime_id}: both travel arrows are visible on arrival`,arrival.interactions.filter(item=>item.kind==='<'||item.kind==='>').length===2);
  await capture(page,`${String(flowIndex).padStart(2,'0')}-${step.runtime_id}-arrival`);
  const closing=scene.sections.some(section=>step.sections.includes(section.id)&&section.trigger==='exit');
  const focused=!!closing||['modena-2019','turin-apartment','windsor-long-walk','osaka-sushi','vonder-common'].includes(step.runtime_id);
  if(focused)await startMovie(page);
  const actions=`${String(flowIndex).padStart(2,'0')}-${step.runtime_id}-actions`;
  for(const id of step.sections){
   const section=scene.sections.find(section=>section.id===id);
   if(section.trigger==='exit')await capture(page,actions);
   await play(page,scene,section);
   if(section.beats.some(beat=>beat.entry_only))await play(page,scene,section,true);
  }
  if(!closing)await capture(page,actions);
  if((await state(page)).transitioning)await page.waitForFunction(()=>!window.__NE__.snapshot().transitioning);
  if(focused)await finishMovie(page,step.runtime_id+'-staged-story');
  await collectDraws(page,step.runtime_id,flowIndex);
  if(step.runtime_id==='turin-apartment'){
   const drawn=id=>page.waitForFunction(id=>window.__v3CurrentImageDraws?.some(draw=>draw.assetIds.includes(id)),id);
   await drawn('enricoTurin');
   await page.keyboard.press('d',{delay:300});
   await capture(page,'turin-grown-after-montage');
   await openGame(page);await page.getByRole('button',{name:'Continue',exact:true}).click();
   await page.waitForFunction(()=>{const s=window.__NE__.snapshot();return s.sequence==='news'&&!s.transitioning;});
   await drawn('enrico');
   check('Continue replays the Turin opening', !(await state(page)).script.completedSectionIds.includes('visit'));
   await finishScript(page,{timeoutMs:60000});
   await drawn('enricoTurin');
   await capture(page,'turin-grown-after-continue');
   await click(page,{x:1608,y:500});
   await page.waitForFunction(()=>!!window.__NE__.snapshot().interlude);
   while((await state(page)).interlude){
    if((await state(page)).interlude?.line)await page.keyboard.press('e');
    else await page.waitForTimeout(60);
   }
   await page.waitForFunction(()=>{const s=window.__NE__.snapshot();return s.scene==='wembley-olympic-way'&&!s.transitioning;});
   await drawn('enrico-city');
   check('Wembley uses the regular city appearance after Turin',!(await page.evaluate(()=>window.__v3CurrentImageDraws.some(draw=>draw.assetIds.includes('enricoTurin')))));
   await capture(page,'wembley-after-turin');
   await visitJourney(page,'turin-apartment',flowIndex);
   await click(page,{x:1536,y:64});
   await page.waitForFunction(()=>{const s=window.__NE__.snapshot();return s.script.currentSectionId==='news'&&!s.transitioning;});
   await drawn('enrico');
   check('Replay starts Turin with the original haircut',!(await state(page)).script.completedSectionIds.includes('visit'));
   await capture(page,'turin-replay-before-montage');
  }
  await page.close();
 }
 check('Every requested setting and source section renders in the actual browser',new Set(drawPages.map(item=>item.sceneId)).size===(requested?.length??17)&&sections.length===sources.filter(scene=>!requested||requested.includes(scene.runtime_id)).reduce((count,scene)=>count+scene.sections.length,0));
 if(!requested||requested.includes('turin-apartment'))check('Turin paints all five authored timelapse frames',JSON.stringify([...seenFrames.timelapse])===JSON.stringify([0,1,2,3,4]));
 if(!requested||requested.includes('windsor-long-walk'))check('Silent book paints opening, reading and closing',JSON.stringify([...seenFrames.reading])===JSON.stringify(['opening','reading','closing']));
 if(!requested||requested.includes('osaka-sushi'))check('Osaka paints all three complete coordinated sushi-steal poses',JSON.stringify([...seenFrames.sushi])===JSON.stringify([0,1,2]));
 const allDraws=drawPages.flatMap(page=>page.draws);
 check('All actual image draws resolve to runtime asset IDs',allDraws.every(draw=>draw.assetId!=='@unregistered-image'));
 if(!requested)check('Water walking atlases are never drawn in the full source traversal',!allDraws.some(draw=>draw.assetIds.some(id=>['nur-water','enrico-water'].includes(id))));
 check('No browser script errors or missing assets',errors.length===0&&missing.length===0,{errors,missing});
}catch(error){
 checks.push({name:'Browser story traversal',pass:false,error:String(error)});console.error(error);process.exitCode=1;
 if(activePage&&!activePage.isClosed()){
  try{await activePage.waitForFunction(()=>!!window.__NE__,undefined,{timeout:10000});await capture(activePage,'failure');await fs.writeFile(`${output}/failure-state.json`,JSON.stringify(await state(activePage)??null,null,2));}
  catch(e){console.error('Could not inspect failed browser state:',String(e));}
 }
}finally{
 if(activePage&&!activePage.isClosed())try{const current=await state(activePage);await collectDraws(activePage,current?.scene??'failure',current?.storyFlowIndex??-1);}catch{}
 const actualDraws=drawPages.flatMap(page=>page.draws),observedAssetIds=[...new Set(actualDraws.flatMap(draw=>draw.assetIds))].sort();
 const drawTrace={host,url:base.href,sourceHash,scope:requested??'all17-source-flow',atlasLayout,assetFiles:runtimeAssets,
  observedAssetIds,declaredButNeverDrawn:Object.keys(runtimeAssets).filter(id=>!observedAssetIds.includes(id)),
  totalDraws:actualDraws.reduce((sum,draw)=>sum+draw.draws,0),uniqueDrawRecords:actualDraws.length,pages:drawPages};
 await fs.writeFile(`${output}/draw-assets.json`,JSON.stringify(drawTrace,null,2));
 await fs.writeFile(`${output}/story-report.json`,JSON.stringify({host,url:base.href,viewport,requestedScenes:requested,portableArtifact,sourceHash,total:checks.length,passed:checks.filter(item=>item.pass).length,sections,frameEvidence:Object.fromEntries(Object.entries(seenFrames).map(([key,value])=>[key,[...value]])),checks,errors,missing,screenshots,recordings},null,2));
 await browser.close();
}
