/** One authored Castle painting, one route and two exactly registered views. */
import fs from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { launchBrowser } from '../scripts/browser-tool.mjs';
import { bundle } from '../scripts/build-portable.mjs';
import { finishScript } from './story-driver.mjs';

const output=process.env.NE_CASTLE_WALL_OUTPUT??'tests/results/castle-route-2026-12-02/developer';
const url=process.env.NE_URL??'http://127.0.0.1:5173/';
const {assets}=vm.runInNewContext(bundle('src/content/scenes.ts'));
await fs.mkdir(output,{recursive:true});
const browser=await launchBrowser(),context=await browser.newContext({viewport:{width:1672,height:941}});
await context.routeWebSocket('**',socket=>socket.onMessage(()=>{}));
await context.addInitScript(castlePath=>{
  localStorage.setItem('ne.v06',JSON.stringify({version:6,sceneId:'castle-top-rope',memories:[],visited:[],scenes:{}}));
  const clear=CanvasRenderingContext2D.prototype.clearRect,draw=CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.clearRect=function(...args){
    if(this.canvas.width===1672&&this.canvas.height===941){window.__wallSurface=this.canvas;window.__wallDraws=[];}
    return clear.apply(this,args);
  };
  CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
    if(this.canvas===window.__wallSurface&&typeof image.src==='string'&&(image.src.endsWith('/'+castlePath)||image.src===window.NE_ASSETS?.castleHall)){
      const m=this.getTransform();window.__wallDraws.push({args,matrix:[m.a,m.b,m.c,m.d,m.e,m.f],width:image.width,height:image.height});
    }
    return draw.call(this,image,...args);
  };
},assets.castleHall);
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
const snapshot=()=>page.evaluate(()=>window.__NE__.snapshot());
const captures=[];
async function capture(name){
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const result=await page.evaluate(()=>({png:window.__wallSurface.toDataURL('image/png').split(',')[1],draws:window.__wallDraws,snapshot:window.__NE__.snapshot()}));
  await fs.writeFile(`${output}/${name}.png`,Buffer.from(result.png,'base64'));delete result.png;captures.push({name,...result});return result;
}
try{
  await page.goto(url);await page.waitForFunction(()=>window.__NE__?.snapshot().scene==='castle-top-rope',{},{timeout:60000});
  await page.waitForTimeout(100);await finishScript(page);
  const hall=await capture('castle-room');assert.equal(hall.draws.length,1);assert.deepEqual(hall.draws[0].args,[0,0,1672,941]);
  const marker=hall.snapshot.interactions.find(item=>item.id==='climb'&&item.enabled);
  assert.ok(marker,'the authored central wall marker starts climbing');
  await page.mouse.click(marker.marker.x,marker.marker.y);
  await page.waitForFunction(()=>window.__NE__.snapshot().timing?.kind==='climb');
  // Let the authored camera transition finish before comparing its crop.
  await page.waitForTimeout(700);const zoom=await capture('castle-zoom');
  assert.equal(zoom.draws.length,1);assert.deepEqual(zoom.draws[0].args,[411,330,880,495,411,330,880,495]);
  assert.equal(zoom.draws[0].width,1672);assert.equal(zoom.draws[0].height,941);
  assert.equal(zoom.snapshot.timing.climb.holds.length,16);
  assert.equal(new Set(zoom.snapshot.timing.climb.holds.map(hold=>hold.y)).size,16);
  await page.keyboard.press('Enter');await page.keyboard.press('ArrowUp');await page.waitForTimeout(200);await capture('castle-reach');
  await page.waitForFunction(()=>!window.__NE__.snapshot().timing.climb.motion);
  await page.keyboard.press('x');await page.waitForFunction(()=>!window.__NE__.snapshot().timing);await page.waitForTimeout(700);
  const returned=await capture('castle-room-return');assert.equal(returned.snapshot.scene,'castle-top-rope');
  assert.equal(returned.draws.length,1);assert.deepEqual(returned.draws[0].args,[0,0,1672,941]);
  assert.deepEqual(errors,[]);
  await fs.writeFile(`${output}/report.json`,JSON.stringify({passed:true,url,asset:assets.castleHall,errors,captures},null,2));
  console.log('PASS shared Castle master, exact crop,16irregular colored holds, reach,room return');
}finally{await browser.close();}
