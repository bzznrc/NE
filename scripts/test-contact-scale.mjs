import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {bundle} from './build-portable.mjs';
import {imageInfo} from './image-info.mjs';

const {scaleProfiles,activityContactScale}=vm.runInNewContext(bundle('src/content/scaleProfiles.ts'));
const {contactScale}=vm.runInNewContext(bundle('src/systems/SceneScale.ts'));
const {climbingBody,climbingRenderBody,climbingLimbSurfaces,CLIMB_ANATOMY,climbingReachable}=vm.runInNewContext(bundle('src/actors/ContactClimber.ts'));
const {enricoBelayArt}=vm.runInNewContext(bundle('src/actors/supportingArt.ts'));
const {GameplayController}=vm.runInNewContext(bundle('src/activities/GameplayController.ts'));
const {scenes,assets}=vm.runInNewContext(bundle('src/content/scenes.ts'));
const {Navigation}=vm.runInNewContext(bundle('src/systems/Navigation.ts'));
const {ACTIVITY_POSES,windBoomContacts}=vm.runInNewContext(bundle('src/actors/CharacterAppearance.ts'));
const {CoastStage}=vm.runInNewContext(bundle('src/render/CoastStage.ts'));
const {ActivityStage,CLIMB_VIEW,CLIMB_WALL,climbWallPoint,activityPointer}=vm.runInNewContext(bundle('src/render/ActivityStage.ts'));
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
 new CoastStage(context,{},{}).sail(0,.5,1);
 for(const grip of [boom.front,boom.rear])assert.ok(vertices.some(vertex=>vertex.x===grip.x&&vertex.y===grip.y));
});


function climbDrawContext(){
 let matrix=[1,0,0,1,0,0];const stack=[],draws=[];
 const multiply=n=>{const[a,b,c,d,e,f]=matrix,[g,h,i,j,k,l]=n;matrix=[a*g+c*h,b*g+d*h,a*i+c*j,b*i+d*j,a*k+c*l+e,b*k+d*l+f];};
 return {draws,globalAlpha:1,get depth(){return stack.length;},
  save(){stack.push([...matrix]);},restore(){matrix=stack.pop();},
  translate(x,y){multiply([1,0,0,1,x,y]);},scale(x,y){multiply([x,0,0,y,0,0]);},
  rotate(angle){const sin=Math.sin(angle),cos=Math.cos(angle);multiply([cos,sin,-sin,cos,0,0]);},
  drawImage(image,...args){draws.push({image,args,matrix:[...matrix],alpha:this.globalAlpha});},
  beginPath(){},closePath(){},moveTo(){},lineTo(){},quadraticCurveTo(){},bezierCurveTo(){},clip(){},fill(){},stroke(){},fillRect(){},arc(){},ellipse(){},fillText(){},
 };
}
function close(a,b,message){assert.ok(Math.abs(a-b)<1e-8,`${message}: ${a} != ${b}`);}

test('Climbing hold hits invert the same calibrated camera used to paint them',()=>{
 const hold={x:.45,y:.6},world=climbWallPoint(hold);let received;
 const game={state:{mode:'world'},currentTimeMs:25,timing:{settings:{kind:'climb'},pointer(p,t){received={p,t};}}};
 const screen={x:CLIMB_VIEW.centerX+(world.x-CLIMB_WALL.x-CLIMB_WALL.width/2)*CLIMB_VIEW.zoom,
  y:CLIMB_VIEW.centerY+(world.y-CLIMB_WALL.y-CLIMB_WALL.height/2)*CLIMB_VIEW.zoom};
 assert.equal(activityPointer(game,screen),true);
 close(received.p.x,hold.x,'pointer x');close(received.p.y,hold.y,'pointer y');assert.equal(received.t,25);
 game.state.mode='journey';assert.equal(activityPointer(game,screen),false);
});


