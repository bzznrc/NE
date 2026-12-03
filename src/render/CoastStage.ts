import type {Assets,BoardRider} from '../core/types';
import type {Game} from '../core/Game';
import {activityContactScale} from '../content/scaleProfiles';
import {ACTIVITY_POSES,CHARACTERS,windBoomContacts} from '../actors/CharacterAppearance';
import {interfaceTokens} from '../ui/tokens';
import {routePoint,surfWave} from '../activities/settings';

/** Small layered sea vignette. Both body poses are rigid isolated artwork;
 * sail, shadows, wakes and interaction UI are independent draw operations. */
export class CoastStage {
 constructor(private c:CanvasRenderingContext2D,private assets:Assets,private game:Game){}
 get active():boolean{return this.game.content.activity==='coast'&&this.game.coast.phase!=='beach';}
 render():void{
  if(!this.active)return;
  const g=this.game,c=this.c,a=g.coast;
  // Deliberately restrained water glints, with no motion in accessibility mode.
  const phase=a.elapsed;
  c.save();c.strokeStyle='rgba(245,252,251,.25)';c.lineWidth=1.5;
  for(let i=0;i<9;i++){
   const x=845+i*71+Math.sin(phase*.35+i)*7,y=477+(i%3)*42;
   c.beginPath();c.moveTo(x,y);c.lineTo(x+18,y-1);c.stroke();
  }c.restore();
  const state=g.timing?.snapshot();
  if(state?.surf){
   const s=state.surf,contact=a.surf;
   // The bright shoulder is the actual useful part of this wave. It changes
   // with the simulation target, so moving along it has a visible purpose.
   const targetX=contact.x+(s.wave-s.position)*surfWave.positionScale;
   const halfWidth=surfWave.catchRadius*surfWave.positionScale;
   c.save();c.lineCap='round';
   c.strokeStyle='rgba(136,210,210,.48)';c.lineWidth=16;
   c.beginPath();c.moveTo(950,contact.y+19);c.bezierCurveTo(1080,contact.y-24,1350,contact.y+39,1510,contact.y-2);c.stroke();
   c.strokeStyle='rgba(245,253,245,.87)';c.lineWidth=3;
   c.beginPath();c.moveTo(targetX-halfWidth,contact.y+7);c.quadraticCurveTo(targetX,contact.y-3,targetX+halfWidth,contact.y+11);c.stroke();
   for(let i=0;i<8;i++){
    c.fillStyle=`rgba(244,254,250,${.35+(i%3)*.1})`;
    const x=targetX-halfWidth+i*halfWidth*2/7+Math.sin(phase*2+i)*3;
    c.fillRect(x,contact.y+15+Math.sin(i+phase)*3,3,2);
   }
   c.restore();
  }
  if(state?.windsurf){
   const p=a.wind,goal=routePoint('windsurf',1),bx=goal.x,by=goal.y;
   c.save();c.translate(bx,by+Math.sin(phase*1.5));
   c.strokeStyle='rgba(243,252,246,.55)';c.lineWidth=2;c.beginPath();c.ellipse(0,2,14,4,0,0,Math.PI*2);c.stroke();
   c.fillStyle='#dca36b';c.strokeStyle='#664e43';c.lineWidth=1;
   c.beginPath();c.moveTo(-6,0);c.lineTo(-3,-19);c.lineTo(3,-19);c.lineTo(7,0);c.closePath();c.fill();c.stroke();
   c.strokeStyle='#f8edd3';c.beginPath();c.moveTo(0,-17);c.lineTo(0,-29);c.stroke();
   c.fillStyle='#e7c495';c.fillRect(0,-29,12,7);
   // Wind direction remains in the world next to the rig rather than becoming
   // another abstract action lane.
   const wind=state.windsurf.wind;
   c.restore();c.save();c.translate(p.x+80,p.y-135);c.rotate(wind);
   c.strokeStyle='rgba(255,244,215,.8)';c.lineWidth=2;
   c.beginPath();c.moveTo(-18,0);c.lineTo(18,0);c.lineTo(10,-6);c.moveTo(18,0);c.lineTo(10,6);c.stroke();c.restore();
  }
  const riders=a.phase==='surf'?[{who:'nur' as const,actor:a.surf}]:[{who:'enrico' as const,actor:a.wind}];
  for(const {who,actor} of riders)this.rider(who,actor);
 }
 private rider(who:'nur'|'enrico',p:BoardRider):void{
  const c=this.c,g=this.game;
  const pose=who==='nur'?ACTIVITY_POSES.nurSurf:ACTIVITY_POSES.enricoWind;
  const k=activityContactScale(g.location.id,'board',p.y)*CHARACTERS[who].adultHeight/pose.adultHeight;
  const t=g.coast.elapsed;
  const bob=Math.sin(t*1.3+(who==='nur'?0:1.7))*1.2;
  const state=g.timing?.snapshot();
  const surf=who==='nur'?state?.surf:undefined,wind=who==='enrico'?state?.windsurf:undefined;
  const falling=surf?.falling||wind?.falling;
  const speed=surf?.speed??wind?.speed??0;
  const lean=surf?surf.balance*.19+surf.lean*.05:wind?wind.heel*.13:0;
  c.save();c.translate(p.x,p.y);c.scale(k,k);
  c.imageSmoothingEnabled=false;
  // Water contacts stay below the board and are not baked into either sprite.
  c.strokeStyle='rgba(239,253,255,.74)';c.lineWidth=2;
  for(let i=0;i<3;i++){
   const r=i*8+(p.moving?(t*(16+speed*2))%8:0);
   c.beginPath();c.ellipse(0,6+i*4,83+r,5+i*2,0,.04,Math.PI-.04);c.stroke();
  }
  c.translate(0,bob+(falling?25:0));
  // A small rigid trim around the board contact preserves every grip and joint.
  c.rotate(falling?1.15:lean);
  if(falling)c.globalAlpha=.6;
  if(who==='nur'){
   c.scale(p.direction==='left'?-1:1,1);
   c.drawImage(this.assets[pose.asset],-pose.pivotX,-pose.pivotY,pose.width,pose.height);
  }else{
   // The illustrated windsurfing stance faces left. Mirror the WHOLE rig,
   // never a separate limb, to keep hands, boom, sail and board aligned.
   c.scale(p.direction==='right'?-1:1,1);
   c.fillStyle='#f3e6c3';c.strokeStyle='#775d4a';c.lineWidth=1.6;
   c.beginPath();c.moveTo(-94,3);c.quadraticCurveTo(-55,-5,30,-2);c.quadraticCurveTo(76,0,80,4);c.quadraticCurveTo(10,14,-72,10);c.closePath();c.fill();c.stroke();
   c.strokeStyle='#8faaa1';c.lineWidth=3;c.beginPath();c.moveTo(-65,4);c.lineTo(52,5);c.stroke();
   this.sail(((wind?.sail??.5)-.5)*2);
   c.drawImage(this.assets[pose.asset],-pose.pivotX,-pose.pivotY,pose.width,pose.height);
  }
  c.restore();
  if(falling){
   c.save();c.strokeStyle='rgba(246,255,255,.9)';c.lineWidth=3;
   for(let i=0;i<7;i++){
    const angle=Math.PI*(.1+i*.13),r=18+Math.sin(t*5+i)*7;
    c.beginPath();c.moveTo(p.x+Math.cos(angle)*r,p.y-2-Math.sin(angle)*r*.5);
    c.lineTo(p.x+Math.cos(angle)*(r+9),p.y-2-Math.sin(angle)*(r+11));c.stroke();
   }c.restore();
  }
  if(g.state.scaleGuide){
   const height=activityContactScale(g.location.id,'board',p.y)*CHARACTERS[who].adultHeight;
   c.save();c.strokeStyle='#9fe7d8';c.lineWidth=2;c.beginPath();c.moveTo(p.x+95,p.y);c.lineTo(p.x+95,p.y-height);c.stroke();
   c.fillStyle='#f8f1e7';c.font=`17px ${interfaceTokens.font}`;c.textAlign='center';c.fillText(`${who} / board contact`,p.x,p.y+35);c.restore();
  }
 }
 private sail(trim:number):void{
  const c=this.c;
  c.save();
  // A translucent monofilm centre reveals the actual water beneath the rig.
  c.beginPath();c.moveTo(-61,-218);c.quadraticCurveTo(-107+trim*19,-169,-126,-62);c.lineTo(-29,-15);c.closePath();
  c.fillStyle='rgba(248,237,212,.33)';c.fill();c.strokeStyle='#714f42';c.lineWidth=2.3;c.stroke();
  c.fillStyle='#d88748';c.beginPath();c.moveTo(-61,-218);c.lineTo(-80,-184);c.lineTo(-55,-178);c.closePath();c.fill();
  c.beginPath();c.moveTo(-126,-62);c.lineTo(-115,-86);c.lineTo(-36,-40);c.lineTo(-29,-15);c.closePath();c.fill();
  c.strokeStyle='#d59353';c.lineWidth=3;
  for(const y of [-174,-137,-99]){
   const x=-61-(y+218)*.43;c.beginPath();c.moveTo(x,y);c.lineTo(-61+(y+218)*.16,y+12);c.stroke();
  }
  c.strokeStyle='#3a4148';c.lineWidth=3;c.beginPath();c.moveTo(-61,-218);c.lineTo(-27,-2);c.stroke();
  // The rigid boom passes through measured source hand contacts. The complete
  // rig, including this path, is mirrored/leaned under the same transform.
  const boom=windBoomContacts();
  c.lineWidth=2.5;c.beginPath();c.moveTo(boom.clew.x,boom.clew.y);
  c.quadraticCurveTo(boom.outer.x,boom.outer.y,boom.front.x,boom.front.y);
  c.lineTo(boom.rear.x,boom.rear.y);
  c.quadraticCurveTo(boom.inner.x,boom.inner.y,boom.clew.x,boom.clew.y);c.stroke();
  c.restore();
 }
}
