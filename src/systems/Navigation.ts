import type {Point,Rect} from '../core/types';
import {distance,inRect} from '../core/types';
export function inPolygon(p:Point,poly:Point[]):boolean{
 let inside=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const a=poly[i],b=poly[j];
  if(((a.y>p.y)!==(b.y>p.y))&&(p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x))inside=!inside;
 }
 return inside;
}
/** Feet-only collision; actor artwork never supplies the collision silhouette. */
export class Navigation {
 readonly cell=22; readonly nodes:Point[]=[]; readonly index=new Map<string,number>();
 constructor(readonly polygon:Point[],readonly obstacles:Rect[],readonly width:number,readonly height:number){
  for(let y=0;y<height;y+=this.cell)for(let x=0;x<width;x+=this.cell){
   const p={x,y};if(this.walkable(p)){this.index.set(`${x},${y}`,this.nodes.length);this.nodes.push(p);}
  }
 }
 walkable(p:Point,r=8):boolean{
  return [p,{x:p.x-r,y:p.y},{x:p.x+r,y:p.y},{x:p.x,y:p.y-r},{x:p.x,y:p.y+r}].every(q=>inPolygon(q,this.polygon))&&
   !this.obstacles.some(o=>inRect(p,{x:o.x-r,y:o.y-r,w:o.w+r*2,h:o.h+r*2}));
 }
 slide(p:Point,dx:number,dy:number):Point{
  const q={x:p.x+dx,y:p.y+dy};if(this.walkable(q))return q;
  const a={x:p.x+dx,y:p.y};if(this.walkable(a))p=a;
  const b={x:p.x,y:p.y+dy};return this.walkable(b)?b:p;
 }
 line(a:Point,b:Point):boolean{
  const n=Math.ceil(distance(a,b)/7);
  for(let i=0;i<=n;i++){const t=n?i/n:0;if(!this.walkable({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t}))return false;}return true;
 }
 nearest(p:Point):Point{
  // Targets may be full actors. A path must never carry identity or animation
  // state into the actor following it; only copy spatial coordinates.
  if(this.walkable(p))return {x:p.x,y:p.y};let best=this.nodes[0],d=Infinity;
  for(const q of this.nodes){const v=distance(q,p);if(v<d){d=v;best=q;}}return {x:best.x,y:best.y};
 }
 path(start:Point,target:Point):Point[]{
  const to=this.nearest(target);if(this.line(start,to))return [to];
  const nearestNode=(p:Point)=>{let n=-1,d=Infinity;for(let i=0;i<this.nodes.length;i++){const v=distance(p,this.nodes[i]);if(v<d&&this.line(p,this.nodes[i])){n=i;d=v;}}return n;};
  const first=nearestNode(start),last=nearestNode(to);if(first<0||last<0)return [];
  const open=new Set([first]),came=new Map<number,number>(),cost=new Map([[first,0]]),score=new Map([[first,distance(start,to)]]);
  let count=0;
  while(open.size&&count++<this.nodes.length*2){
   let cur=-1,best=Infinity;for(const i of open){const s=score.get(i)??Infinity;if(s<best){best=s;cur=i;}}
   if(cur===last){const out=[to];let c=cur;while(c!==first){out.push(this.nodes[c]);c=came.get(c)!;}out.push(this.nodes[first]);out.reverse();
    const simplified:Point[]=[];let anchor=start;for(let i=0;i<out.length;){let j=i;while(j+1<out.length&&this.line(anchor,out[j+1]))j++;simplified.push(out[j]);anchor=out[j];i=j+1;}return simplified;
   }
   open.delete(cur);const p=this.nodes[cur];
   for(const dx of [-1,0,1])for(const dy of [-1,0,1]){
    if(!dx&&!dy)continue;const q={x:p.x+dx*this.cell,y:p.y+dy*this.cell};const next=this.index.get(`${q.x},${q.y}`);if(next===undefined||!this.line(p,q))continue;
    const g=(cost.get(cur)??0)+distance(p,q);if(g<(cost.get(next)??Infinity)){came.set(next,cur);cost.set(next,g);score.set(next,g+distance(q,to));open.add(next);}
   }
  }
  return [];
 }
}
