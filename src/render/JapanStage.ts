import type {Assets,DialogueLine,Actor} from '../core/types';
import type {Game} from '../core/Game';
import {actorScale} from '../actors/Actor';
import {CANOE_POSE} from '../actors/CharacterAppearance';
import {activityContactScale} from '../content/scaleProfiles';
import {uiText,uiWrap,uiLines,uiLink} from '../ui/tokens';
import {scaleReviewActors} from '../platform/scaleReview';
import {drawMealCharacter,drawMealPhone} from '../actors/MealAppearance';

/** Small presentation components for fixed-seated and canoe scenes.
 * They share the game's data/input/save systems; no second game implementation.
 * The craft, paddles, guests, table occluder and interface are separate assets. */
export class JapanStage {
 constructor(private c:CanvasRenderingContext2D,private assets:Assets,private g:Game){}
 render():void {
  if(this.g.content.activity==='seated-meal')this.meal();
  if(this.g.content.activity==='canoe')this.canoe();
 }
 private meal():void {
  const c=this.c,g=this.g;
  c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  // Registered complete poses keep all five identities and their chair contacts.
  for(const who of ['nur','enrico','yugo','family'] as const){
   drawMealCharacter(c,this.assets,who,g.scriptPresentation);
  }
  c.drawImage(this.assets.sushiFront,0,0,1672,941);
  drawMealPhone(c,g.scriptPresentation);
  c.restore();
 }
 private canoe():void {
  const c=this.c,g=this.g,p=scaleReviewActors(g)?.[0]??g.state.player,a=g.activity;
  const k=activityContactScale(g.location.id,'boat',p.y);
  const timing=g.timing?.snapshot();
  const moving=p.moving,flow=timing?.kind==='canoe'?timing.flow:0;
  const stroke=timing?.kind==='canoe'?timing.stroke:0;
  c.save();c.translate(p.x,p.y);c.scale(p.direction==='left'?-k:k,k);
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  const ripple=Math.sin(g.state.elapsed*1.5)*1.5;
  // Water contacts and wake stay on the water rather than travelling as opaque pixels.
  c.strokeStyle='rgba(230,249,255,.55)';c.lineWidth=2;
  for(let i=0;i<4;i++){
   const r=(i*17+(moving?(g.state.elapsed*(26+flow*34))%17:0));
   c.beginPath();c.ellipse(-20,4+r*.2,180+r,9+r*.13,0,.05,Math.PI-.05);c.stroke();
  }
  c.translate(0,ripple);
  const boat=this.assets.canoe,pose=CANOE_POSE;
  c.drawImage(boat,-pose.pivotX,-pose.pivotY,pose.width,pose.width*boat.height/boat.width);
  // Paddles rotate as rigid pieces around the same grips: no stretched arms.
  for(const [index,{x,y}] of pose.grips.entries()){
   const key=timing?.lastKey;
   const selected=key===(index===0?'left':'right')||key==='up'||key==='down';
   const scriptedStroke=g.scriptPresentation.scriptedPaddling&&!timing;
   const impulse=scriptedStroke
    ? .5+.5*Math.sin(g.state.elapsed*3+index*Math.PI)
    : selected&&stroke>0?Math.sin((1-stroke)*Math.PI):0;
   // A small stroke stays within the width of both painted fists; the shaft
   // remains threaded through the upper and lower grip throughout its arc.
   c.save();c.translate(x,y);c.rotate(-.46+impulse*.10*(key==='down'?-.65:1));
   c.drawImage(this.assets.paddle,-12,-4,24,132);c.restore();
   if(impulse>.25){
    c.strokeStyle='rgba(242,253,255,.8)';c.lineWidth=2;
    c.beginPath();c.ellipse(x+45-impulse*30,y+111,13+flow*5,4,0,0,Math.PI*2);c.stroke();
   }
  }
  if(a.bees>0){
   const phase=g.state.elapsed*3;
   const bx=125+Math.sin(phase)*28,by=-147+Math.cos(phase*.7)*12;
   c.fillStyle='#f5cd63';c.strokeStyle='#614331';c.lineWidth=1;
   c.beginPath();c.ellipse(bx,by,6,4,0,0,Math.PI*2);c.fill();c.stroke();
   c.strokeStyle='#59402e';c.beginPath();c.moveTo(bx-1,by-4);c.lineTo(bx-1,by+4);c.stroke();
   c.fillStyle='rgba(246,252,255,.82)';for(const ox of [-3,3]){c.beginPath();c.ellipse(bx+ox,by-5,3,5,ox*.15,0,Math.PI*2);c.fill();}
  }
  c.restore();
 }
 controls():void {
  const g=this.g,c=this.c;
  if(g.content.activity==='seated-meal'){
   const names:Record<string,string>={sushi:'Toast',translate:'Pass the phone',naru:'Naru',toya:'Continue'};
   for(const action of g.activeInteractions)uiLink(c,action.hit,names[action.id]??action.label,true,false,22);
  }else if(g.content.activity==='canoe'){
   const names:Record<string,string>={farm:'Ashore',view:'The view',bees:'Replay scene'};
   for(const action of g.activeInteractions){
    if(!names[action.id])continue;
    const anchor=action.marker??action.position;
    uiText(c,names[action.id],anchor.x,anchor.y+7,20,undefined,'center',false,true);
   }
  }
 }
 translator(line:DialogueLine):void {
  const c=this.c;
  c.save();c.fillStyle='#252528';c.strokeStyle='rgba(248,241,231,.4)';c.lineWidth=1;
  c.beginPath();c.roundRect(375,265,300,365,19);c.fill();c.stroke();
  uiText(c,'Translation',525,309,18,'#d5c7b8','center');
  uiWrap(c,line.text,395,356,260,19,27,'#f8f1e7',uiLines(c,line.text,260,19).length);c.restore();
 }
 addHeldItems():void {
  if(this.g.location.id!=='toya-farm'||(!this.g.scriptPresentation.icecream&&!this.g.state.observations.has('icecream')))return;
  for(const a of this.g.actors){
   const c=this.c,k=actorScale(a);c.save();c.translate(a.x,a.y);c.scale(a.direction==='left'?-k:k,k);
   // Small hand prop; the original approved body and gait are unmodified.
   c.translate(a.id==='nur'?-18:-23,a.id==='nur'?-74:-73);c.fillStyle='#c48c52';c.strokeStyle='#68483d';c.lineWidth=1;
   c.beginPath();c.moveTo(-6,-7);c.lineTo(7,-7);c.lineTo(1,13);c.closePath();c.fill();c.stroke();
   c.fillStyle='#fff0d1';c.beginPath();c.arc(0,-12,8,0,Math.PI*2);c.fill();c.stroke();
   c.fillStyle='#fff7e7';c.beginPath();c.arc(-1,-19,5,0,Math.PI*2);c.fill();c.restore();
  }
 }
}
