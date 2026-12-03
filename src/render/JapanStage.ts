import type {Assets} from '../core/types';
import type {Game} from '../core/Game';
import {CANOE_POSE,CANOE_CAPSIZE_POSE} from '../actors/CharacterAppearance';
import {activityContactScale} from '../content/scaleProfiles';
import {scaleReviewActors} from '../platform/scaleReview';
import {drawMealCharacter,drawMealPhone,mealTableClearances} from '../actors/MealAppearance';
import {effectOpacity} from '../systems/SceneEffects';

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
  c.save();c.imageSmoothingEnabled=false;
  // Registered complete poses keep all five identities and their chair contacts.
  for(const who of ['nur','enrico','yugo','family'] as const){
   drawMealCharacter(c,this.assets,who,g.scriptPresentation);
  }
  // Follow the painted furniture, rather than the old mask's bounding polygon:
  // its strip of wall/chair pixels above the table cut every torso flat and
  // its right wedge erased Naru well above his high-chair tray.
  c.save();c.beginPath();
  c.moveTo(705,609);c.lineTo(834,607);c.lineTo(1036,605);
  c.lineTo(1198,604);c.lineTo(1295,600);
  c.lineTo(1360,618);c.lineTo(1410,638);c.lineTo(1435,656);
  c.lineTo(1450,941);c.lineTo(690,941);c.lineTo(690,625);c.closePath();
  // The actual drinks rise above the table; their surrounding air stays clear.
  c.moveTo(916,577);c.lineTo(949,574);c.lineTo(957,642);
  c.lineTo(915,648);c.closePath();
  c.moveTo(1132,575);c.lineTo(1164,576);c.lineTo(1172,645);
  c.lineTo(1128,646);c.closePath();
  // Only the near tray and chair frame occlude the child. The upholstered
  // back is already in the room painting, naturally behind his complete pose.
  c.moveTo(1345,658);c.lineTo(1380,650);c.lineTo(1450,671);
  c.lineTo(1530,658);c.lineTo(1557,682);c.lineTo(1672,941);
  c.lineTo(1320,941);c.closePath();
  c.clip();
  const clearances=mealTableClearances(g.scriptPresentation);
  for(const polygon of clearances){
   // Intersect the furniture silhouette with a second clip so overlapping
   // table/chair shapes cannot cancel each other's winding around the hand.
   c.beginPath();c.rect(0,0,1672,941);
   c.moveTo(polygon[0].x,polygon[0].y);
   for(const point of polygon.slice(1))c.lineTo(point.x,point.y);
   c.closePath();
   c.clip('evenodd');
  }
  c.drawImage(this.assets.sushiFront,0,0,1672,941);c.restore();
  drawMealPhone(c,g.scriptPresentation);
  c.restore();
 }
 private canoe():void {
  const c=this.c,g=this.g,p=scaleReviewActors(g)?.[0]??g.state.player;
  const k=activityContactScale(g.location.id,'boat',p.y);
  const timing=g.timing?.snapshot(),canoe=timing?.canoe;
  const moving=p.moving,flow=canoe?Math.min(1,canoe.speed/3):0;
  c.save();c.translate(p.x,p.y);c.scale(p.direction==='left'?-k:k,k);
  c.imageSmoothingEnabled=false;
  const ripple=Math.sin(g.state.elapsed*1.5)*1.5;
  // Water contacts and wake stay on the water rather than travelling as opaque pixels.
  c.strokeStyle='rgba(230,249,255,.55)';c.lineWidth=2;
  for(let i=0;i<4;i++){
   const r=(i*17+(moving?(g.state.elapsed*(26+flow*34))%17:0));
   c.beginPath();c.ellipse(-20,4+r*.2,180+r,9+r*.13,0,.05,Math.PI-.05);c.stroke();
  }
  if(canoe?.capsized){
   // Dedicated complete water poses: both occupants are outside the overturned
   // hull, with floating paddles. Never rotate the seated people with the boat.
   const pose=CANOE_CAPSIZE_POSE,image=this.assets[pose.asset];
   c.translate(0,ripple);
   if(image)c.drawImage(image,-pose.pivotX,-pose.pivotY,pose.width,pose.width*pose.sourceHeight/pose.sourceWidth);
   c.strokeStyle='rgba(243,254,255,.82)';c.lineWidth=2;
   for(let i=0;i<6;i++){
    const x=(i-2.5)*39,y=2+Math.sin(g.state.elapsed*9+i)*3;
    c.beginPath();c.moveTo(x,y);c.lineTo(x-3,y-7-Math.sin(i)*4);c.stroke();
   }
   c.restore();return;
  }
  const wobble=canoe?.wobble??0;
  c.translate(0,ripple);c.rotate(wobble*.13);
  const boat=this.assets.canoe,pose=CANOE_POSE;
  // Paddles rotate as rigid pieces around the same grips: no stretched arms.
  for(const [index,{x,y}] of pose.grips.entries()){
   const scriptedStroke=g.scriptPresentation.scriptedPaddling&&!timing;
   // The complete canoe drawing seats Nur at the left grip, Enrico at right.
   const at=index===0?canoe?.strokes.nur??0:canoe?.strokes.enrico??0;
   const stroke=at>0&&timing?Math.max(0,1-(timing.elapsedMs-(at-1))/500):0;
   const impulse=scriptedStroke
    ? .5+.5*Math.sin(g.state.elapsed*3+index*Math.PI)
    : stroke>0?Math.sin((1-stroke)*Math.PI):0;
   // A small stroke stays within the width of both painted fists; the shaft
   // remains threaded through the upper and lower grip throughout its arc.
   c.save();c.translate(x,y);c.rotate(-.46+impulse*.16);
   c.drawImage(this.assets.paddle,-12,-4,24,132);c.restore();
   if(impulse>.25){
    c.strokeStyle='rgba(242,253,255,.8)';c.lineWidth=2;
    c.beginPath();c.ellipse(x+45-impulse*30,y+111,13+flow*5,4,0,0,Math.PI*2);c.stroke();
   }
  }
  // The complete illustrated hands wrap the shaft. Draw the rigid paddles
  // behind this drawing so fingers and the near hull provide real occlusion.
  c.drawImage(boat,-pose.pivotX,-pose.pivotY,pose.width,pose.width*boat.height/boat.width);
  const waspOpacity=effectOpacity(g.scriptPresentation.effects,'wasp');
  if(waspOpacity>0){
   c.save();c.globalAlpha*=waspOpacity;
   const phase=g.state.elapsed*3;
   const bx=125+Math.sin(phase)*28,by=-147+Math.cos(phase*.7)*12;
   c.fillStyle='#f5cd63';c.strokeStyle='#614331';c.lineWidth=1;
   c.beginPath();c.ellipse(bx,by,6,4,0,0,Math.PI*2);c.fill();c.stroke();
   c.strokeStyle='#59402e';c.beginPath();c.moveTo(bx-1,by-4);c.lineTo(bx-1,by+4);c.stroke();
   c.fillStyle='rgba(246,252,255,.82)';for(const ox of [-3,3]){c.beginPath();c.ellipse(bx+ox,by-5,3,5,ox*.15,0,Math.PI*2);c.fill();}
   c.restore();
  }
  c.restore();
 }
}
