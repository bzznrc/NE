import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {bundle} from './build-portable.mjs';

const {scaleProfiles,activityContactScale}=vm.runInNewContext(bundle('src/content/scaleProfiles.ts'));
const {contactScale}=vm.runInNewContext(bundle('src/systems/SceneScale.ts'));
const {CASTLE_ASCENT_MS, castleAscentPose} = vm.runInNewContext(bundle('src/actors/CastleAscent.ts'));
const {scenes}=vm.runInNewContext(bundle('src/content/scenes.ts'));
const {Navigation}=vm.runInNewContext(bundle('src/systems/Navigation.ts'));
const {drawCharacter,ACTIVITY_POSES,windBoomContacts}=vm.runInNewContext(bundle('src/actors/CharacterAppearance.ts'));
const {CoastStage}=vm.runInNewContext(bundle('src/render/CoastStage.ts'));
const {drawCastleAscent} = vm.runInNewContext(bundle('src/render/ClimbStage.ts'));
const {SceneRenderer} = vm.runInNewContext(bundle('src/render/SceneRenderer.ts'));
const {PROTAGONIST_HEIGHT,NUR_ATLAS_HEIGHT}=vm.runInNewContext(bundle('src/actors/castProportions.ts'));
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
 close(scale*PROTAGONIST_HEIGHT.enrico/(scale*PROTAGONIST_HEIGHT.nur),222/196,'relative height');
});

test('Missing elevated plane fails explicitly',()=>assert.throws(()=>activityContactScale('tokyo-night','board',600)));
test('Vonder party keeps feet on the floor and both sides of each chat in the open aisle',()=>{
 const {createSupportingPresentation}=vm.runInNewContext(bundle('src/actors/SupportingCharacters.ts'));
 const {foregroundLayers}=vm.runInNewContext(bundle('src/render/SceneForeground.ts'));
 const location=scenes['vonder-common'].location;
 const nav=new Navigation(location.walkArea,location.obstacles,location.width,location.height);
 const guests=createSupportingPresentation(location.id).actors;
 const feet=id=>guests.find(person=>person.id===id).position;
 const chair=foregroundLayers({}, {}, location.id).find(layer=>layer.depth>900);
 assert.ok(chair && feet('fede').y<chair.depth && feet('pat').y>chair.depth);
 assert.ok(feet('fede').x<140 && feet('fede').y>810,'behind the chair, below the skirting board');
 assert.ok(feet('pat').x>370+55 && feet('pat').y<941,'clear of the round table base');
 assert.ok(feet('shradha').y>752,'clear of the blue counter');
 for(const chat of location.interactions.filter(h=>h.markerKind==='chat')){
  assert.ok(nav.walkable(chat.position) && nav.walkable(chat.partnerPosition),chat.label);
  assert.ok(Math.abs(chat.position.x-chat.partnerPosition.x)>180,chat.label);
 }
});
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
 new CoastStage(context,{},{}).sail(0,.5,1);
 for(const grip of [boom.front,boom.rear])assert.ok(vertices.some(vertex=>vertex.x===grip.x&&vertex.y===grip.y));
});


function poseDrawContext(){
 let matrix=[1,0,0,1,0,0];const stack=[],draws=[],shadows=[];
 const multiply=n=>{const[a,b,c,d,e,f]=matrix,[g,h,i,j,k,l]=n;matrix=[a*g+c*h,b*g+d*h,a*i+c*j,b*i+d*j,a*k+c*l+e,b*k+d*l+f];};
 return {draws,shadows,globalAlpha:1,get depth(){return stack.length;},
  save(){stack.push([...matrix]);},restore(){matrix=stack.pop();},
  translate(x,y){multiply([1,0,0,1,x,y]);},scale(x,y){multiply([x,0,0,y,0,0]);},
  rotate(angle){const sin=Math.sin(angle),cos=Math.cos(angle);multiply([cos,sin,-sin,cos,0,0]);},
  drawImage(image,...args){draws.push({image,args,matrix:[...matrix],alpha:this.globalAlpha});},
  createRadialGradient(){shadows.push({x:matrix[4],y:matrix[5]});return {addColorStop(){}};},
  beginPath(){},closePath(){},moveTo(){},lineTo(){},quadraticCurveTo(){},bezierCurveTo(){},clip(){},fill(){},stroke(){},rect(){},fillRect(){},arc(){},ellipse(){},fillText(){},
 };
}
function close(a,b,message){assert.ok(Math.abs(a-b)<1e-8,`${message}: ${a} != ${b}`);}

