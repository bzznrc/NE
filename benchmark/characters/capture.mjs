import { launchBrowser,openGame } from '../../scripts/browser-tool.mjs';
import { visitJourney,finishScript } from '../../tests/story-driver.mjs';
import {fileURLToPath} from 'node:url';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const dest=new URL('review/',import.meta.url);
const browser=await launchBrowser();
const context=await browser.newContext({viewport:{width:1672,height:941},deviceScaleFactor:1});
const page=await context.newPage();
const errors=[];
page.on('pageerror', e=>{errors.push(e.message);console.error(e)});
page.on('response', r=>{if(r.status()>=400) console.error(r.status(),r.url())});
const state=()=>page.evaluate(()=>window.__NE__.snapshot());
const wait=ms=>page.waitForTimeout(ms);
async function pair(name) {
  await wait(850);
  const position=()=>page.evaluate(()=>window.__artStudy.game.actors.map(({id,x,y,pose,direction})=>({id,x,y,pose,direction})));
  const positions=await position();
  for(const side of ['before','after']){
    await page.evaluate(enable=>window.__artStudy.toggle(enable),side==='after');
    await wait(220);
    await page.screenshot({path:fileURLToPath(new URL(name+'-'+side+'.png',dest))});
    assert.deepEqual(await position(),positions);
    if(side==='after' && process.argv.includes('--filters')) {
      for (const value of [false,true]) {
        await page.evaluate(f=>{window.__artStudy.filter=f;window.__artStudy.revision++},value);
        await wait(230);
        if (!value) await page.screenshot({path:'tests/results/ne-art-benchmark/'+name+'-nearest.png'});
      }
    }
  }
  console.log(name,positions);
}
async function record(key,move){
  await page.evaluate(async()=>{
    const {surface}=window.__artStudy;
    const film=document.createElement('canvas');
    film.width=surface.width;film.height=surface.height;
    const ctx=film.getContext('2d',{alpha:false});
    const chunks=[];
    const recorder=new MediaRecorder(film.captureStream(30),{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:4800000});
    const ready=new Promise(resolve=>{
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
      recorder.onstop=()=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result.split(',')[1]);
        reader.readAsDataURL(new Blob(chunks,{type:'video/webm'}));
      };
    });
    const steps={};
    function paint(){
      ctx.drawImage(surface,0,0);
      for(const actor of window.__artStudy.game.actors){
        const {id,moving,walkDistance,x,y}=actor;
        if(!moving)continue;
        const phase=Math.floor(walkDistance/7)%8;
        steps[id]??={};
        steps[id][phase]??=[Math.round(x),Math.round(y)];
      }
    }
    const started = new Promise(ok=>{recorder.onstart=ok});
    const timer=setInterval(paint,1000/30);
    recorder.start();paint();await started;
    window.film={recorder,ready,steps,timer};
  });
  await wait(380);
  await move();
  await wait(640);
  const {video,steps}=await page.evaluate(async()=>{
    const {recorder,ready,timer,steps}=window.film;
    clearInterval(timer);recorder.stop();
    return {video:await ready,steps};
  });
  await fs.writeFile(new URL(key+'.webm',dest),Buffer.from(video,'base64'));
  console.log(key,JSON.stringify(steps));
  return steps;
}

try {
  await openGame(page,'http://127.0.0.1:4196/');
  await visitJourney(page,'modena-2019');
  await page.waitForFunction(()=>window.__NE__.snapshot().script.currentLine);
  console.log('entry',(await state()).script.currentLine);
  for(let n=0;n<18;n++) {
    const s=await state();
    if(s.stage==='seating'||s.stage==='conversation') break;
    await page.keyboard.press('e');await wait(105);
  }
  await page.waitForFunction(()=>window.__artStudy.game.actors.every(a=>a.pose==='sit'));
  await pair('modena-seated');
  await finishScript(page);
  await page.keyboard.press('ArrowLeft');
  await page.waitForFunction(()=>window.__artStudy.game.actors.every(a=>a.pose==='idle' && !a.moving));
  // Wait for the three-second beer fade before comparing the standing pair.
  await page.waitForFunction(()=>window.__artStudy.game.scriptPresentation.effects.beers===undefined);
  await pair('modena');
  if(!process.argv.includes('--still')) {
    for(const direction of ['Left','Right']){
      const steps=await record('walk-'+direction.toLowerCase(),async()=>{
        await page.keyboard.down('Arrow'+direction);await wait(2460);
        await page.keyboard.up('Arrow'+direction);
      });
      for (const id of ['nur','enrico']) assert.equal(Object.keys(steps[id]).length,8);
      console.log('gait phases', Object.entries(steps).map(([id,s])=>[id,Object.keys(s).length]));
    }
  }
  if(!process.argv.includes('--modena')) for(const [scene,key] of [['vonder-common','vonder'],['osaka-sushi','osaka']]){
    await visitJourney(page,scene);
    if(scene==='osaka-sushi') {
      for (const [phase,actor] of [['drink','enrico'],['eat','nur']]) {
        for(let i=0;i<32;i++) {
          const cue=await page.evaluate(()=>window.__artStudy.game.scriptPresentation.meal);
          if(cue.phase===phase && cue.speaker===actor && cue.elapsedMs<cue.durationMs)break;
          if((await state()).script.currentLine) await page.keyboard.press('e');
          await wait(60);
        }
        await wait(210);
        const cue=await page.evaluate(()=>window.__artStudy.game.scriptPresentation.meal);
        assert.ok(cue.phase===phase && cue.speaker===actor && cue.elapsedMs<cue.durationMs,JSON.stringify(cue));
        await page.screenshot({path:'tests/results/ne-art-benchmark/'+phase+'.png'});
      }
    }
    await finishScript(page,{timeoutMs:55000});
    await wait(900);
    await pair(key);
  }
  await visitJourney(page,'windsor-town');
  assert.equal(await page.evaluate(()=>Object.values(window.__artStudy.images).some(image=>image.study)),false);
  console.log('Original art restored outside the three benchmark rooms');
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}