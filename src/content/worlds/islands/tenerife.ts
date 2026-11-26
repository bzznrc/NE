import type {SceneDefinition} from '../../../core/types';
import {baseLocation,observe,portal} from '../../sceneHelpers';

const beach=baseLocation('tenerife-coast','islands','Tenerife','Beach & sea','Our island escapes','tenerifeBeach');
// The coast is ONE location. Normal walking stops at the sand; the water vignette
// has its own bounded navigation, never reuses the walking collider on the sea.
beach.walkArea=[{x:490,y:909},{x:470,y:821},{x:511,y:735},{x:614,y:729},{x:754,y:766},{x:911,y:795},{x:1236,y:838},{x:1320,y:897},{x:1250,y:921},{x:1170,y:905},{x:1145,y:864},{x:908,y:840},{x:855,y:914}];
beach.obstacles=[];beach.spawn={x:643,y:849};beach.companionSpawn={x:794,y:842};
const start={...observe('water','Into the water',886,808),markerKind:'activity' as const};
const returning={id:'ashore',label:'Back to the beach',position:{x:390,y:835},radius:9999,hit:{x:398,y:813,w:224,h:55},action:'ashore'};
const next={id:'next-turn',label:'Take turns on the water',position:{x:755,y:835},radius:9999,hit:{x:653,y:813,w:310,h:55},action:'turn'};
const pause={id:'sea-memory',label:'A memory of the water',position:{x:1075,y:835},radius:9999,hit:{x:993,y:813,w:252,h:55},action:'inspect',memoryId:'tenerife-sea-memory'};
beach.interactions=[
 start,observe('boards','One wave, two different boards',577,787,'tenerife-beach-memory'),
 observe('shore','A little time by the sea',1220,875),
 portal('amsterdam','Travel preview: Amsterdam',720,895,'amsterdam-canal'),
 returning,next,pause];
export const tenerifeCoast:SceneDefinition={location:beach,protagonist:'nur',companion:true,activity:'coast',
 coast:{waterArea:[{x:820,y:494},{x:910,y:448},{x:1370,y:454},{x:1476,y:510},{x:1482,y:616},{x:1370,y:630},{x:1150,y:582},{x:918,y:548}],
   surfSpawn:{x:1100,y:543},windSpawn:{x:1370,y:501},
   shoreReturn:{x:800,y:810},companionReturn:{x:670,y:827}},
 memories:[
 {id:'tenerife-beach-memory',title:'Our island days',subtitle:'Tenerife / Beach',caption:'Nur surfs; Enrico windsurfs. One beach-and-sea setting for the optional island chapter.',asset:'tenerifeBeach',placeholder:true},
 {id:'tenerife-sea-memory',title:'The waves and the wind',subtitle:'Tenerife / On the water',caption:'A quiet, playful water vignette with optional balance and trim cues. Gentle assist and skip keep it welcoming; real holiday photographs will replace this illustration.',asset:'tenerifeBeach',placeholder:true}],
 observations:{boards:true,shore:true,water:true,sea:true}};
