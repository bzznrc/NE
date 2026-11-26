import type {SceneDefinition} from '../../../core/types';
import {baseLocation,observe,portal} from '../../sceneHelpers';
const town=baseLocation('windsor-town','england','Windsor','A place of my own','Autumn 2019','windsorTown');
town.walkArea=[{x:130,y:785},{x:470,y:748},{x:665,y:722},{x:755,y:683},{x:855,y:683},{x:991,y:738},{x:1285,y:790},{x:1390,y:846},{x:1360,y:900},{x:170,y:900}];
town.spawn={x:640,y:844};
town.interactions=[
 observe('my-door','My first home on my own',475,792,'windsor-independence'),
 observe('work','A small office. A good start.',843,723),
 observe('visits','A message from Nur',1000,837),
 portal('long-walk','Take the Long Walk',1270,838,'windsor-long-walk'),
 portal('turin','Meanwhile, in Turin',235,858,'turin-square')
];
export const windsor:SceneDefinition={location:town,protagonist:'enrico',companion:false,
 memories:[{id:'windsor-independence',title:'A place of my own',subtitle:'Windsor / Autumn 2019',caption:'Independence, a small office, and a new routine I loved.',asset:'windsorTown',placeholder:true}],
 observations:{'my-door':true,work:true,visits:true}
};
const walk=baseLocation('windsor-long-walk','england','Windsor','The Long Walk','2019-2020','longWalk');
walk.walkArea=[{x:450,y:901},{x:488,y:853},{x:410,y:812},{x:252,y:806},{x:241,y:780},{x:426,y:777},{x:595,y:782},{x:738,y:650},{x:791,y:578},{x:865,y:578},{x:920,y:660},{x:1085,y:791},{x:1260,y:901}];
walk.obstacles=[{x:190,y:650,w:190,h:122}];walk.spawn={x:864,y:842};
walk.interactions=[observe('book','Read a few pages',410,795,'long-walk-pages'),observe('running','The running route',826,637),portal('back','Back to town',1090,859,'windsor-town')];
export const longWalk:SceneDefinition={location:walk,protagonist:'enrico',companion:false,memories:[{id:'long-walk-pages',title:'A run. A book. A little time.',subtitle:'Windsor / The Long Walk',caption:'A favourite place to run, to read, and to feel at home.',asset:'longWalk',placeholder:true}],
 observations:{book:true,running:true}
};
