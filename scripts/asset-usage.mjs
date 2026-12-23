/** Build-time inventory. Import the same typed scene/asset graph as both hosts. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {bundle} from './build-portable.mjs';
import {photoGroups} from '../src/content/storyPhotos.ts';
const {assets,sceneList}=vm.runInNewContext(bundle('src/content/scenes.ts'));
const {SCENE_OUTFITS,outfitAsset}=vm.runInNewContext(bundle('src/actors/CharacterAppearance.ts'));
const graph=new Map();
function visit(file){
 file=path.resolve(file);if(graph.has(file))return;
 const text=fs.readFileSync(file,'utf8'),dependencies=[];graph.set(file,dependencies);
 if(!file.endsWith('.ts'))return;
 for(const match of text.matchAll(/(?:from\s*|import\s*)['"]([^'"]+)['"]/g)){
  if(!match[1].startsWith('.'))continue;
  let dependency=path.resolve(path.dirname(file),match[1]);
  if(!path.extname(dependency))dependency+='.ts';
  if(fs.existsSync(dependency)){dependencies.push(path.relative('.',dependency).replaceAll('\\','/'));visit(dependency);}
 }
}
visit('src/main.ts');visit('src/platform/standalone.ts');
const uses={};const add=(id,reason)=>{if(assets[id]){uses[id]??=[];if(!uses[id].includes(reason))uses[id].push(reason);}};
for(const scene of sceneList){
 const id=scene.location.id;add(scene.location.background,`background:${id}`);
 for(const prop of scene.location.props)add(prop.asset,`foreground:${id}/${prop.id}`);
 for(const section of scene.script.sections)for(const beat of section.beats)
  if(beat.type==='dialogue')add(beat.speaker.toLowerCase()+'Portrait',`speaker:${beat.speaker}`);
  else if(beat.action==='memory-photo')for(const slot of photoGroups[beat.action_options.cue])add(slot,`illustration:${id}/${section.id}`);
 if(!['canoe','seated-meal'].includes(scene.activity)){
  add(outfitAsset(scene.protagonist,SCENE_OUTFITS[id]),`ordinary-actor:${id}`);
  if(scene.companion)add(outfitAsset(scene.protagonist==='nur'?'enrico':'nur',SCENE_OUTFITS[id]),`ordinary-companion:${id}`);
  if(id==='turin-apartment')add('enricoTurin','floor appearance after the Turin montage');
 }
}
for(const [file]of graph){
 const source=fs.readFileSync(file,'utf8');
 for(const [id]of Object.entries(assets)){
  if(source.includes(`assets.${id}`)||source.includes(`assets['${id}']`)||source.includes(`assets["${id}"]`))add(id,`draw:${path.relative('.',file).replaceAll('\\','/')}`);
  if(source.includes(`definePoseSheet('${id}'`)||source.includes(`asset:'${id}'`)||source.includes(`asset: '${id}'`))add(id,`pose-registration:${path.relative('.',file).replaceAll('\\','/')}`);
 }
}
const output={generatedAt:new Date().toISOString(),assets,uses,graph:Object.fromEntries([...graph].map(([file,deps])=>[path.relative('.',file).replaceAll('\\','/'),deps])),scenes:sceneList.map(s=>({id:s.location.id,activity:s.activity??null,companion:s.companion,protagonist:s.protagonist}))};
const args = process.argv.slice(2);
const writeRuntimeMap = args.includes('--runtime-map');
const destination = args.find(arg => arg !== '--runtime-map');
if (destination) {
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, JSON.stringify(output, null, 2));
} else if (!writeRuntimeMap) process.stdout.write(JSON.stringify(output, null, 2));
if (writeRuntimeMap) fs.writeFileSync('docs/RUNTIME_ASSETS.json', JSON.stringify(assets, null, 2) + '\n');
