import type {SceneDefinition} from '../../../core/types';
import {baseLocation,sceneAction} from '../../sceneHelpers';

const beach=baseLocation('tenerife-coast','islands','Tenerife','El Medano','Our island escapes','tenerifeBeach');
// The sand and the two illustrated water rides share one setting.
beach.walkArea=[{x:490,y:909},{x:470,y:821},{x:511,y:735},{x:614,y:729},{x:754,y:766},{x:911,y:795},{x:1236,y:838},{x:1320,y:897},{x:1250,y:921},{x:1170,y:905},{x:1145,y:864},{x:908,y:840},{x:855,y:914}];
// Both board approaches lead right. Leave Enrico one stride behind Nur on the open sand.
beach.obstacles=[];beach.spawn={x:665,y:819};beach.companionSpawn={x:513,y:819};
beach.interactions=[
 sceneAction('surf-marker','Nur · Surfing','surf',[758,797],[960,496]),
 sceneAction('windsurf-marker','Enrico · Windsurfing','windsurf',[1090,835],[1280,496])
];
export const tenerifeCoast:SceneDefinition={location:beach,protagonist:'nur',companion:true,activity:'coast',
 coast:{waterArea:[{x:820,y:494},{x:910,y:448},{x:1370,y:454},{x:1476,y:510},{x:1482,y:616},{x:1370,y:630},{x:1150,y:582},{x:918,y:548}],
   surfSpawn:{x:1100,y:543},windSpawn:{x:1370,y:501}},
 memories:[
 {id:'tenerife-beach-memory',title:'Our island days',subtitle:'Tenerife / Beach',caption:'Nur surfs; Enrico windsurfs. One beach-and-sea setting for the optional island chapter.',asset:'tenerifeBeach',placeholder:true},
 {id:'tenerife-sea-memory',title:'The waves and the wind',subtitle:'Tenerife / On the water',caption:'Nur rides a wave and Enrico catches the wind. Real holiday photographs will replace this illustration.',asset:'tenerifeBeach',placeholder:true}],
 observations:{boards:true,shore:true,water:true,sea:true}};
