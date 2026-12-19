/** Compare the delivered build and portable embeds with the exact asset map. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { portableAssets } from './portable-assets.mjs';
import { loginFiles } from './login.mjs';
import { bundle } from './build-portable.mjs';

const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const {assets}=vm.runInNewContext(bundle('src/content/scenes.ts'));
const output=process.env.NE_DELIVERY_OUTPUT??'tests/results/visual-pass-20261202/delivery.json';
const base=process.env.NE_URL??'http://127.0.0.1:4173/';
const checks=[];
const check=(name,pass)=>{checks.push({name,pass:!!pass});if(!pass)throw Error(name);};
const html=await fs.readFile('preview/PLAY.html','utf8');
const embedded=await portableAssets(html);
const files=await fs.readdir('dist',{recursive:true});
const assetFiles=[...new Set(Object.values(assets))];
const builtFiles=files.map(file=>file.replaceAll('\\','/')).filter(file=>file.startsWith('assets/')&&!file.endsWith('.js')&&!file.endsWith('.css'));
const delivered=[];
try {
  check('Portable contains exactly the registered asset IDs',JSON.stringify(Object.keys(embedded).sort())===JSON.stringify(Object.keys(assets).sort()));
  const actualFiles=[];
  for(const file of builtFiles)if((await fs.stat('dist/'+file)).isFile())actualFiles.push(file);
  check('Production ships exactly the active asset files',JSON.stringify(actualFiles.sort())===JSON.stringify(assetFiles.sort()));
  for(const file of ['index.html','story.bin',...Object.keys(loginFiles),...files.filter(file=>/\.(js|css)$/.test(file)).map(file=>file.replaceAll('\\','/')),...assetFiles]){
    const bytes=await fs.readFile('dist/'+file);
    const response=await fetch(new URL(file,base));
    const served=Buffer.from(await response.arrayBuffer());
    check('Served production bytes match: '+file,response.ok&&hash(bytes)===hash(served));
  }
  for(const [id,file]of Object.entries(assets)){
    const source=await fs.readFile('public/'+file),built=await fs.readFile('dist/'+file);
    const prefix=`data:image/${path.extname(file)==='.webp'?'webp':'png'};base64,`;
    check('Correct portable format and exact bytes: '+id,embedded[id].startsWith(prefix)&&hash(source)===hash(built)&&hash(Buffer.from(embedded[id].slice(prefix.length),'base64'))===hash(source));
    delivered.push({id,file,bytes:source.length,sha256:hash(source)});
  }
} finally {
  await fs.mkdir(path.dirname(output),{recursive:true});
  const report={checkedAt:new Date().toISOString(),base,checks,passed:checks.filter(c=>c.pass).length,total:checks.length,assets:delivered,portable:{bytes:Buffer.byteLength(html),sha256:hash(html)}};
  await fs.writeFile(output,JSON.stringify(report,null,2));
  console.log(JSON.stringify({passed:report.passed,total:report.total,assets:delivered.length,portable:report.portable,output}));
}