const {SupportingStage}=vm.runInNewContext(bundle('src/render/SupportingStage.ts'));
const {drawStoryActor}=vm.runInNewContext(bundle('src/render/NarrativeStage.ts'));

function projected(draw, uprightPixels, height, soleY) {
 const {matrix:[mx,,,my,,ty], args:[,,sw,sh,,dy,dw,dh]}=draw;
 const ratio=my*dh/sh;
 close(Math.abs(mx)*dw/sw,ratio,'no stretching');
 close(ratio*uprightPixels,height,'one identity and one perspective scale');
 close(ty+my*dy+ratio*416,soleY,'unchanged sole contact');
}

test('Nur matches Fede at both party depths, including the step into her resting pose',()=>{
 const {supportingCharacters}=vm.runInNewContext(bundle('src/actors/SupportingCharacters.ts'));
 const sceneId='vonder-common',calibration=scaleProfiles[sceneId];
 assert.equal(supportingCharacters.fede.adultHeight,196);
 for(const y of [calibration.far.feetY,calibration.near.feetY]){
  const scale=activityContactScale(sceneId,'floor',y),height=supportingCharacters.fede.adultHeight*scale;
  const c=poseDrawContext(), actor={id:'nur',x:500,y,calibration,direction:'right',pose:'idle',walkDistance:0};
  const game={supporting:{sceneId},scriptPresentation:{}};
  for (const id of ['nur','enrico']) {
   for (const moving of [false,true]) {
    assert.equal(drawStoryActor(c,{storyPoses:{}},game,{...actor,id,moving}),false,
      id+' stays on the floor atlas at rest and in motion');
   }
  }
  const master={width:2112,height:512};
  for (let frame=0;frame<9;frame++) {
   drawCharacter(c,{nur:master},{...actor,who:'nur',outfit:'everyday',frame,scale});
   assert.equal(c.draws[frame].image,master);
   assert.deepEqual(c.draws[frame].matrix,c.draws[0].matrix);
  }
  const [a,,,d,,ty]=c.draws[0].matrix;
  close(a,d,'uniform walking scale');
  close(d*NUR_ATLAS_HEIGHT,height,'walking height');
  close(ty,y,'walking pivot');
 }
});

test('Whole-body story gestures keep the standing scale on every floor plane and facing',()=>{
 for(const [scene,calibration] of Object.entries(scaleProfiles)){
  for(const y of [calibration.far.feetY,calibration.near.feetY]){
   for(const direction of ['left','right']){
    for(const [id,presentation] of [['nur',{}],['enrico',{}],['enrico',{pointing:true}],
                                   ['nur',{tableau:'waiting'}],['nur',{tableau:'check-phone'}]]){
     const c=poseDrawContext(),actor={id,x:500,y,calibration,direction,pose:'idle'};
     const game={supporting:{lastCue:Object.keys(presentation).length?'':'cover-ears'},scriptPresentation:presentation};
     assert.ok(drawStoryActor(c,{storyPoses:{}},game,actor));
     projected(c.draws[0],400,PROTAGONIST_HEIGHT[id]*activityContactScale(scene,'floor',y),y);
    }
   }
  }
 }
});

test('Turin cooking, drinks and ear-covering poses keep the same actor and floor scale',()=>{
 const {supportingCharacters,createSupportingPresentation,cueSupporting}=vm.runInNewContext(bundle('src/actors/SupportingCharacters.ts'));
 const supporting=createSupportingPresentation('turin-apartment');
 for(const cue of ['carbonara','cover-ears','stir','eggs-off-heat']){
  cueSupporting(supporting,cue);
  for(const person of supporting.actors){
   const c=poseDrawContext(), assets={storyPoses:{},supportingFriso:{}};
   new SupportingStage(c,assets,{supporting}).actor(person);
   assert.equal(c.draws.length,1);
   const y=person.position.y;
   const h=supportingCharacters[person.id].adultHeight*activityContactScale('turin-apartment',person.plane,y);
   projected(c.draws[0],400,h,y);
  }
 }
});

