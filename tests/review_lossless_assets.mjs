/** Check the actual Edge decoder/canvas result, including translucent edges.
 * Source PNGs are the byte-verified optimization archive, never private photos. */
import fs from 'node:fs/promises';
import path from 'node:path';
import {launchBrowser} from '../scripts/browser-tool.mjs';

const output=process.env.NE_ASSET_OUTPUT??'tests/results/visual-asset-pass/browser-codec';
await fs.mkdir(output,{recursive:true});
const comparison=JSON.parse(await fs.readFile('tests/results/visual-asset-pass/encoding-comparison.json','utf8'));
const browser=await launchBrowser(),page=await browser.newPage();
const checks=[];let fatal;
try{
 for(const item of comparison.files.filter(file=>file.selected_format==='webp')){
  const png=await fs.readFile(path.join('.tools/archive/visual-asset-pass-2026-12-02/runtime-png',item.logical_file));
  const webp=await fs.readFile(path.join('public',item.logical_file.replace(/\.png$/,'.webp')));
  const result=await page.evaluate(async data=>{
   const decode=src=>new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=src;});
   const images=await Promise.all([decode(data.png),decode(data.webp)]);
   const canvases=images.map(image=>{const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;return canvas;});
   const contexts=canvases.map(canvas=>canvas.getContext('2d',{willReadFrequently:true}));
   const render=background=>contexts.map((c,index)=>{const canvas=canvases[index];c.clearRect(0,0,canvas.width,canvas.height);
    if(background){c.fillStyle=background;c.fillRect(0,0,canvas.width,canvas.height);}c.drawImage(images[index],0,0);
    return c.getImageData(0,0,canvas.width,canvas.height).data;});
   const pixels=render(null);
   let mismatches=0,maxChannelError=0,alphaMismatches=0,opaqueMismatches=0,maxRgbErrorAlphaAtLeast64=0;const examples=[];
   for(let i=0;i<pixels[0].length;i++)if(pixels[0][i]!==pixels[1][i]){
    mismatches++;maxChannelError=Math.max(maxChannelError,Math.abs(pixels[0][i]-pixels[1][i]));
    if(i%4===3)alphaMismatches++;
    if(pixels[0][i-i%4+3]===255)opaqueMismatches++;
    if(pixels[0][i-i%4+3]>=64)maxRgbErrorAlphaAtLeast64=Math.max(maxRgbErrorAlphaAtLeast64,Math.abs(pixels[0][i]-pixels[1][i]));
    if(examples.length<3)examples.push({index:i,png:pixels[0][i],webp:pixels[1][i],alpha:pixels[0][i-i%4+3]});
   }
   let compositeMaxChannelError=0;
   for(const background of ['#000000','#ffffff']){
    const composed=render(background);for(let i=0;i<composed[0].length;i++)compositeMaxChannelError=Math.max(compositeMaxChannelError,Math.abs(composed[0][i]-composed[1][i]));
   }
   return{width:images[0].width,height:images[0].height,matchingDimensions:images[0].width===images[1].width&&images[0].height===images[1].height,mismatches,maxChannelError,alphaMismatches,opaqueMismatches,maxRgbErrorAlphaAtLeast64,compositeMaxChannelError,examples};
  },{png:'data:image/png;base64,'+png.toString('base64'),webp:'data:image/webp;base64,'+webp.toString('base64')});
  const canvasRGBAExact=result.matchingDimensions&&result.mismatches===0;
  const pass=item.pixel_exact&&result.matchingDimensions&&result.alphaMismatches===0&&result.opaqueMismatches===0&&result.compositeMaxChannelError<=1;
  checks.push({file:item.logical_file,pass,rawRGBAExact:item.pixel_exact,canvasRGBAExact,...result});console.log((pass?'PASS ':'FAIL ')+item.logical_file+(canvasRGBAExact?' / exact canvas':' / bounded translucent decoder rounding'));
 }
}catch(error){fatal=String(error.stack??error);console.error(fatal);}
finally{await fs.writeFile(output+'/report.json',JSON.stringify({decoder:'Installed Microsoft Edge, native Image and Canvas2D',checks,fatal},null,2));await browser.close();}
if(fatal||checks.some(check=>!check.pass))process.exitCode=1;
