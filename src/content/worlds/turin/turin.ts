import type {SceneDefinition} from '../../../core/types';
import {baseLocation,observe,portal} from '../../sceneHelpers';
const square=baseLocation('turin-square','turin','Turin','The square below home','Early 2020','turinSquare');
square.walkArea=[{x:160,y:865},{x:580,y:829},{x:633,y:763},{x:759,y:718},{x:946,y:718},{x:1095,y:797},{x:1134,y:832},{x:1366,y:855},{x:1390,y:904},{x:170,y:904}];
square.obstacles=[{x:30,y:723,w:551,h:94},{x:1140,y:713,w:512,h:104}];square.spawn={x:825,y:848};
square.interactions=[observe('fountains','The square, on an ordinary day',667,790,'turin-new-beginning'),observe('graduates','After work with the graduates',930,754),portal('home','Upstairs: home with Giulia',1280,861,'turin-apartment')];
export const turinSquare:SceneDefinition={location:square,protagonist:'nur',companion:false,memories:[{id:'turin-new-beginning',title:'Another beginning, in Turin',subtitle:'Turin / Early 2020',caption:'Lavazza, new friendships, and a beautiful apartment with Giulia.',asset:'turinSquare',placeholder:true}],
 observations:{fountains:true,graduates:true}
};
const home=baseLocation('turin-apartment','turin','Turin','Home with Giulia','2020-2021','turinHome');
home.walkArea=[{x:165,y:902},{x:218,y:762},{x:365,y:659},{x:523,y:604},{x:574,y:581},{x:625,y:600},{x:748,y:598},{x:889,y:582},{x:935,y:614},{x:1035,y:655},{x:1070,y:744},{x:1335,y:807},{x:1395,y:902}];
home.obstacles=[{x:1085,y:390,w:587,h:344},{x:622,y:460,w:99,h:114},{x:977,y:395,w:114,h:185}];home.spawn={x:680,y:832};
home.interactions=[observe('balcony','Look over the square',831,616),observe('kitchen','A shared kitchen',355,711),observe('dinner','The long glass table',1150,800,'turin-dinners'),observe('together','Later: ordinary days together',905,803),portal('back','Back down to the square',270,855,'turin-square'),portal('london','Later: our London life (preview)',1300,871,'wembley-olympic-way')];
export const turinHome:SceneDefinition={location:home,protagonist:'nur',companion:false,memories:[{id:'turin-dinners',title:'There is room around the table',subtitle:'Turin / The apartment',caption:'Dinners with the graduate group; later, everyday life together. Dates and conversations remain to be written.',asset:'turinHome',placeholder:true}],
 observations:{balcony:true,kitchen:true,dinner:true,together:true}
};
