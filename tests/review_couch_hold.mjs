/** Read-only rendering audit driven through the real couch interaction. */
import assert from 'node:assert/strict';
import { finishScript, visitJourney } from './story-driver.mjs';
import fs from 'node:fs/promises';
import { launchBrowser, openGame } from '../scripts/browser-tool.mjs';
import { readMasterScriptSource } from '../scripts/script-source.mjs';
const url=new URL(process.env.NE_URL??'http://127.0.0.1:5173/');url.searchParams.delete('review');
const output=process.env.NE_COUCH_OUTPUT??'tests/results/couch-hold/developer';await fs.mkdir(output,{recursive:true});
const {document:master,sourceHash}=readMasterScriptSource();
const gamesIndex=master.story_flow.findIndex(step=>step.type==='scene'&&step.runtime_id==='vonder-apartment'&&step.sections.includes('games'));
const laterIndex=master.story_flow.findIndex(step=>step.type==='scene'&&step.runtime_id==='vonder-apartment'&&step.sections.includes('barilla'));
const browser=await launchBrowser(),context=await browser.newContext({viewport:{width:1672,height:941},deviceScaleFactor:1});
await context.routeWebSocket('**',socket=>socket.onMessage(()=>{}));
await context.addInitScript(()=>{
 window.__couchDraws=[];window.__couchOrdinary=[];window.__couchRaw=null;
 const clear=CanvasRenderingContext2D.prototype.clearRect,draw=CanvasRenderingContext2D.prototype.drawImage;
 CanvasRenderingContext2D.prototype.clearRect=function(...args){if(this.canvas.width===1672&&args[0]===0&&args[1]===0){window.__couchDraws=[];window.__couchOrdinary=[];}return clear.apply(this,args);};
 CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
  const result=draw.call(this,image,...args),src=image.src??'',asset=window.NE_ASSETS;
  if(this.canvas.width===1672){
   if(src.includes('couch-gaming.')||src===asset?.couchGaming){const m=this.getTransform();window.__couchDraws.push({source:args.slice(0,4),size:[image.width,image.height],transform:{a:m.a,d:m.d,e:m.e,f:m.f}});}
   if(args.length===8&&(/\/characters\/(?:nur|enrico)\.(?:png|webp)$/.test(src)||src===asset?.nur||src===asset?.enrico))window.__couchOrdinary.push(src.startsWith('data:')?'ordinary-body':src);
   if((src.includes('vonder-apartment.')||src===asset?.vonderHome)&&args.length===4&&window.__couchDraws.length===2&&!window.__couchRaw)window.__couchRaw=this.canvas.toDataURL('image/png').split(',')[1];
  }
  return result;
 };
});
const checks=[],errors=[],captures=[];let active;
function check(name,value){checks.push({name,pass:!!value});console.log(`${value?'PASS':'FAIL'} ${name}`);assert.ok(value,name);}
const state=page=>page.evaluate(()=>window.__NE__?.snapshot());
async function open(index){const page=await context.newPage();active=page;page.on('pageerror',error=>errors.push(String(error)));await page.addInitScript(index=>localStorage.setItem('ne.v06',JSON.stringify({version:6,sceneId:'vonder-apartment',storyFlowIndex:index,visited:[],memories:['future-memory'],scenes:{}})),index);await openGame(page, url.href);await visitJourney(page,'vonder-apartment',index);return page;}
async function click(page,point){const box=await page.locator('canvas').boundingBox();await page.mouse.click(box.x+point.x*box.width/1672,box.y+point.y*box.height/941);}
async function capture(page,name){const path=`${output}/${name}.png`;await page.screenshot({path});captures.push(path);}
try{
 for(const [name,width,height]of[['wide',1672,941],['small',640,400]]){
  const page=await open(gamesIndex);await page.setViewportSize({width,height});
  await finishScript(page);
  const point=(await state(page)).interactions.find(item=>item.sequence==='games');await click(page,point.marker);
  await page.waitForFunction(()=>window.__NE__?.snapshot().script.currentSectionId==='games'&&window.__couchDraws.length===2);
  await page.waitForTimeout(170);await capture(page,`gaming-${name}`);
  const evidence=await page.evaluate(()=>({draws:window.__couchDraws,ordinary:window.__couchOrdinary,raw:window.__couchRaw}));
  check(`${name}: two complete registered held-controller poses`,JSON.stringify(evidence.draws.map(item=>item.source))===JSON.stringify([[0,0,600,887],[600,0,590,887]]));
  check(`${name}: whole-pose runtime sheet is correctly packed`,evidence.draws.every(item=>item.size[0]===1190&&item.size[1]===887));
  check(`${name}: no duplicate empty-handed bodies`,evidence.ordinary.length===0);
  check(`${name}: one uniform source scale projects both bodies`,evidence.draws[0].transform.a===evidence.draws[1].transform.a&&evidence.draws.every(item=>item.transform.a===item.transform.d));
  check(`${name}: source and legacy memories remain intact`,(await state(page)).script.sourceHash===sourceHash&&JSON.stringify((await state(page)).memories)===JSON.stringify(['future-memory']));
  const rawPath=`${output}/gaming-${name}-before-text.png`;await fs.writeFile(rawPath,Buffer.from(evidence.raw,'base64'));captures.push(rawPath);
  if(name==='wide'){const box=await page.locator('canvas').boundingBox(),clip={x:box.x+850*box.width/1672,y:box.y+515*box.height/941,width:380*box.width/1672,height:120*box.height/941};const path=`${output}/gaming-grips-detail.png`;await page.screenshot({path,clip});captures.push(path);}
  for(let guard=0;guard<12&&!(await state(page)).platformer;guard++){await page.keyboard.press('e');await page.waitForTimeout(60);}
  await page.waitForFunction(()=>!!window.__NE__?.snapshot().platformer);await page.keyboard.press('x');await page.waitForFunction(()=>!window.__NE__?.snapshot().platformer&&window.__couchDraws.length===0);
  check(`${name}: activity exit clears seated rendering`,(await page.evaluate(()=>window.__couchDraws.length))===0);
  await capture(page,`after-exit-${name}`);await page.close();
 }
 const page=await open(laterIndex);await page.waitForTimeout(70);
 check('Later Barilla visit has ordinary floor actors and no gaming pose',!(await state(page)).interactions.some(item=>item.sequence==='games')&&(await page.evaluate(()=>window.__couchDraws.length))===0);
 await capture(page,'barilla-ordinary');await page.close();check('No browser script errors',errors.length===0);
}catch(error){checks.push({name:'Couch hold browser review',pass:false,error:String(error)});process.exitCode=1;console.error(error);if(active&&!active.isClosed())await capture(active,'failure');}
finally{await fs.writeFile(`${output}/review.json`,JSON.stringify({url:url.href,sourceHash,total:checks.length,passed:checks.filter(item=>item.pass).length,checks,errors,captures},null,2));await browser.close();}
