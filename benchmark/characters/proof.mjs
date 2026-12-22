import {launchBrowser} from '../../scripts/browser-tool.mjs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const file=s=>new URL(s,import.meta.url);
const browser=await launchBrowser();
try {
  const page=await browser.newPage({viewport:{width:1640,height:1200},deviceScaleFactor:1});
  await page.goto(file('sheet.html').href);
  assert.ok(await page.evaluate(()=>[...document.images].every(i=>i.naturalWidth>0)));
  await page.locator('main').screenshot({path:fileURLToPath(file('review/poses.png'))});
  for(const name of ['left','right']){
    const {filmstrip,duration}=await page.evaluate(async ({url,name})=>{
      const v=document.createElement('video');v.muted=true;
      v.src=url;document.body.append(v);
      await new Promise((ok,fail)=>{v.onloadedmetadata=ok;v.onerror=fail});
      const seek=t=>new Promise((ok,fail)=>{v.onseeked=ok;v.onerror=fail;v.currentTime=t});
      if(!Number.isFinite(v.duration))await seek(1e9);
      const canvas=document.createElement('canvas');
      canvas.width=1392;canvas.height=840;
      const ctx=canvas.getContext('2d');
      for(let i=0;i<6;i++) {
        const f=[.13,.26,.34,.56,.67,.84][i];
        await seek(v.duration*f);
        const t=Math.max(0,Math.min(1,(v.currentTime-.38)/2.46));
        const first=name==='left'?852-405*t:449+405*t;
        const x=first+(name==='left'?90:90-51*Math.min(1,t*1.6));
        ctx.drawImage(v,Math.round(x)-232,535,464,280,i%3*464,Math.floor(i/3)*280,464,280);
      }
      await seek(.08);await v.play();
      for(let i=0;i<3;i++){
        await new Promise(ok=>setTimeout(ok,600));
        ctx.drawImage(v,0,0,1672,941,i*464,560,464,261);
      }
      return {duration:v.duration,filmstrip:canvas.toDataURL().split(',')[1]};
    },{url:'data:video/webm;base64,'+await fs.readFile(file('review/walk-'+name+'.webm'),'base64'),name});
    console.log("source duration",duration);
    assert.ok(duration > 2.5 && duration < 6, name);
    await fs.writeFile('tests/results/ne-art-benchmark/'+name+'.png', Buffer.from(filmstrip,'base64'));
  }
  await page.goto(file('index.html').href);
  for (const id of ['Vonder','Modena','Goblet','Osaka']) {
    await page.getByRole('button',{name:id,exact:true}).click();
    for(const version of ['Release','Study']){
      await page.getByRole('button',{name:version,exact:true}).click();
      await page.locator('#scene').evaluate(el=>el.decode());
      assert.equal(await page.locator('#scene').evaluate(el=>el.naturalWidth),1672);
      assert.equal(await page.locator('#scene').getAttribute('alt'),id+' \u00b7 '+version);
    }
  }
  assert.equal(await page.evaluate(()=>document.querySelectorAll('video').length),2);
  console.log('All 8 comparisons loaded');
}finally{await browser.close()}