test('Sofa contacts and scale stay fixed across interview, rejection and applications',()=>{
 const assets={storyPoses:{}};
 for(const tableau of ['interview','rejection','applications']){
  const c=poseDrawContext();
  new SupportingStage(c,assets,{location:{id:'vonder-apartment'},scriptPresentation:{tableau}}).conversation();
  assert.equal(c.draws.length,2);
  for(const [i,id] of ['nur','enrico'].entries()){
   const h=PROTAGONIST_HEIGHT[id]*activityContactScale('vonder-apartment','floor',790);
   const sole=(i?644:659)+134*h/400;
   assert.ok(sole>(i?740:760)&&sole<(i?780:800),'soles land in the floor strip');
   projected(c.draws[i],400,h,sole);
  }
 }
});

test('Amsterdam seats Nur at the open sofa end and Enrico facing her on the footstool',()=>{
 const id='amsterdam-apartment';
 for(const delivery of [undefined,'smiling']){
  const c=poseDrawContext();
  new SupportingStage(c,{storyPoses:{}},{location:{id},scriptPresentation:{tableau:'sofa'},line:{delivery}}).conversation();
  assert.equal(c.draws.length,2);
  for(const [i,who] of ['nur','enrico'].entries()){
   const [scaleX,,,,x,hip]=c.draws[i].matrix;
   assert.equal(Math.sign(scaleX),i?-1:1,who+' faces the other seat');
   assert.ok(i ? x>=520&&x<=545 : x>=380&&x<=395,who+' sits clear of the sofa arm');
   assert.equal(hip,i?630:606,who+' stays on the seat through the gesture');
   const h=PROTAGONIST_HEIGHT[who]*activityContactScale(id,'floor',hip+100);
   projected(c.draws[i],400,h,hip+134*h/400);
  }
  assert.equal(c.draws[1].args[0],(delivery?1:3)*256,'Enrico changes from listening to the smiling pose');
 }
});

test('Bench and ice-cream shadows follow the soles in the actual whole-pose draw', () => {
 const assets = { enricoReading: {width:630,height:521}, icecreamHolding: {width:400,height:512} };
 for (const [effect, id, soles] of [
   ['book', 'enrico', [[181,507],[244,501]]],
   ['icecream', 'nur', [[64,499],[142,497]]],
   ['icecream', 'enrico', [[61,499],[141,498]]],
 ]) {
  const sceneId = effect === 'book' ? 'windsor-long-walk' : 'toya-farm';
  const actor = {id, x:330, y:795, pose:effect === 'book' ? 'sit' : 'idle', calibration:scaleProfiles[sceneId]};
  for (const phase of effect === 'book' ? ['opening','reading','closing'] : ['right','left']) {
   actor.direction = phase === 'left' ? 'left' : 'right';
   const game = {location:{id:sceneId}, supporting:{lastCue:''}, scriptPresentation:{effects:{[effect]:'in-use'}, readingPhase:phase}};
   const context = poseDrawContext(), renderer = new SceneRenderer(context, assets, game);
   renderer.shadow(actor);
   renderer.actor(actor);
   const {matrix:[mx,,,my,tx,ty], args:[,,sw,sh,dx,dy,dw,dh]} = context.draws[0];
   assert.equal(context.shadows.length, 3, 'one diffuse shadow and one per shoe');
   soles.forEach(([x,y], i) => {
    const shoe = context.shadows[i+1];
    close(shoe.x, tx + mx*(dx+x*dw/sw), id+' sole x');
    close(shoe.y, ty + my*(dy+y*dh/sh) + contactScale(actor.y, actor.calibration), id+' sole y');
   });
  }
 }
});

