import type {ActionIcon,LocationDefinition,Interactable} from '../core/types';
export function baseLocation(id:string,worldId:string,title:string,subtitle:string,date:string,background:string):LocationDefinition {
 return {id,worldId,title,subtitle,date,background,width:1672,height:941,
 walkArea:[],obstacles:[],props:[],interactions:[],spawn:{x:700,y:835},
 companionSpawn:{x:1000,y:820},seats:{nur:{x:800,y:800},enrico:{x:1000,y:800}},
 stand:{nur:{x:800,y:800},enrico:{x:1000,y:800}},exit:{x:1300,y:840}};
}
/** The button stays over its subject even after a neighbouring choice disappears.
 * The separate floor destination is where the character walks on selection. */
export function sceneAction(id: string, label: string, icon: ActionIcon,
  [x, y]: [number, number], [mx, my]: [number, number]): Interactable {
  const size = 88;
  const activity = ['gamepad', 'climb', 'paddle', 'surf', 'windsurf'].includes(icon);
  return {
    id, label, icon, position: { x, y }, marker: { x: mx, y: my }, radius: 96, action: 'inspect',
    markerKind: activity ? 'activity' : icon === 'chat' ? 'chat' : 'choice',
    hit: { x: mx - size / 2, y: my - size / 2, w: size, h: size },
  };
}

