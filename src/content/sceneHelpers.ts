import type {LocationDefinition,Interactable} from '../core/types';
export function baseLocation(id:string,worldId:string,title:string,subtitle:string,date:string,background:string):LocationDefinition {
 return {id,worldId,title,subtitle,date,background,width:1672,height:941,
 walkArea:[],obstacles:[],props:[],interactions:[],spawn:{x:700,y:835},
 companionSpawn:{x:1000,y:820},seats:{nur:{x:800,y:800},enrico:{x:1000,y:800}},
 stand:{nur:{x:800,y:800},enrico:{x:1000,y:800}},exit:{x:1300,y:840}};
}
export function observe(id:string,label:string,x:number,y:number,memoryId?:string):Interactable {
 return {id,label,position:{x,y},radius:96,hit:{x:x-55,y:y-110,w:110,h:150},action:'inspect',memoryId,marker:{x,y:y-83}};
}
export function portal(id:string,label:string,x:number,y:number,target:string):Interactable {
 return {id,label,position:{x,y},radius:85,hit:{x:x-60,y:y-110,w:120,h:150},action:'travel',target,marker:{x,y:y-80}};
}

