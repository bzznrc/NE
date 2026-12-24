import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import { bundle } from '../scripts/build-portable.mjs';
import { launchBrowser, openGame } from '../scripts/browser-tool.mjs';
import { visitJourney, finishScript } from './story-driver.mjs';
const output = process.env.NE_TOUCH_OUTPUT ?? 'tests/results/polish/controls';
const scenes = ['vonder-common','castle-top-rope','tenerife-coast','vonder-apartment','turin-apartment','windsor-long-walk','windsor-town','toya-lake'];
const errors = [];
await fs.mkdir(output,{recursive:true});
const browser = await launchBrowser();
const ctx = await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:1024,height:768},deviceScaleFactor:1});
await ctx.routeWebSocket('**',socket=>socket.onMessage(()=>{}));
await ctx.addInitScript(()=>{
  const fill = CanvasRenderingContext2D.prototype.fillText;
  const clear = CanvasRenderingContext2D.prototype.clearRect;
  window.sceneLabels = [];
  CanvasRenderingContext2D.prototype.clearRect = function(...args) {
    if(this.canvas.width===1672&&this.canvas.height===941)window.sceneLabels=[];
    return clear.apply(this,args);
  };
  CanvasRenderingContext2D.prototype.fillText = function(label,x,y,...args) {
    if(this.canvas.width===1672&&this.canvas.height===941)window.sceneLabels.push({label,x,y,w:this.measureText(label).width});
    return fill.call(this,label,x,y,...args);
  };
});
const page = await ctx.newPage();
const state = () => page.evaluate(()=>window.__NE__.snapshot());
const canvas = page.locator('#game-root canvas').last();
const marker = async item => {
  const box=await canvas.boundingBox();
  const xy=[box.x+item.marker.x*box.width/1672,box.y+item.marker.y*box.height/941];
  return page.touchscreen.tap(...xy);
};
async function capture(scene){
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await page.waitForFunction(()=>window.__NE__.snapshot().rendering.dissolve===0);
  const choices=(await state()).interactions.filter(item=>item.action!=='travel');
  assert.ok(choices.length,scene+' no buttons');
  for(const [width,height] of [[768,1024],[1180,820]]) {
    await page.setViewportSize({width,height});
    await page.waitForFunction(expected=>expected.every(name=>window.sceneLabels.some(item=>item.label===name)),
      choices.map(item=>item.label));
    const labels=await page.evaluate(()=>window.sceneLabels);
    const target=labels.filter(l=>choices.some(item=>l.label===item.label)).sort((a,b)=>a.x-b.x);
    console.log(scene,width,target.map(item=>item.label));
    await canvas.screenshot({path:output+'/'+scene+'-'+width+'.png'});
    assert.equal(target.length,choices.length);
    let right=0;
    for (const {x,w} of target) {
      assert.ok(x-w/2-12>right&&x+w/2+12<1672,scene+' label overlap');
      right=x+w/2+12;
    }
  }
  return choices[0];
}
try {
  page.on('pageerror',e=>errors.push(e.message));
  await openGame(page,process.env.NE_URL??'http://127.0.0.1:5173/');
  assert.ok(await page.evaluate(()=>matchMedia('(hover: none)').matches));
  for (const scene of scenes) {
    await visitJourney(page,scene);
    await finishScript(page,{timeoutMs:60000});
    const first=await capture(scene);
    if(scene==='toya-lake'){
      assert.equal(first.label,'Paddle');
      await marker(first);
      await page.waitForFunction(()=>window.__NE__.snapshot().scriptPresentation.canoe && window.__NE__.snapshot().script.currentLine);
      const {paddlePads}=vm.runInNewContext(bundle('src/ui/ActivityInterface.ts'));
      const original=(await state()).script.currentLine;
      for(const [width,height] of [[768,1024],[1180,820]]){
        await page.setViewportSize({width,height});
        for(const {who,rect} of paddlePads){
          const before=(await state()).scriptPresentation.canoe;
          await marker({marker:{x:rect.x+rect.w/2,y:rect.y+rect.h/2}});
          const current=await state(), canoe=current.scriptPresentation.canoe;
          assert.ok(canoe.strokes[who]>before.strokes[who] && canoe.target>before.target);
          assert.deepEqual(current.script.currentLine,original);
        }
        await canvas.screenshot({path:output+'/paddling-'+width+'.png'});
      }
      console.log('PASS Both paddle buttons move their own seats without advancing dialogue');
    }
    if(scene==='turin-apartment'||scene==='vonder-common'){
      await marker(first);
      await page.waitForFunction(seq=>window.__NE__.snapshot().script.currentSectionId===seq,first.sequence);
      await finishScript(page,{timeoutMs:60000});
      const after=await capture(scene+'-second');
      assert.ok(!(await state()).interactions.some(item=>item.id===first.id));
      if(scene==='turin-apartment'){
        assert.equal(after.id,'stove');
        assert.equal(after.label,'Help Friso');
        await marker(after);
        await page.waitForFunction(seq=>window.__NE__.snapshot().script.currentSectionId===seq,after.sequence);
        await finishScript(page,{timeoutMs:60000});
      }
    }
  }
  await playTogether();
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}

