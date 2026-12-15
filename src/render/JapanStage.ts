import type {Assets} from '../core/types';
import type {Game} from '../core/Game';
import {CANOE_POSE} from '../actors/CharacterAppearance';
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
 [[706,608],[1036,604],[1350,599],[1453,630],[1380,656],[1412,682],
  [1409,703],[778,720],[706,626]],
 // The near left table leg and high-chair rails occlude shins; the open
 // spaces between those pieces still show the diners' legs and shoes.
 [[777,703],[802,704],[802,916],[795,921],[772,919],[772,910]],
 [[630,582],[639,579],[646,597],[674,605],[694,757],[689,862],
  [674,865],[677,774],[662,655],[650,624],[640,615]],
 [[929,574],[944,577],[950,582],[948,626],[946,639],[955,647],[950,653],
  [918,655],[912,649],[918,639],[916,587],[920,578]],
 [[1142,573],[1157,573],[1165,581],[1164,622],[1162,638],[1171,646],
  [1166,651],[1133,652],[1126,647],[1133,638],[1131,583]],
 [[1364,662],[1381,655],[1406,655],[1430,660],[1463,677],[1508,684],
  [1543,674],[1555,675],[1562,684],[1553,696],[1510,705],[1466,707],
  [1411,694],[1372,681],[1364,675]],
 [[1485,683],[1552,675],[1557,696],[1546,702],[1496,711],[1450,922],
  [1431,920],[1478,708],[1475,699]],
];

/** Small presentation components for fixed-seated and canoe scenes.
 * They share the game's data/input/save systems; no second game implementation.
 * The room painting supplies its own foreground around the separate cast and craft. */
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
  drawMealCharacters(c,this.assets,g.scriptPresentation);
  const clearances=mealTableClearances(g.scriptPresentation)
   .map(polygon=>polygon.map(({x,y})=>[x,y] as const));
  drawBackdropCutout(c,this.assets[g.location.background],sushiForeground,clearances);
  drawMealPhone(c,g.scriptPresentation);
  c.restore();
 }
 private canoe():void {
  const c=this.c,g=this.g,p=scaleReviewActors(g)?.[0]??g.state.player;
  const k=activityContactScale(g.location.id,'boat',p.y);
  const canoe=g.scriptPresentation.canoe;
  const flow=canoe ? Math.min(1, .14+(canoe.target-canoe.progress)*4+(canoe.frantic ? .22 : 0)) : 0;
  c.save();c.translate(p.x,p.y);c.scale(k,k);
  c.imageSmoothingEnabled=false;
  const ripple=Math.sin(g.state.elapsed*1.5)*1.5;
  drawContactShadow(c,0,7,218,12,.31);
  drawWake(c,g.state.elapsed,flow,177);
  c.translate(0,ripple);
  const boat=this.assets.canoe,pose=CANOE_POSE;
  const paddle=pose.paddle, waterY=paddle.waterline-ripple;
  // Paddles rotate as rigid pieces around the same grips: no stretched arms.
  for(const [index,{x,y}] of pose.grips.entries()){
   // The complete canoe drawing seats Nur at the left grip, Enrico at right.
   const who=index===0?'nur':'enrico';
   const duration=canoe?.frantic ? .38 : .58;
   let age=canoe ? canoe.elapsed-canoe.strokes[who] : Infinity;
   if(canoe && age>1.3){
    // Let an idle partner join the stroke naturally on the next downbeat.
    const interval=canoe.frantic ? .8 : 1.65;
    const phase=(canoe.elapsed+index*interval*.5)%interval;
    if(canoe.elapsed>.65 && age-phase>1.3) age=phase;
   }
   const impulse=age<duration ? Math.sin(Math.PI*Math.pow(age/duration,.8)) : 0;
   // A small stroke stays within the width of both painted fists; the shaft
   // remains threaded through the upper and lower grip throughout its arc.
   const angle=-.46+impulse*.16;
   // The blade tilts out of the picture plane on recovery. Its shaft
   // stays on the line through both hands while the tip clears the surface.
   const phase=age/duration;
   const recovery=phase>.42 && phase<1 ? Math.sin(Math.PI*(phase-.42)/.58)**2 : 0;
   c.save();
   c.beginPath();c.rect(-pose.pivotX,-pose.pivotY,pose.width,pose.pivotY+waterY);c.clip();
   c.translate(x,y);c.rotate(angle);c.scale(1,1-.48*recovery);
   c.drawImage(this.assets.paddle,-paddle.width/2,-paddle.gripInset,paddle.width,paddle.height);c.restore();
   const splashAge=age-.045;
   const surfaceX=x-Math.tan(angle)*(waterY-y);
   drawSplash(c,surfaceX,waterY,splashAge,18+flow*8,.55+flow*.45);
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
