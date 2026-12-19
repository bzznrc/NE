/** Actual host scale inspection. Journey opens each location and render-only
 * poses leave the live actors and saved progress untouched. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { launchBrowser, openGame } from '../scripts/browser-tool.mjs';
import {bundle} from '../scripts/build-portable.mjs';
import {finishScript,visitJourney} from './story-driver.mjs';

const out=process.env.NE_SCALE_OUTPUT??'tests/results/production-polish/scale';
fs.mkdirSync(out,{recursive:true});
const {sceneList}=vm.runInNewContext(bundle('src/content/scenes.ts'));
const {Navigation}=vm.runInNewContext(bundle('src/systems/Navigation.ts'));
const browser=await launchBrowser();
const context=await browser.newContext({viewport:{width:1672,height:941},deviceScaleFactor:1});
await context.routeWebSocket('**',socket=>{socket.onMessage(()=>{});});
const base=process.env.NE_URL??'http://127.0.0.1:5173';
const checks=[],captures=[],errors=[];
let currentScene='';

function positions(location){
  const nav=new Navigation(location.walkArea,location.obstacles,location.width,location.height);
  const points=[...nav.nodes];
  for(let y=0;y<location.height;y+=5)for(let x=0;x<location.width;x+=4)if(nav.walkable({x,y}))points.push({x,y});
  const low=Math.min(...points.map(point=>point.y)),high=Math.max(...points.map(point=>point.y));
  return [.08,.5,.92].map(fraction=>{
    const y=low+(high-low)*fraction;
    const row=points.filter(point=>Math.abs(point.y-y)<6);
    return row.sort((a,b)=>Math.abs(a.x-840)-Math.abs(b.x-840))[0]
      ??points.sort((a,b)=>Math.abs(a.y-y)-Math.abs(b.y-y))[0];
  });
}

try{
  for(const scene of sceneList.filter(scene=>!process.env.NE_SCENE||scene.location.id===process.env.NE_SCENE)){
    const location=scene.location,page=await context.newPage();
    currentScene=location.id;
    page.on('pageerror',error=>errors.push(String(error)));
    page.on('response',response=>{if(response.status()>=400)errors.push(`${response.status()} ${response.url()}`);});
    const url=new URL(base);
    url.searchParams.set('review','scale');
    await openGame(page, url.href);
    await visitJourney(page,location.id);
    await page.waitForFunction(()=>!!window.__NE_SCALE_REVIEW__);
    await finishScript(page);
    await page.waitForFunction(()=>!window.__NE__.snapshot().scriptPresentation.effects.seasons);
    // The Long Walk opening leaves the book at its seat. Resume ordinary
    // walking before sampling floor depths, as a player would.
    const reading=await page.evaluate(()=>window.__NE__.snapshot().scriptPresentation.reading);
    if(reading){
      await page.keyboard.down('d');
      try { await page.waitForFunction(()=>!window.__NE__.snapshot().scriptPresentation.reading); }
      finally { await page.keyboard.up('d'); }
      await page.waitForFunction(()=>window.__NE__.snapshot().player.pose==='idle');
    }
    if(scene.activity==='seated-meal'||scene.fixedSeating){
      const file=`${out}/${location.id}-seated-family.jpg`;
      await page.screenshot({path:file,type:'jpeg',quality:86});
      captures.push({scene:location.id,presentation:'authored fixed seating',label:'Seated contacts',file});
    }else{
      const samples=positions(location);
      const capture=async(who,point,depth,facing)=>{
        const before=await page.evaluate(()=>window.__NE__.snapshot());
        const ok=await page.evaluate(({who,point,facing})=>window.__NE_SCALE_REVIEW__.pose(who,point,facing),{who,point,facing});
        assert.equal(ok,true);
        await page.waitForTimeout(60);
        const after=await page.evaluate(()=>window.__NE__.snapshot());
        assert.equal(after.player.id,before.player.id);
        assert.deepEqual(after.memories,before.memories);
        assert.deepEqual(after.player,before.player);
        const suffix=facing==='left'?'-left':'';
        const file=`${out}/${location.id}-${who}-${depth}${suffix}.jpg`;
        await page.screenshot({path:file,type:'jpeg',quality:86});
        captures.push({scene:location.id,who,depth,facing,point,presentation:scene.activity==='canoe'?'whole-craft waterline':'render-only floor pose',file});
      };
      for(const who of ['nur','enrico']){
        for(const [index,point]of samples.entries())await capture(who,point,['far','middle','near'][index],'right');
        for(const index of [0,2])await capture(who,samples[index],['far','middle','near'][index],'left');
      }
      if(location.id==='modena-2019'||location.id==='amsterdam-canal'){
        for(const who of ['nur','enrico'])for(const facing of ['left','right'])await capture(who,location.spawn,'arrival',facing);
      }
    }
    checks.push({name:location.id+': calibrated scene capture',pass:true});
    await page.close();
  }
  checks.push({name:'Actual host scale captures have no runtime errors or missing assets',pass:errors.length===0});
}catch(error){checks.push({name:currentScene+': inspection completes',pass:false,error:String(error)});process.exitCode=1;}
finally{
  await context.close();await browser.close();
  const reportFile=`${out}/report.json`;
  const result={host:'actual localhost Phaser',inspectionOnly:true,total:checks.length,passed:checks.filter(check=>check.pass).length,checks,captures,errors};
  if(process.env.NE_SCENE&&fs.existsSync(reportFile)){
    const previous=JSON.parse(fs.readFileSync(reportFile,'utf8'));
    result.captures=previous.captures.filter(capture=>capture.scene!==process.env.NE_SCENE).concat(captures);
    result.checks=previous.checks.filter(check=>!check.name.startsWith(process.env.NE_SCENE+':')&&!check.name.startsWith('Actual host')).concat(checks);
    result.total=result.checks.length;result.passed=result.checks.filter(check=>check.pass).length;
  }
  fs.writeFileSync(reportFile,JSON.stringify(result,null,2));
  console.log(JSON.stringify({captures:result.captures.length,passed:result.passed,total:result.total,errors,out:path.resolve(out)}));
}