// Dispatch real concurrent contacts on the canvas. No stage or player positions
// are injected, including for the head boost, checkpoint and shared exit.
async function playTogether() {
  await visitJourney(page, 'vonder-apartment');
  await finishScript(page);
  await marker((await state()).interactions.find(item => item.id === 'games'));
  await page.waitForFunction(() => window.__NE__.snapshot().sequence === 'games');
  await finishScript(page);
  await page.waitForFunction(() => window.__NE__.snapshot().platformer?.phase === 'practice'
    && !window.__NE__.snapshot().rendering.dissolve);
  const { platformPads, ACTIVITY_UI } = vm.runInNewContext(bundle('src/ui/ActivityInterface.ts'),
    { matchMedia: () => ({matches:true}) });
  for (const [width,height] of [[768,1024],[1180,820]]) {
    await page.setViewportSize({width,height});
    await page.waitForFunction(() => ['Nur','Enrico','Start','Leave'].every(name =>
      window.sceneLabels.some(item => item.label === name)));
    await canvas.screenshot({path:output+'/platformer-'+width+'.png'});
    const box = await canvas.boundingBox();
    assert.ok(platformPads.every(({rect}) => rect.w * box.width / 1672 >= 44 && rect.h * box.height / 941 >= 44));
  }
  const client = await ctx.newCDPSession(page);
  const box = await canvas.boundingBox();
  const point = (x, y) => ({x:box.x+x*box.width/1672, y:box.y+y*box.height/941});
  const coords = Object.fromEntries(platformPads.map(({key,rect})=>[key,point(rect.x+rect.w/2,rect.y+rect.h/2)]));
  const touch = (type,...keys) => client.send('Input.dispatchTouchEvent',{
    type,touchPoints:keys.map((key,id)=>({id,...coords[key]})),
  });
  const down = (...keys) => touch('touchStart',...keys);
  const up = () => touch('touchEnd');
  const tap = async key => { await down(key); await up(); };
  const again = async () => {
    const retry = ACTIVITY_UI.retry;
    const {x,y} = point(retry.x + retry.w / 2, retry.y + retry.h / 2);
    await page.touchscreen.tap(x,y);
    await page.waitForFunction(() => window.__NE__.snapshot().platformer?.phase === 'practice');
  };
  await down('a','w','arrowright','arrowup');
  await page.waitForFunction(() => {
    const [n,e] = window.__NE__.snapshot().platformer.players;
    return n.vx<0 && e.vx>0 && n.y<495 && e.y<495;
  },null,{timeout:3500});
  await canvas.screenshot({path:output+'/platformer-four-contacts.png'});
  await touch('touchCancel');
  await page.waitForFunction(() => window.__NE__.snapshot().platformer.players.every(p=>p.vx===0 && p.grounded));
  await again();
  await down('d');
  await page.waitForFunction(() => window.__NE__.snapshot().platformer.players[0].vx>0);
  await touch('touchMove','a');
  await page.waitForFunction(() => window.__NE__.snapshot().platformer.players[0].vx<0);
  await up();
  await again();
  console.log('PASS Both players can run and jump at once. Cancellation, sliding and restart work.');
  const until = predicate => page.waitForFunction(predicate,null,{timeout:7500});
  const stand = async (i,min,max) => {
    for(let n=0;n<28;n++) {
      const p=(await state()).platformer.players[i];
      if(p.x>=min && p.x<=max)return;
      const key = p.x<min ? (i?'arrowright':'d') : (i?'arrowleft':'a');
      await down(key);
      await page.waitForTimeout(Math.min(180,Math.max(28,Math.abs((min+max)/2-p.x)*3.9-10)));
      await up();
      await page.waitForFunction(i=>window.__NE__.snapshot().platformer.players[i].vx===0,i);
    }
    throw Error('Could not line up player '+i);
  };
  await stand(1,331,356);
  const x = (await state()).platformer.players[1].x;
  await stand(0,x-12,x+12);
  await tap('w');
  await until(()=>window.__NE__.snapshot().platformer.players[0].standingOn===1);
  await down('d','w');
  await until(()=>window.__NE__.snapshot().platformer.switch.active);
  await up();
  await until(()=>window.__NE__.snapshot().platformer.lift===385);
  await canvas.screenshot({path:output+'/platformer-lift.png'});
  await stand(0,600,627);
  await down('d','w');
  await until(()=>window.__NE__.snapshot().platformer.players[0].atExit);
  await up();
  await down('arrowright','arrowup');
  await until(()=>{const p=window.__NE__.snapshot().platformer.players[1];return p.grounded && p.x>486 && p.y===385;});
  await up();
  await until(()=>window.__NE__.snapshot().platformer.players[1].vx===0);
  await stand(1,600,627);
  await down('arrowright','arrowup');
  await until(()=>window.__NE__.snapshot().platformer?.phase==='complete');
  await up();
  await until(()=>window.__NE__.snapshot().couchReturnMs!==null);
  await canvas.screenshot({path:output+'/platformer-win.png'});
  console.log('PASS Touch-only boost, switch, lift and shared exit return both players to the sofa.');
}
