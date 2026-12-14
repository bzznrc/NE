import type {Assets} from '../core/types';
import type {Game} from '../core/Game';
import type {GameplaySnapshot} from '../activities/GameplayController';
import {CANOE_POSE,CANOE_CAPSIZE_POSE} from '../actors/CharacterAppearance';
import {activityContactScale} from '../content/scaleProfiles';
import {scaleReviewActors} from '../platform/scaleReview';
import {drawMealCharacters,drawMealPhone,mealTableClearances} from '../actors/MealAppearance';
import {effectOpacity} from '../systems/SceneEffects';
import {drawSplash,drawWake} from './WaterMotion';
import {drawContactShadow} from './SceneContacts';
import {drawBackdropCutout, type CutoutOutline} from './SceneForeground';

// Each contour follows a piece of foreground furniture in the Osaka painting.
// The open chair seats and floor retain the original depth between the pieces.
const sushiForeground: readonly CutoutOutline[] = [
 [[706,608],[834,606],[1036,604],[1198,602],[1295,598],[1353,600],
  [1401,618],[1425,637],[1435,650],[1436,688],[1409,703],[778,720],[706,626]],
 [[929,574],[944,577],[950,582],[948,626],[946,639],[955,647],[950,653],
  [918,655],[912,649],[918,639],[916,587],[920,578]],
 [[1142,573],[1157,573],[1165,581],[1164,622],[1162,638],[1171,646],
  [1166,651],[1133,652],[1126,647],[1133,638],[1131,583]],
 [[1364,662],[1381,655],[1406,655],[1430,660],[1463,677],[1508,684],
  [1543,674],[1555,675],[1562,684],[1553,696],[1510,705],[1466,707],
  [1411,694],[1372,681],[1364,675]],
];

/** Small presentation components for fixed-seated and canoe scenes.
 * They share the game's data/input/save systems; no second game implementation.
 * The room painting supplies its own foreground around the separate cast and craft. */
export class JapanStage {
 constructor(private c:CanvasRenderingContext2D,private assets:Assets,private g:Game){}
 render(state = this.g.timing?.snapshot()):void {
  if(this.g.content.activity==='seated-meal')this.meal();
  if(this.g.content.activity==='canoe')this.canoe(state);
 }
 private meal():void {
  const c=this.c,g=this.g;
  c.save();c.imageSmoothingEnabled=false;
  // Registered complete poses keep all five identities and their chair contacts.
  drawMealCharacters(c,this.assets,g.scriptPresentation);
  const clearances=mealTableClearances(g.scriptPresentation)
   .map(polygon=>polygon.map(({x,y})=>[x,y] as const));
  drawBackdropCutout(c,this.assets[g.location.background],sushiForeground,clearances);
  drawMealPhone(c,g.scriptPresentation);
  c.restore();
 }
 private canoe(timing:GameplaySnapshot|undefined):void {
  const c=this.c,g=this.g,p=scaleReviewActors(g)?.[0]??g.state.player;
  const k=activityContactScale(g.location.id,'boat',p.y);
  const canoe=timing?.canoe;
  const flow=canoe?.speed??0;
  c.save();c.translate(p.x,p.y);c.scale(p.direction==='left'?-k:k,k);
  c.imageSmoothingEnabled=false;
  const ripple=Math.sin(g.state.elapsed*1.5)*1.5;
  drawContactShadow(c,0,7,canoe?.capsized?180:218,12,.31);
  drawWake(c,g.state.elapsed,flow,177);
  if(canoe?.capsized){
   // Dedicated complete water poses: both occupants are outside the overturned
   // hull, with floating paddles. Never rotate the seated people with the boat.
   const pose=CANOE_CAPSIZE_POSE,image=this.assets[pose.asset];
   c.translate(0,ripple);
   if(image)c.drawImage(image,-pose.pivotX,-pose.pivotY,pose.width,pose.width*pose.sourceHeight/pose.sourceWidth);
   drawSplash(c,-72,-2,timing!.fallSeconds,72);
   drawSplash(c,74,6,timing!.fallSeconds-.09,64,.85);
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
   const age=at>0&&timing?(timing.elapsedMs-(at-1))/1000:Infinity;
   const stroke=age<.5?Math.sin(Math.PI * Math.pow(age/.5,.8)):0;
   const impulse=scriptedStroke
    ? .5+.5*Math.sin(g.state.elapsed*3+index*Math.PI)
    : stroke;
   // A small stroke stays within the width of both painted fists; the shaft
   // remains threaded through the upper and lower grip throughout its arc.
   const angle=-.46+impulse*.16;
   c.save();c.translate(x,y);c.rotate(angle);
   const paddle=pose.paddle;
   c.drawImage(this.assets.paddle,-paddle.width/2,-paddle.gripInset,paddle.width,paddle.height);c.restore();
   const splashAge=scriptedStroke ? (1-impulse)*.6 : age-.045;
   const surfaceX=x-Math.tan(angle)*(paddle.waterline-y);
   drawSplash(c,surfaceX,paddle.waterline,splashAge,18+flow*8,.55+flow*.45);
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
