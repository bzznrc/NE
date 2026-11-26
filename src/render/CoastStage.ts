import type {Assets,BoardRider} from '../core/types';
import type {Game} from '../core/Game';
import {activityContactScale} from '../content/scaleProfiles';
import {ACTIVITY_POSES,CHARACTERS,windBoomContacts} from '../actors/CharacterAppearance';
import {interfaceTokens} from '../ui/tokens';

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
  const riders=[{who:'nur' as const,actor:a.surf},{who:'enrico' as const,actor:a.wind}].sort((p,q)=>p.actor.y-q.actor.y);
  for(const {who,actor} of riders)this.rider(who,actor);
 }
 private rider(who:'nur'|'enrico',p:BoardRider):void{
  const c=this.c,g=this.game;
  const pose=who==='nur'?ACTIVITY_POSES.nurSurf:ACTIVITY_POSES.enricoWind;
  const k=activityContactScale(g.location.id,'board',p.y)*CHARACTERS[who].adultHeight/pose.adultHeight;
  const t=g.coast.elapsed;
  const bob=Math.sin(t*1.3+(who==='nur'?0:1.7))*1.2;
  const timing=g.timing?.snapshot();
  const selected=timing?.kind===(who==='nur'?'surf':'windsurf');
  const impulse=selected?timing?.stroke??0:0;
  const key=timing?.lastKey;
  const trim=key==='left'?-1:key==='right'?1:key==='up'?.5:-.5;
  const lean=trim*impulse*(who==='nur'?.035:.022);
  c.save();c.translate(p.x,p.y);c.scale(k,k);
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  // Water contacts stay below the board and are not baked into either sprite.
  c.strokeStyle='rgba(239,253,255,.74)';c.lineWidth=2;
  for(let i=0;i<3;i++){
   const r=i*8+(p.moving?(t*16)%8:0);
   c.beginPath();c.ellipse(0,6+i*4,83+r,5+i*2,0,.04,Math.PI-.04);c.stroke();
  }
  c.translate(0,bob);
  // A small rigid trim around the board contact preserves every grip and joint.
  c.rotate(lean);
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
   this.sail();
   c.drawImage(this.assets[pose.asset],-pose.pivotX,-pose.pivotY,pose.width,pose.height);
  }
  c.restore();
  if(g.state.scaleGuide){
   const height=activityContactScale(g.location.id,'board',p.y)*CHARACTERS[who].adultHeight;
   c.save();c.strokeStyle='#9fe7d8';c.lineWidth=2;c.beginPath();c.moveTo(p.x+95,p.y);c.lineTo(p.x+95,p.y-height);c.stroke();
   c.fillStyle='#f8f1e7';c.font=`17px ${interfaceTokens.font}`;c.textAlign='center';c.fillText(`${who} / board contact`,p.x,p.y+35);c.restore();
  }
 }
 private sail():void{
  const c=this.c;
  c.save();
  // A translucent monofilm centre reveals the actual water beneath the rig.
  c.beginPath();c.moveTo(-61,-218);c.quadraticCurveTo(-107,-169,-126,-62);c.lineTo(-29,-15);c.closePath();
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
