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
  await journeyByTouch();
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
      const label = await page.evaluate(name => window.sceneLabels.find(item => item.label === name), first.label);
      await marker({marker: {x:label.x, y:label.y-6}});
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

// A native swipe must move the list without selecting the stop under the finger.
// Exercise the same list from the title and from a running conversation.
async function journeyByTouch() {
  const menu = page.getByRole('dialog', {name:'Journey'});
  const list = menu.getByRole('listbox');
  const stops = list.getByRole('option');
  const control = name => menu.getByRole('button', {name,exact:true});
  const client = await ctx.newCDPSession(page);
  async function swipe(up) {
    const {x,y,width,height} = await list.boundingBox();
    const drag = (type,t) => client.send('Input.dispatchTouchEvent', {type,
      touchPoints: t === undefined ? [] : [{id:1,x:x+width/2,y:y+height*(up ? .84-.68*t : .16+.68*t)}]});
    await drag('touchStart',0);
    for(let i=1;i<=8;i++) await drag('touchMove',i/8);
    await drag('touchEnd');
    // Let inertial scrolling finish before the next gesture or a button tap.
    await list.evaluate(l => new Promise(resolve => {
      let y=l.scrollTop, stable=0;
      const frame=()=>{
        stable=l.scrollTop===y ? stable+1 : 0;
        y=l.scrollTop;
        if(stable>=5) resolve(); else requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    }));
  }
  for(const [width,height] of [[768,1024],[1180,820]]) {
    await page.setViewportSize({width,height});
    await page.getByRole('button',{name:'Journey',exact:true}).tap();
    await menu.waitFor();
    assert.equal(await stops.count(),18);
    assert.equal(await menu.locator('img').count(),0);
    const start = (await state()).journey.selectedFlowIndex;
    const go = await control('Go').boundingBox();
    assert.ok(go.y+go.height <= height && go.x+go.width <= width,'fixed footer fits on screen');
    assert.equal(await menu.getByRole('button').count(),2);
    for(const button of [control('Close'),control('Go'),stops.first()]) {
      assert.ok((await button.boundingBox()).height >= 44);
    }
    const thumb=menu.locator('.journey-thumb');
    const top=await thumb.boundingBox();
    assert.ok(top.height>0);
    await page.screenshot({path:output+'/journey-top-'+width+'.png'});
    await swipe(true);
    await page.waitForFunction(()=>document.querySelector('.journey-places').scrollTop > 50);
    const fullyVisible = () => stops.last().evaluate(row =>
      row.getBoundingClientRect().bottom <= row.parentElement.getBoundingClientRect().bottom + 1);
    for(let n=0;n<6 && !await fullyVisible();n++) await swipe(true);
    assert.ok(await fullyVisible(), 'the final Amsterdam row is fully reachable by swiping');
    assert.ok((await thumb.boundingBox()).y>top.y);
    assert.equal((await state()).journey.selectedFlowIndex,start);
    assert.deepEqual(await control('Go').boundingBox(),go);
    assert.equal(await page.evaluate(()=>window.scrollY),0);
    await page.screenshot({path:output+'/journey-end-'+width+'.png'});
    if (width===768) {
      await swipe(false);
      await page.waitForFunction(()=>{
        const l=document.querySelector('.journey-places');
        return l.scrollTop+l.clientHeight<l.scrollHeight-50;
      });
      await control('Close').tap();
      await menu.waitFor({state:'hidden'});
      assert.equal((await state()).mode,'title');
    } else {
      await stops.last().tap();
      assert.equal((await state()).journey.selectedSceneId,'amsterdam-apartment');
      await control('Go').tap();
      await page.waitForFunction(()=>{
        const s=window.__NE__.snapshot();
        return s.scene==='amsterdam-apartment' && !s.transitioning && s.script.currentLine;
      });
    }
  }
  const {LIVE_UI} = vm.runInNewContext(bundle('src/ui/Interface.ts'),{matchMedia:()=>({matches:true})});
  const tap = r => marker({marker:{x:r.x+r.w/2,y:r.y+r.h/2}});
  const before = await state();
  await tap(LIVE_UI.music);
  assert.equal((await state()).music.muted,!before.music.muted);
  await tap(LIVE_UI.music);
  await tap(LIVE_UI.journey);
  await menu.waitFor();
  assert.equal(await stops.last().getAttribute('aria-selected'),'true');
  await swipe(false);
  await control('Close').tap();
  await menu.waitFor({state:'hidden'});
  assert.deepEqual((await state()).script.currentLine,before.script.currentLine);
  await client.detach();
  console.log('PASS Swipe in both directions, select, travel, Close and music using touch alone.');

  // The unmodified Resume selection must also start a fresh visit.
  for (const [width,height] of [[1180,820],[768,1024]]) {
    await page.setViewportSize({width,height});
    if (width===768) {
      await tap(LIVE_UI.journey);
      await control('Resume').tap();
      await page.waitForFunction(()=>{
        const s=window.__NE__.snapshot();
        return !s.transitioning && s.mode==='dialogue' && s.script.currentLine;
      });
      assert.deepEqual((await state()).script.currentLine,before.script.currentLine);
    }
    const ending=await finishScript(page);
    assert.equal(ending.scriptPresentation.passage?.title,'to a happy new life');
    await canvas.screenshot({path:output+'/ending-'+width+'.png'});
    await marker({marker:{x:836,y:470}});
    await page.waitForFunction(()=>!window.__NE__.snapshot().scriptPresentation.passage);
  }
  console.log('PASS Resume plays Amsterdam and the closing card a second time.');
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