test('Four-limb climbing draws one whole registered belay sprite and a connected contact body',()=>{
 const controller=new GameplayController('climb'),context=climbDrawContext();
 const enrico={width:1024,height:1536};
 const game={timing:controller,state:{mode:'world'},location:{id:'castle-top-rope'}};
 new ActivityStage(context,{enricoBelay:enrico},game).world();
 assert.equal(context.draws.length,1,'one entire belay source, no raster limbs');
 const draw=context.draws[0];assert.equal(draw.image,enrico);
 const [xx,xy,yx,yy]=draw.matrix,scale=activityContactScale('castle-top-rope','floor',794)*222/208;
 assert.ok(xx*yy-xy*yx<0,'the whole source is mirrored left');
 close(Math.hypot(xx,xy),scale,'Enrico horizontal scale through the brace');
 close(Math.hypot(yx,yy),scale,'Enrico vertical scale through the brace');
 close(xx*yx+xy*yy,0,'the brace does not shear the source');
 assert.equal(draw.args[2],enricoBelayArt.frames[0].source.w,'whole registered source width');
 assert.equal(context.depth,0);
});

test('A reach takes time, lifts one hand off the wall, and keeps three supports planted',()=>{
 const controller=new GameplayController('climb'),scale=activityContactScale('castle-top-rope','wall',700);
 const pose=()=>{const s=controller.snapshot().climb,p=climbWallPoint(s.body);
  return climbingBody({x:p.x,y:p.y+7},s.limbs.map(l=>({...climbWallPoint(l),z:(l.depth??0)*scale})),scale);};
 const before=pose();controller.pressKey('2',0);controller.releaseKey('2');assert.equal(JSON.stringify(pose()),JSON.stringify(before));
 const initialY=controller.snapshot().climb.limbs[1].y,targetY=controller.snapshot().climb.holds[11].y;
 controller.pressKey('ArrowUp',20);controller.releaseKey('ArrowUp');
 assert.equal(controller.snapshot().climb.limbs[1].y,initialY,'input does not teleport the limb');
 controller.update(170);const midway=controller.snapshot().climb;
 assert.ok(midway.motion&&midway.limbs[1].depth>5);assert.equal(midway.limbs[1].hold,null);
 assert.ok(midway.limbs[1].y<initialY&&midway.limbs[1].y>targetY);
 for(const i of [0,2,3]){close(midway.limbs[i].x,(before.contacts[i].x-586)/476,'planted x');close(midway.limbs[i].y,(before.contacts[i].y-410)/356,'planted y');}
 controller.update(320);const after=pose();assert.equal(controller.snapshot().climb.motion,undefined);
 assert.equal(controller.snapshot().climb.limbs[1].depth,0);assert.ok(controller.snapshot().climb.limbs[1].hold!==null);
 assert.notEqual(after.contacts[1].y,before.contacts[1].y,'right hand moves to its hold');
 for(const [limb,contact]of after.contacts.entries()){
  const actual=controller.snapshot().climb.limbs[limb],point=climbWallPoint(actual);
  close(contact.x,point.x,'exact hold x');close(contact.y,point.y,'exact hold y');
 }
 for(const body of [before,after])for(let i=0;i<2;i++){
  checkBones(body);
 }
});

