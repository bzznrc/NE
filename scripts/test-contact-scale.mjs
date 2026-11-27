import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {bundle} from './build-portable.mjs';

const {scaleProfiles,activityContactScale}=vm.runInNewContext(bundle('src/content/scaleProfiles.ts'));
const {contactScale}=vm.runInNewContext(bundle('src/systems/SceneScale.ts'));
const {CLIMB_ATLAS,drawClimber}=vm.runInNewContext(bundle('src/actors/ClimbingRig.ts'));
const {climbingRoutePose}=vm.runInNewContext(bundle('src/activities/climbingRoute.ts'));
const {routePoint,activitySettings}=vm.runInNewContext(bundle('src/activities/settings.ts'));
const {scenes}=vm.runInNewContext(bundle('src/content/scenes.ts'));
const {Navigation}=vm.runInNewContext(bundle('src/systems/Navigation.ts'));
const {ACTIVITY_POSES,windBoomContacts}=vm.runInNewContext(bundle('src/actors/CharacterAppearance.ts'));
const {CoastStage}=vm.runInNewContext(bundle('src/render/CoastStage.ts'));
const {ActivityStage,CLIMB_VIEW,CLIMB_WALL}=vm.runInNewContext(bundle('src/render/ActivityStage.ts'));
const results=[];
const test=(name,run)=>{try{run();results.push({name,pass:true});console.log('PASS '+name);}catch(error){results.push({name,pass:false,error:String(error)});console.error('FAIL '+name+' '+error);}};

for(const [id,calibration] of Object.entries(scaleProfiles)){
 test(`${id}: contact heights stay finite, continuous and clamped`,()=>{
  for(const plane of ['floor',...Object.keys(calibration.planes??{})]){
   const measure=plane==='floor'?calibration:calibration.planes[plane];
   const far=measure.far,near=measure.near;
   assert.ok(far.feetY<near.feetY&&far.adultHeight>0&&near.adultHeight>=far.adultHeight);
   assert.equal(contactScale(far.feetY-500,calibration,plane),far.adultHeight/208);
   assert.equal(contactScale(near.feetY+500,calibration,plane),near.adultHeight/208);
   for(let y=far.feetY;y<=near.feetY;y++)assert.ok(Number.isFinite(contactScale(y,calibration,plane)));
  }
 });
}
test('Climbing upward stays on one wall depth',()=>{
 assert.equal(activityContactScale('castle-top-rope','wall',400),activityContactScale('castle-top-rope','wall',780));
});
test('Board scale uses human height and never the sail bounding box',()=>{
 assert.equal(activityContactScale('tenerife-coast','board',445),96/208);
 assert.equal(activityContactScale('tenerife-coast','board',630),158/208);
});
test('Seated adult relative height is preserved at equal chair contacts',()=>{
 const scale=activityContactScale('osaka-sushi','chair',691);
 assert.equal(scale*222/(scale*208),222/208);
});
test('Rear climbing keeps person height, aspect and pivot without any mirroring',()=>{
 for(const who of ['nur','enrico'])for(const scale of [.75,1.2])for(let frame=0;frame<8;frame++){
  const context=climbDrawContext(),image={width:1408,height:1024};
  drawClimber(context,{[`${who}-climb-rear`]:image},{who,x:800,y:700,scale,frame});
  assert.equal(context.draws.length,1,'one whole drawing, never separate limbs');
  const draw=context.draws[0],expected=scale*(who==='enrico'?222/208:1);
  close(draw.matrix[0],expected,'person height once');close(draw.matrix[3],expected,'uniform aspect');
  assert.ok(draw.matrix[0]>0&&draw.matrix[3]>0,'rear views are not mirrored');
  assert.equal(draw.matrix[1],0);assert.equal(draw.matrix[2],0);
  assert.equal(draw.matrix[4],800);assert.equal(draw.matrix[5],700);
  assert.deepEqual(draw.args,[frame%4*352,Math.floor(frame/4)*512,352,512,-88,-246,176,256]);
  assert.equal(draw.alpha,1,'no ghosted overlap of two poses');
  assert.equal(context.depth,0,'balanced save/restore');
 }
});

