import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createServer } from 'node:http';
import { parseEnv } from 'node:util';
import { launchBrowser } from '../scripts/browser-tool.mjs';

const answer = (process.env.NE_GROUP_NAME ?? parseEnv(await fs.readFile('.env.local','utf8')).NE_GROUP_NAME).trim();
const output = 'tests/results/publish';
await fs.mkdir(output, {recursive:true});
const files = await fs.readdir('publish');
assert.deepEqual(files.sort(), ['group.png','index.html','matcha.png','nur.webp','piazza.webp','story.bin','trip.png','wallpaper.svg']);
const html = await fs.readFile('publish/index.html','utf8');
assert.ok(!html.toLowerCase().includes(answer.toLowerCase()));
assert.ok(!html.includes('window.NE_ASSETS=') && !html.includes('story-script-v3'));
const mime = {html:'text/html; charset=utf-8',svg:'image/svg+xml',webp:'image/webp',png:'image/png',bin:'application/octet-stream'};
const server = createServer(async (req,res)=>{
  const path = new URL(req.url,'http://localhost').pathname;
  const file = path === '/game/' ? 'index.html' : files.find(f=>path==='/game/'+f);
  if (!file) return res.writeHead(404).end();
  res.setHeader('content-type',mime[file.split('.').pop()]);
  res.end(await fs.readFile('publish/'+file));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser = await launchBrowser();
try {
  const page = await browser.newPage();
  const errors = [], downloads = [];
  page.on('pageerror',err=>errors.push(String(err)));
  page.on('request',req=>{ if (req.url().includes('story.bin')) downloads.push(req.url()); });
  const url = 'http://127.0.0.1:'+server.address().port+'/game/';
  await page.goto(url);
  const field = page.locator('#group-name');
  await field.waitFor();
  assert.equal(await page.locator('#entry h1').innerText(),'Login');
  assert.deepEqual(await page.locator('#entry h2').allTextContents(),['Nur','Rossella']);
  assert.ok(await page.locator('.reply p').textContent().then(s=>s.includes('Salve salvino!')));
  assert.equal(await page.locator('.reply .reaction svg').count(),2);
  assert.equal(await page.locator('.photo .reaction svg').count(),1);
  assert.ok(await page.locator('#entry img').evaluateAll(imgs=>imgs.every(img=>img.naturalWidth>0)));
  for (const [width,height] of [[1440,900],[390,844],[375,667],[320,568],[360,650],[844,390],[640,360],[960,540],[1280,720]]) {
    await page.setViewportSize({width,height});
    await page.waitForTimeout(140);
    await page.screenshot({path:output+'/chat-'+width+'.png'});
    const fit = await page.evaluate(()=>['form','.thread','.conversation'].map(s=>{
      const el=document.querySelector('#entry '+s);
      return [el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight];
    }));
    console.log(width,height,'overflow',JSON.stringify(fit));
    assert.ok(fit.every(([horizontal])=>horizontal<=1));
    if (height>=540) assert.ok(fit[2][1]<=1);
    const group = await page.locator('#entry img.group').boundingBox();
    assert.ok(group && group.width >= 30 && Math.abs(group.width - group.height) < 1);
    const panel=await page.locator('#entry .thread').boundingBox();
    assert.ok(panel.width<panel.height);
    if (fit[2][1]>1) {
      await page.locator('.conversation').evaluate(el=>el.scrollTop=el.scrollHeight);
      await page.screenshot({path:output+'/chat-end-'+width+'.png'});
      await page.locator('.conversation').evaluate(el=>el.scrollTop=0);
    }
  }
  assert.equal(await page.evaluate(()=>!!window.__NE__),false);
  assert.equal(await field.inputValue(),'');
  await field.fill('x'.repeat(answer.length));
  await page.keyboard.press('Enter');
  await page.waitForSelector('#group-name[aria-invalid="true"]');
  assert.equal(downloads.length,0);
  assert.equal(await page.evaluate(()=>!!window.__NE__),false);
  assert.equal(await page.evaluate(()=>localStorage.length),0);
  console.log('PASS Incorrect name leaves the game locked, no download or save');
  await page.screenshot({path:output+'/wrong.png'});
  await field.fill(answer);
  await page.getByRole('button',{name:'Conferma il nome del gruppo'}).click();
  await page.waitForFunction(()=>window.__NE__?.snapshot().mode==='title'&&!document.querySelector('#entry'),null,{timeout:60000});
  await page.screenshot({path:output+'/title.png'});
  await page.getByRole('button',{name:'New Game',exact:true}).click();
  await page.waitForFunction(()=>window.__NE__.snapshot().script.currentSectionId==='greet');
  console.log('PASS Group name opens the title and the game starts at the Modena greeting');
  const saved = await page.evaluate(()=>localStorage.getItem('ne.v06'));
  assert.ok(saved);
  await page.reload();
  await field.waitFor();
  assert.equal(await page.evaluate(()=>!!window.__NE__),false);
  await page.route('**/story.bin*',route=>route.fulfill({status:503}),{times:1});
  await field.fill(answer);
  await page.keyboard.press('Enter');
  await page.getByText('Connessione? Riprova.').waitFor();
  assert.equal(await page.evaluate(()=>!!window.__NE__),false);
  assert.equal(await page.evaluate(()=>localStorage.getItem('ne.v06')),saved);
  console.log('PASS Unavailable game stays locked and preserves the save for retry');
  await field.fill(answer.toLowerCase());
  await page.getByRole('button',{name:'Continue',exact:true}).waitFor({timeout:60000});
  assert.equal(downloads.length,3);
  assert.ok(downloads.every(u=>!u.toLowerCase().includes(answer.toLowerCase())));
  await page.getByRole('button',{name:'Continue',exact:true}).click();
  await page.waitForFunction(()=>window.__NE__.snapshot().mode!=='title');
  assert.deepEqual(errors,[]);
  console.log('PASS Reload locks again and lower case automatically unlocks Continue');
} finally { await browser.close(); server.close(); }