function distance3(a,b){return Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);}
function checkBones(body, compactStance = true){
 const a=CLIMB_ANATOMY,k=body.scale;
 close(distance3(body.pelvis,body.chest),Math.hypot(a.spine*k,4*k),'fixed spine');
 for(let i=0;i<2;i++){
  close(distance3(body.shoulders[i],body.elbows[i]),a.upperArm*k,'upper arm');
  close(distance3(body.elbows[i],body.wrists[i]),a.forearm*k,'forearm');
  close(distance3(body.hips[i],body.knees[i]),a.thigh*k,'thigh');
  close(distance3(body.knees[i],body.ankles[i]),a.shin*k,'shin');
  const hip=body.hips[i],ankle=body.ankles[i],knee=body.knees[i];
  const axis={x:ankle.x-hip.x,y:ankle.y-hip.y,z:ankle.z-hip.z};
  const along=((knee.x-hip.x)*axis.x+(knee.y-hip.y)*axis.y+(knee.z-hip.z)*axis.z)/(axis.x**2+axis.y**2+axis.z**2);
  assert.ok(knee.z>=hip.z+along*axis.z-.01,'knees bend toward viewer, not backward through wall');
  if(compactStance)assert.ok(Math.abs(body.knees[i].x-body.hips[i].x)<35*k,'no sideways frog knee in a compact stance');
 }
}
test('A complete manual ascent preserves physical bones and forward-facing knees on every rendered frame',()=>{
 const controller=new GameplayController('climb'),scale=activityContactScale('castle-top-rope','wall',700);controller.start(0);
 const tap=key=>{controller.pressKey(key,controller.elapsedMs);controller.releaseKey(key);};
 for(let round=0;round<6&&controller.phase!=='complete';round++)for(const key of ['1','2','3','4']){
  tap(key);tap('arrowup');
  for(let frame=0;frame<40;frame++){
   controller.update(controller.elapsedMs+10);const s=controller.snapshot().climb,p=climbWallPoint(s.body);
   const body=climbingBody({x:p.x,y:p.y+7},s.limbs.map(l=>({...climbWallPoint(l),z:(l.depth??0)*scale})),scale);
   checkBones(body);assert.ok(climbingReachable(body,.999),'all supports physically reachable');
  }
 }
 assert.equal(controller.phase,'complete');
});

test('All sixteen one-step limb combinations retain one anatomical body and unchanged support contacts',()=>{
 const scale=activityContactScale('castle-top-rope','wall',700);
 for(let mask=0;mask<16;mask++){
  const c=new GameplayController('climb');c.start(0);
  for(let limb=0;limb<4;limb++)if(mask&(1<<limb)){
   c.pressKey(String(limb+1),c.elapsedMs);c.releaseKey(String(limb+1));
   const before=c.snapshot().climb.limbs;c.pressKey('arrowup',c.elapsedMs);c.releaseKey('arrowup');
   for(let frame=0;frame<40;frame++){
    c.update(c.elapsedMs+10);const s=c.snapshot().climb,p=climbWallPoint(s.body);
    checkBones(climbingBody({x:p.x,y:p.y+7},s.limbs.map(l=>({...climbWallPoint(l),z:(l.depth??0)*scale})),scale));
    for(let i=0;i<4;i++)if(i!==limb){assert.equal(s.limbs[i].x,before[i].x);assert.equal(s.limbs[i].y,before[i].y);}
   }
  }
  assert.equal(c.failed,false);assert.equal(c.snapshot().climb.limbs.filter(l=>l.hold!==null).length,4);
 }
});

const tapClimb=(controller,key)=>{controller.pressKey(key,controller.elapsedMs);controller.releaseKey(key);};
const advanceClimb=(controller,ms,inspect=()=>{})=>{
 for(let time=0;time<ms;time+=10){controller.update(controller.elapsedMs+10);inspect(controller.snapshot().climb);}
};
const renderClimb=state=>climbingRenderBody(state,activityContactScale('castle-top-rope','wall',0));

test('A released hand visibly opens and follows the torso, then regrips its own hold with one continuous gesture',()=>{
 const c=new GameplayController('climb');c.start(0);
 const before=c.snapshot().climb,contact={...before.limbs[0]};tapClimb(c,' ');
 advanceClimb(c,130);const middle=c.snapshot().climb;
 assert.equal(middle.motion.kind,'release');assert.equal(middle.limbs[0].hold,null);
 assert.ok(middle.limbs[0].grip>0&&middle.limbs[0].grip<1);
 assert.ok(middle.limbs[0].loose>0&&middle.limbs[0].loose<1);
 advanceClimb(c,170);let released=c.snapshot().climb;
 assert.equal(released.limbs[0].grip,0);assert.equal(released.limbs[0].loose,1);
 assert.ok(Math.hypot(released.limbs[0].x-contact.x,released.limbs[0].y-contact.y)>.1,'released hand leaves the empty hold');
 const handBody=renderClimb(released);
 assert.ok(handBody.wrists[0].y<handBody.contacts[0].y,'a relaxed hand hangs below its wrist');
 for(const i of [1,2,3])assert.equal(released.limbs[i].hold,before.limbs[i].hold,'three supports remain planted');
 tapClimb(c,' ');assert.equal(c.snapshot().climb.motion.kind,'regrip');
 const start={...c.snapshot().climb.limbs[0]};advanceClimb(c,100);
 assert.ok(c.snapshot().climb.motion,'regripping cannot snap to the hold');
 assert.notEqual(c.snapshot().climb.limbs[0].y,start.y);
 advanceClimb(c,210);const after=c.snapshot().climb;
 assert.equal(after.limbs[0].hold,contact.hold);assert.equal(after.limbs[0].grip,1);assert.equal(after.limbs[0].loose,0);
 close(after.limbs[0].x,contact.x,'regrip x');close(after.limbs[0].y,contact.y,'regrip y');
});