test('The Castle ascent crosses the full wall using three complete alternating sports poses', () => {
 const poses = [];
 for (let ms = 0; ms <= CASTLE_ASCENT_MS; ms += 20) poses.push(castleAscentPose(ms));
 assert.ok(poses.every(p => p.x >= 628), 'keep hands and feet away from the adjacent unused route');
 assert.ok(poses[0].y - poses.at(-1).y > 320, 'climb from the mat to the top of the route');
 assert.deepEqual([...new Set(poses.map(p=>p.frame))].sort(), [10,11,12]);
 assert.deepEqual([...new Set(poses.map(p=>p.facing))].sort(), ['left','right']);
 for (let i=1; i<poses.length; i++) {
  assert.ok(poses[i].y <= poses[i-1].y && poses[i-1].y - poses[i].y < 4.5, 'smooth upward push');
  if (poses[i].facing !== poses[i-1].facing) assert.equal(poses[i].frame,10,'turn in the planted pose');
 }
});

test('Three full ascent poses and the belayer keep the live rope on the clip, grips and mat', () => {
 const context = poseDrawContext(), nur={width:3168,height:512}, sheet={width:1810,height:543};
 const wallScale = activityContactScale('castle-top-rope','wall',740);
 const floorScale = activityContactScale('castle-top-rope','floor',797) * 222 / 208;
 let path,ropes;
 context.beginPath=()=>{path=[];}; context.moveTo=context.lineTo=(x,y)=>path.push({x,y});
 context.quadraticCurveTo=(_x,_y,x,y)=>path.push({x,y});
 context.bezierCurveTo=(_x,_y,_a,_b,x,y)=>path.push({x,y});
 context.stroke=()=>{if(context.strokeStyle==='#f5bc3d')ropes.push([...path]);};
 let previousReach = 0;
 for(const ms of [0,750,1540,4280,CASTLE_ASCENT_MS]){
  const p=castleAscentPose(ms);
  ropes=[];
  drawCastleAscent(context,{'nur-active':nur,supportingNamrata:sheet},ms);
  const [climber,belayer]=context.draws.slice(-2);
  assert.equal(climber.image,nur);assert.equal(belayer.image,sheet);
  assert.equal(climber.args[0],(6+p.frame-10)*352);assert.equal(climber.args[2],352);
  assert.deepEqual(belayer.args.slice(0,4),[0,0,362,543]);
  for(const [drawing,scale] of [[climber,wallScale*PROTAGONIST_HEIGHT.nur/NUR_ATLAS_HEIGHT],[belayer,floorScale]]){
   const [a,b,c,d]=drawing.matrix;
   close(Math.hypot(a,b),scale,'horizontal projection');close(Math.hypot(c,d),scale,'vertical projection');
   close(a*c+b*d,0,'whole pose is not sheared');
  }
  const [lead,tail]=ropes;
  const [u,v,w1,z,x0,y0]=climber.matrix;
  close(x0-w1*89,lead[0].x,'harness x');
  close(y0-z*89,lead[0].y,'harness y');
  assert.deepEqual(lead[1],{x:731,y:210});
  assert.deepEqual(lead[2],tail[0]);
  const [a,b,c,d,tx,ty]=belayer.matrix;
  const [,,,,dx,dy,w,h]=belayer.args;
  for(const [x,y,endpoint] of [[287,202,tail[0]],[192,303,tail[1]],[109,345,tail[2]]]){
   const px=dx+x*w/362,py=dy+y*h/543;
   close(tx+a*px+c*py,endpoint.x,'belay x');close(ty+b*px+d*py,endpoint.y,'belay y');
  }
  assert.equal(tail[3].y,799);
  assert.ok(tail.at(-1).x>=previousReach,'slack collects on the ground through the ascent');
  previousReach=tail.at(-1).x;
  assert.equal(context.depth,0);
 }
});

fs.writeFileSync('tests/results/contact-scale-report.json',JSON.stringify({total:results.length,passed:results.filter(r=>r.pass).length,results},null,2));
if(results.some(r=>!r.pass))process.exitCode=1;
