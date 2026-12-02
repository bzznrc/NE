/** Focused real-input review of grip gestures and foreshortened joints. */
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { launchBrowser } from '../scripts/browser-tool.mjs';

const output=process.env.NE_CLIMB_EDGE_OUTPUT??'tests/results/climbing-edge-pass/developer';
await fs.mkdir(output,{recursive:true});
const browser=await launchBrowser(),context=await browser.newContext({viewport:{width:1672,height:941}});
await context.routeWebSocket('**',socket=>socket.onMessage(()=>{}));
await context.addInitScript(()=>{
 localStorage.setItem('ne.v06',JSON.stringify({version:6,sceneId:'castle-top-rope',storyFlowIndex:9,memories:[],visited:[],scenes:{}}));
 const clear=CanvasRenderingContext2D.prototype.clearRect;
 CanvasRenderingContext2D.prototype.clearRect=function(...args){
  if(this.canvas.width===1672&&this.canvas.height===941)window.__edgeSurface=this.canvas;
  return clear.apply(this,args);
 };
});
const page=await context.newPage(),errors=[],captures=[],states=[];
page.on('pageerror',error=>errors.push(String(error)));
const state=()=>page.evaluate(()=>window.__NE__.snapshot());
const wait=ms=>page.waitForTimeout(ms);
const capture=async name=>{
 await page.screenshot({path:`${output}/${name}.png`});captures.push(name);states.push({name,state:await state()});
};
const settled=()=>page.waitForFunction(()=>!window.__NE__.snapshot().timing.climb.motion);
const select=limb=>page.keyboard.press(String(limb));
const retry=async()=>{await page.keyboard.press('r');await page.keyboard.press('Enter');await wait(60);};
try{
 await page.goto(process.env.NE_URL??'http://127.0.0.1:5173/');
 await page.waitForFunction(()=>window.__NE__?.snapshot().scene==='castle-top-rope');
 await page.keyboard.press('t');await page.keyboard.press('Enter');
 await page.waitForFunction(()=>window.__NE__.snapshot().timing?.phase==='running');
 await page.evaluate(()=>{
  const chunks=[],recorder=new MediaRecorder(window.__edgeSurface.captureStream(30),{mimeType:'video/webm'});
  window.__edgeMovie={recorder,finished:new Promise(resolve=>{
   recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data);};
   recorder.onstop=async()=>resolve(Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer())));
  })};recorder.start();
 });
 await capture('00-supported');
 await page.keyboard.press('Space');await wait(120);await capture('01-hand-opening');await settled();await wait(40);
 await capture('02-hand-relaxed');
 let current=(await state()).timing.climb;
 assert.equal(current.limbs[0].hold,null);assert.equal(current.limbs[0].grip,0);assert.equal(current.limbs[0].loose,1);
 await page.keyboard.press('Space');await wait(140);await capture('03-hand-regripping');await settled();
 await capture('04-hand-held');assert.equal((await state()).timing.climb.limbs[0].hold,21);
 await retry();
 const commands=[[2,'Space'],[2,'ArrowUp'],[3,'Space'],[4,'ArrowUp'],[3,'ArrowRight'],[2,'ArrowLeft'],
  [3,'ArrowRight'],[3,'ArrowUp'],[1,'Space'],[1,'ArrowUp'],[1,'Space']];
 for(const [limb,key]of commands){await select(limb);await page.keyboard.press(key);await settled();await wait(25);}
 await select(2);await page.keyboard.press('ArrowDown');await wait(220);await capture('05-foreshortened-lower-reach');await settled();
 await capture('06-lower-reach-held');
 await retry();await select(3);await page.keyboard.press('Space');await wait(140);await capture('07-foot-releasing');await settled();
 await capture('08-foot-relaxed');await page.keyboard.press('Space');await wait(170);await capture('09-foot-regripping');await settled();
 await retry();await select(1);await page.keyboard.press('Space');await select(2);await page.keyboard.press('Space');
 await page.waitForFunction(()=>window.__NE__.snapshot().timing.failed);
 await wait(210);await capture('10-caught-fall-opening');await wait(330);await capture('11-caught-fall-relaxed');
 current=(await state()).timing.climb;assert.equal(current.falling,true);assert.ok(current.limbs.every(limb=>limb.hold===null));
 await page.setViewportSize({width:640,height:900});await retry();await capture('12-supported-640');
 await select(1);await page.keyboard.press('Space');await settled();await capture('13-relaxed-640');
 const bytes=await page.evaluate(async()=>{window.__edgeMovie.recorder.stop();return await window.__edgeMovie.finished;});
 await fs.writeFile(`${output}/grip-and-bend.webm`,Buffer.from(bytes));assert.ok(bytes.length>20000);assert.deepEqual(errors,[]);
 await fs.writeFile(`${output}/report.json`,JSON.stringify({errors,captures,states,recordedBytes:bytes.length},null,2));
 console.log(`PASS ${captures.length} live grip/bend/fall captures; ${bytes.length} recorded bytes; no browser errors`);
}finally{await browser.close();}