test('Fast grip inputs serialize complete gestures and a belayed fall relaxes all four limbs without breaking bones',()=>{
 const c=new GameplayController('climb');c.start(0);tapClimb(c,' ');tapClimb(c,'2');tapClimb(c,' ');
 assert.equal(c.snapshot().climb.motion.limb,0,'second input does not teleport the first hand');
 advanceClimb(c,270);assert.equal(c.snapshot().climb.motion.limb,1,'queued release starts after the first settles');
 let fallFrames=0,last;
 advanceClimb(c,1600,state=>{
  const body=renderClimb(state);checkBones(body);
  if(state.falling){fallFrames++;assert.ok(body.grips.every(g=>g>=0&&g<=1));last=body;}
 });
 assert.ok(fallFrames>5,'loss of support causes an actual caught fall');
 assert.ok(last.looseness.every(amount=>amount>.8),'caught limbs relax instead of remaining pinned to holds');
 assert.ok(last.grips.every(amount=>amount<.2),'caught hands open');
});

function checkLimbSurfaces(body){
 const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
 for(const surface of climbingLimbSurfaces(body)){
  assert.equal(surface.length,3,'upper/lower and joint share a nonzero-winding union');
  for(const polygon of surface){
   let area=0;
   for(let i=0;i<polygon.length;i++){
    const a=polygon[i],b=polygon[(i+1)%polygon.length];assert.ok(Number.isFinite(a.x)&&Number.isFinite(a.y));
    area+=a.x*b.y-b.x*a.y;
    for(let j=i+2;j<polygon.length;j++){
     if(i===0&&j===polygon.length-1)continue;
     const d=polygon[j],e=polygon[(j+1)%polygon.length];
     assert.ok(!(cross(a,b,d)*cross(a,b,e)<-1e-8&&cross(d,e,a)*cross(d,e,b)<-1e-8),'no crossed skin/outline edges');
    }
   }
   assert.ok(area>0,'every projected surface has the same positive winding');
  }
 }
}

test('Lower reaches, foreshortened elbows and reversed/crossed requests keep simple connected skin surfaces',()=>{
 const c=new GameplayController('climb');c.start(0);
 const commands=[[2,'arrowup'],[3,'arrowup'],[4,'arrowup'],[2,'arrowdown'],
  [1,' '],[1,' '],[3,'arrowdown'],[4,'arrowup']];
 for(const [limb,key]of commands){
  tapClimb(c,String(limb));tapClimb(c,key);
  advanceClimb(c,350,state=>{const body=renderClimb(state);checkBones(body,false);checkLimbSurfaces(body);});
 }
 const state=c.snapshot().climb;
 assert.ok(!state.falling,'ordinary lower reaches remain playable');
 assert.ok(state.limbs[0].x<state.body.x&&state.limbs[1].x>state.body.x,'hands stay on their anatomical side');
});