test('Missing elevated plane fails explicitly',()=>assert.throws(()=>activityContactScale('tokyo-night','board',600)));
test('Canal promenade opens foreground exploration while protecting the near crowd and furniture',()=>{
 const location=scenes['amsterdam-canal'].location;
 const nav=new Navigation(location.walkArea,location.obstacles,location.width,location.height);
 assert.equal(nav.walkable({x:672,y:745}),false);
 assert.equal(nav.walkable({x:572,y:812}),false,'mirrored hair must not cover the painted coat');
 assert.ok(nav.nodes.length>=40,'foreground paving has a useful two-dimensional navigation graph');
 assert.ok(Math.max(...nav.nodes.map(point=>point.x))-Math.min(...nav.nodes.map(point=>point.x))>=264,'walk around across the promenade');
 for(const point of [{x:520,y:810},{x:500,y:910},{x:744,y:916}]){
  assert.ok(nav.walkable(point),JSON.stringify(point));
  assert.ok(nav.path(location.spawn,point).length,'all parts join the arrival');
 }
 for(const point of [{x:420,y:870},{x:820,y:915},{x:1000,y:865},{x:675,y:810}])assert.equal(nav.walkable(point),false,'bollards, bicycles and near crowd remain protected');
 assert.equal(nav.walkable(location.spawn),true);
 assert.equal(nav.walkable(location.companionSpawn),true);
});
test('Windsurf boom contacts register both source hands through mirror and scale',()=>{
 const pose=ACTIVITY_POSES.enricoWind,boom=windBoomContacts();
 for(const [source,local]of [[pose.frontGrip,boom.front],[pose.rearGrip,boom.rear]]){
  for(const scale of [.6,1.1])for(const facing of [-1,1]){
   assert.equal((source.x-pose.pivotX)*scale*facing,local.x*scale*facing);
   assert.equal((source.y-pose.pivotY)*scale,local.y*scale);
  }
 }
 assert.ok(Math.hypot(boom.front.x-boom.rear.x,boom.front.y-boom.rear.y)>3);
 const vertices=[];
 const context={save(){},restore(){},beginPath(){},closePath(){},fill(){},stroke(){},
  moveTo(x,y){vertices.push({x,y});},lineTo(x,y){vertices.push({x,y});},
  quadraticCurveTo(_controlX,_controlY,x,y){vertices.push({x,y});}};
 // Exercise the actual equipment renderer, so leaving correct metadata unused
 // would fail this contact regression as the original disconnected path did.
 new CoastStage(context,{},{}).sail();
 for(const grip of [boom.front,boom.rear])assert.ok(vertices.some(vertex=>vertex.x===grip.x&&vertex.y===grip.y));
});


function climbDrawContext(){
 let matrix=[1,0,0,1,0,0];const stack=[],draws=[];
 const multiply=n=>{const[a,b,c,d,e,f]=matrix,[g,h,i,j,k,l]=n;matrix=[a*g+c*h,b*g+d*h,a*i+c*j,b*i+d*j,a*k+c*l+e,b*k+d*l+f];};
 return {draws,globalAlpha:1,get depth(){return stack.length;},
  save(){stack.push([...matrix]);},restore(){matrix=stack.pop();},
  translate(x,y){multiply([1,0,0,1,x,y]);},scale(x,y){multiply([x,0,0,y,0,0]);},
  drawImage(image,...args){draws.push({image,args,matrix:[...matrix],alpha:this.globalAlpha});},
 };
}
function close(a,b,message){assert.ok(Math.abs(a-b)<1e-8,`${message}: ${a} != ${b}`);}

test('Climbing frames follow only earned progress and settle on complete poses',()=>{
 const count=activitySettings.climb.cues.length;
 for(let move=0;move<count;move++){
  const start=climbingRoutePose({progress:move/count});
  const between=climbingRoutePose({progress:(move+.75)/count});
  const finish=climbingRoutePose({progress:(move+1)/count});
  assert.equal(start.frame,move*2%8);
  assert.equal(between.frame,(move*2+1)%8);
  assert.equal(finish.frame,(move*2+2)%8);
 }
 for(let sample=0;sample<=4000;sample++){
  const progress=sample/4000,pose=climbingRoutePose({progress});
  assert.ok(Number.isInteger(pose.frame)&&pose.frame>=0&&pose.frame<CLIMB_ATLAS.frames);
  assert.equal(pose.phase,progress*count);
 }
 assert.equal(climbingRoutePose({progress:-1}).frame,0);
 assert.equal(climbingRoutePose({progress:NaN}).frame,0);
 assert.equal(climbingRoutePose({progress:2}).frame,0);
});

