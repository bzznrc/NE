// Run from the project root. Both sides come from the same release snapshot.
// This plugin is local to this separate build. No live module imports the study.
import { build, preview } from 'vite';
import { configuredName } from '../../scripts/login.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const work = path.resolve('tests/results/ne-art-benchmark');
const live = path.join(work,'live');
const folder = path.resolve('benchmark/characters');
const snapshot = '3cfe39a';
fs.mkdirSync(work, {recursive:true});
if (!fs.existsSync(path.join(live, 'vite.config.ts'))) {
  const zip = path.join(work,'live.zip');
  execFileSync('git',['archive','--format=zip','--output='+zip,snapshot,'src','scripts','public',
    'vite.config.ts','index.html','tsconfig.json','package.json','art-source/narrative/access']);
  execFileSync('python',['-m','zipfile','-e',zip,live]);
}
process.env.NE_GROUP_NAME = configuredName();
process.chdir(live);
const outDir = path.join(live,'dist-study');
const hook = fs.readFileSync(path.join(folder, 'review-hook.js'),'utf8');
if (!process.argv.includes('--serve-only')) {
  await build({
    plugins: [{
      name:'ne-local-art-review', enforce:'pre',
      transform(code,id) {
        if (id.endsWith('/actors/CharacterAppearance.ts') || id.endsWith('/actors/supportingArt.ts')) {
          // Downsample only new, high-density sprites. Always restore the context.
          return code.replace('c.imageSmoothingEnabled = false;', `c.imageSmoothingEnabled = Boolean(image.study && window.__artStudy.filter);
            if (c.imageSmoothingEnabled) c.imageSmoothingQuality = 'high';`);
        }
        if (!id.endsWith('/platform/shared.ts')) return;
        return code.replace('window.__NE__ = diagnostics;', ()=>'window.__NE__ = diagnostics;\n'+hook)
          .replace('const current = visualState', 'study.sync(); const current = study.revision + visualState');
      }
    }],
    build:{outDir,emptyOutDir:true},
  });
}
const server = await preview({
  build:{outDir}, preview:{host:'127.0.0.1',port:4196,strictPort:true,open:false},
  plugins:[{name:'study-art-only',configurePreviewServer(s) {
    s.middlewares.use('/study', (req,res,next)=>{
      const match = req.url.match(/^\/([a-zA-Z0-9-]+\.png)$/);
      if (!match) return next();
      const p=path.join(folder,'art',match[1]);
      if(!fs.existsSync(p)) return next();
      res.setHeader('content-type','image/png');
      res.setHeader('cache-control','no-store');
      fs.createReadStream(p).pipe(res);
    });
  }}]
});
server.printUrls();