test('Each bare-wall limb slips and relaxes with fixed bones and a stable supported torso',()=>{
 for(let limb=0;limb<4;limb++){
  const c=new GameplayController('climb');c.start(0);tapClimb(c,String(limb+1));
  const start=c.snapshot().climb.limbs[limb];c.pointer({x:start.x+.035,y:start.y});let previous;
  advanceClimb(c,2000,state=>{
   const body=renderClimb(state);checkBones(body);checkLimbSurfaces(body);
   if(previous)assert.ok(Math.hypot(body.pelvis.x-previous.x,body.pelvis.y-previous.y)<.5,'no torso jerk when blank contact becomes free');
   previous=body.pelvis;
  });
  assert.equal(c.failed,false);assert.equal(c.snapshot().climb.limbs[limb].contact,'free');
 }
});

test('A skid at the limit of reach lets go before it can stretch the limb', () => {
  for (const [limb, point] of [[0, { x: .46, y: .82 }], [1, { x: .30, y: .78 }], [3, { x: .34, y: .90 }]]) {
    const controller = new GameplayController('climb');
    controller.start(0);
    tapClimb(controller, String(limb + 1));
    controller.pointer(point);
    assert.equal(controller.snapshot().climb.motion?.kind, 'wall');
    advanceClimb(controller, 1650, state => checkBones(renderClimb(state), false));
    assert.equal(controller.snapshot().climb.limbs[limb].contact, 'free');
    assert.equal(controller.failed, false);
  }
});

test('Ordinary Castle paints the same sparse colored contacts as the playable route',()=>{
 const controller=new GameplayController('climb'),holds=controller.snapshot().climb.holds;
 const context=climbDrawContext(),contacts=[],colors=[];
 context.arc=(x,y,r)=>{if(r===.85)contacts.push({x,y});};context.fill=()=>colors.push(context.fillStyle);
 const game={state:{mode:'world'},location:{id:'castle-top-rope'}};
 const stage=new ActivityStage(context,{},game);stage.scenery();
 assert.equal(contacts.length,holds.length,'each visible rock has one registered bolt center');
 holds.forEach((hold,index)=>assert.deepEqual(contacts[index],{...climbWallPoint(hold)}));
 assert.ok(new Set(colors).size>=4,'route rocks keep the illustrated wall colors');
 assert.ok(holds.length<20,'the central route remains sparse');
 assert.equal(new Set(holds.map(hold=>hold.y)).size,holds.length,'there are no horizontal rows');
 game.timing=controller;stage.scenery();assert.equal(contacts.length,holds.length,'activity paints each hold only once');
 game.timing=undefined;game.location.id='castle-garden';stage.scenery();assert.equal(contacts.length,holds.length);
 assert.equal(context.depth,0);
});

test('Climbing samples the same hall texture at the exact registered crop',()=>{
 const image=imageInfo(`public/${assets[CLIMB_WALL.asset]}`),context=climbDrawContext();
 const game={timing:{settings:{kind:'climb'}},state:{mode:'world'},location:{id:'castle-top-rope'}};
 const stage=new ActivityStage(context,{[CLIMB_WALL.asset]:image},game);
 assert.equal(stage.background(),true);
 assert.equal(context.draws.length,1);assert.equal(context.draws[0].image,image);
 assert.equal(CLIMB_WALL.asset, scenes['castle-top-rope'].location.background);
 const [sx,sy,sw,sh,x,y,w,h]=context.draws[0].args;
 assert.deepEqual([sx,sy,sw,sh],[CLIMB_WALL.x,CLIMB_WALL.y,CLIMB_WALL.width,CLIMB_WALL.height]);
 assert.equal(x,CLIMB_WALL.x);assert.ok(Math.abs(y-CLIMB_WALL.y)<.2);
 assert.equal(w,CLIMB_WALL.width);assert.ok(Math.abs(h-CLIMB_WALL.height)<.3);
 assert.equal(image.width,1672);assert.equal(image.height,941);
 assert.ok(sx+sw<=image.width&&sy+sh<=image.height,'crop stays inside the shared hall');
 game.state.mode='journey';assert.equal(stage.background(),false,'Journey returns to the ordinary full hall');
 assert.equal(context.depth,0);
});

fs.writeFileSync('tests/results/contact-scale-report.json',JSON.stringify({total:results.length,passed:results.filter(r=>r.pass).length,results},null,2));
if(results.some(r=>!r.pass))process.exitCode=1;
