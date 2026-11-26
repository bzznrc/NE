import type {Game} from '../core/Game';
import type {Actor,Point,Direction} from '../core/types';
import {createActor} from '../actors/Actor';
import type {Protagonist} from '../actors/CharacterAppearance';

/** Explicit inspection fixture, enabled only by ?review=scale.
 * The normal story keeps its authored protagonist. Browser calibration sheets
 * use this fixture to inspect both canonical bodies against the SAME artwork;
 * these captures are pose inspections, never evidence of reachable gameplay.
 */
const inspections=new WeakMap<Game,Actor[]>();
export const scaleReviewActors=(game:Game):Actor[]|undefined=>inspections.get(game);

export function installScaleReview(game:Game):()=>void {
 if(new URLSearchParams(window.location.search).get('review')!=='scale')return ()=>{};
 const label=document.createElement('div');
 label.textContent='DEVELOPER SCALE INSPECTION · posed actors · not story progression';
 label.style.cssText='position:fixed;z-index:20;left:12px;bottom:6px;padding:5px 10px;background:#302a2a;color:#f4e5cc;font:12px Segoe UI,Arial,sans-serif;border-radius:5px;pointer-events:none';
 document.body.append(label);
 window.__NE_SCALE_REVIEW__={
  pose(who,point,direction='right'){
   if(game.isTransitioning||game.state.mode!=='world')return false;
   if(!game.nav.walkable(point))return false;
   const player=createActor(who,point);
   player.calibration=game.location.calibration;player.direction=direction;
   // Rendering override only. Simulation, protagonist and persisted progress
   // remain untouched, including if the browser reloads during an inspection.
   inspections.set(game,[player]);
   label.textContent=`DEVELOPER SCALE INSPECTION · ${who} at ${Math.round(point.x)}, ${Math.round(point.y)} · posed actor, not story progression`;
   return true;
  },
 };
 return ()=>{delete window.__NE_SCALE_REVIEW__;inspections.delete(game);label.remove();};
}

declare global {
 interface Window {
  __NE_SCALE_REVIEW__?:{pose:(who:Protagonist,point:Point,direction?:Direction)=>boolean};
 }
}