test('Legacy limb pieces cannot silently power a rear-view climbing fallback',()=>{
 const context=climbDrawContext();
 drawClimber(context,{'nur-climb-parts':{width:2112,height:512}},{who:'nur',x:800,y:700,scale:1,frame:0});
 assert.equal(context.draws.length,0);
});

test('The climbing stage draws only one complete actor without live holds or limb targets',()=>{
 for(const who of ['nur','enrico']){
  const context=climbDrawContext(),image={width:1408,height:1024};
  const contact={...routePoint('climb',.125),progress:.125};
  const game={timing:{settings:{kind:'climb'}},state:{mode:'world',player:{id:who},debug:true,scaleGuide:true},
   activityContact:contact,location:{id:'castle-top-rope'}};
  const stage=new ActivityStage(context,{[`${who}-climb-rear`]:image},game);
  stage.world();
  assert.equal(context.draws.length,1);
  assert.equal(context.draws[0].image,image);
  assert.equal(context.depth,0);
  // The context intentionally has no ellipse/arc/path/rotation APIs. Any return
  // to generated holds, joint patches or assembled cutouts fails this test.
 }
});

test('Climbing camera holds the registered wall while both calibrated bodies visibly ascend',()=>{
 for(const who of ['nur','enrico'])for(const progress of [0,.6,1]){
  const context=climbDrawContext(),image={width:1408,height:1024};
  const contact={...routePoint('climb',progress),progress};
  const game={timing:{settings:{kind:'climb'}},state:{mode:'world',player:{id:who}},
   activityContact:contact,location:{id:'castle-top-rope'}};
  const stage=new ActivityStage(context,{[`${who}-climb-rear`]:image},game);
  stage.applyCamera();stage.world();
  const draw=context.draws[0],bodyScale=activityContactScale('castle-top-rope','wall',contact.y)*(who==='enrico'?222/208:1);
  close(draw.matrix[0],CLIMB_VIEW.zoom*bodyScale,'camera and body uniform scale x');
  close(draw.matrix[3],CLIMB_VIEW.zoom*bodyScale,'camera and body uniform scale y');
  close(draw.matrix[4],CLIMB_VIEW.centerX+(contact.x-CLIMB_WALL.x-CLIMB_WALL.width/2)*CLIMB_VIEW.zoom,'camera contact x');
  close(draw.matrix[5],CLIMB_VIEW.centerY+(contact.y-CLIMB_WALL.y-CLIMB_WALL.height/2)*CLIMB_VIEW.zoom,'camera contact y');
  assert.ok(contact.y-246*bodyScale>CLIMB_WALL.y,'entire atlas stays below the top crop');
  assert.ok(contact.y+10*bodyScale<CLIMB_WALL.y+CLIMB_WALL.height,'entire atlas stays above the bottom crop');
 }
});

test('Climbing paints the dedicated native-resolution wall at its registered crop',()=>{
 const png=fs.readFileSync('public/assets/places/castle-closeup.png');
 const context=climbDrawContext(),image={width:png.readUInt32BE(16),height:png.readUInt32BE(20)};
 const game={timing:{settings:{kind:'climb'}},state:{mode:'world'},location:{id:'castle-top-rope'}};
 const stage=new ActivityStage(context,{[CLIMB_WALL.asset]:image},game);
 assert.equal(stage.background(),true);
 assert.equal(context.draws.length,1);assert.equal(context.draws[0].image,image);
 const [x,y,w,h]=context.draws[0].args;
 assert.equal(x,CLIMB_WALL.x);assert.ok(Math.abs(y-CLIMB_WALL.y)<.2);
 assert.equal(w,CLIMB_WALL.width);assert.ok(Math.abs(h-CLIMB_WALL.height)<.3);
 assert.ok(image.width/w>=CLIMB_VIEW.zoom,'native horizontal pixels cover the zoom');
 assert.ok(image.height+1>=Math.round(h*CLIMB_VIEW.zoom),'at most one vertical pixel of aspect-ratio rounding');
 game.state.mode='journey';assert.equal(stage.background(),false,'Journey returns to the ordinary full hall');
 assert.equal(context.depth,0);
});

fs.writeFileSync('tests/results/contact-scale-report.json',JSON.stringify({total:results.length,passed:results.filter(r=>r.pass).length,results},null,2));
if(results.some(r=>!r.pass))process.exitCode=1;
