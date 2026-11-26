import type {SceneDefinition,LocationDefinition} from '../../../core/types';
import {baseLocation,observe,portal} from '../../sceneHelpers';

// Layout and memory catalog only; story-script.yaml owns all scripted beats.
// The Castle is London's climbing centre, never Windsor Castle.
const study=(location:LocationDefinition):SceneDefinition=>({
 location,protagonist:'nur',companion:true,memories:[],observations:{}});

const way=baseLocation('wembley-olympic-way','england','Wembley','Olympic Way','Our London years','olympicWay');
way.walkArea=[{x:175,y:905},{x:190,y:817},{x:515,y:765},{x:707,y:682},{x:766,y:637},{x:903,y:637},{x:969,y:690},{x:1147,y:769},{x:1390,y:816},{x:1390,y:905}];
way.spawn={x:685,y:844};way.companionSpawn={x:865,y:840};
way.interactions=[observe('stadium','Our everyday walk',840,740,'olympic-way-home'),
 observe('tickets','Concerts on our doorstep',1030,811),
 portal('vonder','Home: Vonder',430,843,'vonder-apartment'),
 portal('castle','A climbing evening',1280,849,'castle-garden'),
 portal('earlier','Earlier: the Turin years',240,876,'turin-apartment')];
export const olympicWay=study(way);
olympicWay.memories=[{id:'olympic-way-home',title:'The way home',subtitle:'London / Olympic Way',caption:'Our neighbourhood, not just somewhere we visited.',asset:'olympicWay',placeholder:true}];
olympicWay.observations={stadium:true,tickets:true};

const home=baseLocation('vonder-apartment','england','Wembley','Our Vonder apartment','Our London years','vonderHome');
home.walkArea=[{x:240,y:905},{x:244,y:805},{x:274,y:749},{x:341,y:669},{x:550,y:640},{x:623,y:684},{x:654,y:784},{x:707,y:901}];
home.obstacles=[{x:688,y:490,w:620,h:260},{x:846,y:722,w:320,h:220}];
home.spawn={x:412,y:852};home.companionSpawn={x:552,y:788};
home.interactions=[observe('kitchen','A little everyday life',418,711),
 observe('games','The sofa, the TV, and us',604,822,'vonder-game-nights'),
 observe('neighbors','Ollie and Sophie, just nearby',346,829),
 portal('common','Down to the common room',560,881,'vonder-common'),
 portal('outside','Outside: Olympic Way',285,884,'wembley-olympic-way')];
export const vonderHome=study(home);
vonderHome.memories=[{id:'vonder-game-nights',title:'One more game?',subtitle:'London / Home at Vonder',caption:'Our blue sofa, the 55-inch television, and worlds we discovered together.',asset:'vonderHome',placeholder:true}];
vonderHome.observations={kitchen:true,games:true,neighbors:true};

const common=baseLocation('vonder-common','england','Wembley','Vonder common room','January 2025','vonderCommon');
common.walkArea=[{x:500,y:904},{x:500,y:815},{x:570,y:721},{x:618,y:702},{x:658,y:732},{x:895,y:738},{x:997,y:789},{x:1115,y:905}];
common.obstacles=[{x:18,y:615,w:442,h:295},{x:710,y:565,w:230,h:155},{x:1090,y:510,w:580,h:275}];
common.spawn={x:737,y:852};common.companionSpawn={x:946,y:850};
common.interactions=[observe('birthday','A birthday with our London people',835,789,'vonder-birthday'),
 observe('friends','A room full of familiar people',605,787),
 portal('home','Back upstairs',566,867,'vonder-apartment'),
 portal('outside','Out into Wembley',1030,881,'wembley-olympic-way')];
export const vonderCommon=study(common);
vonderCommon.memories=[{id:'vonder-birthday',title:'Our London people',subtitle:'Wembley / January 2025',caption:'A birthday, familiar faces, and the community we built. Party staging and exact room details remain provisional.',asset:'vonderCommon',placeholder:true}];
vonderCommon.observations={birthday:true,friends:true};

const garden=baseLocation('castle-garden','england','London','The Castle: garden','Climbing / 2026','castleGarden');
garden.walkArea=[{x:450,y:901},{x:479,y:814},{x:550,y:735},{x:763,y:705},{x:1006,y:689},{x:1104,y:662},{x:1240,y:662},{x:1303,y:705},{x:1382,y:773},{x:1340,y:905}];
garden.obstacles=[{x:55,y:660,w:385,h:233},{x:1430,y:667,w:242,h:274}];
garden.spawn={x:760,y:847};garden.companionSpawn={x:954,y:845};
garden.interactions=[observe('building','A familiar place to meet',929,761,'castle-arrivals'),
 portal('indoors','Inside: the top-rope hall',1170,704,'castle-top-rope'),
 portal('home','Back to Wembley',550,860,'wembley-olympic-way')];
export const castleGarden=study(garden);
castleGarden.memories=[{id:'castle-arrivals',title:'See you at the Castle',subtitle:'London / Climbing, 2026',caption:'A shared routine and a place full of new friendships. This is the Castle Climbing Centre, not Windsor Castle.',asset:'castleGarden',placeholder:true}];
castleGarden.observations={building:true};

const hall=baseLocation('castle-top-rope','england','London','The Castle: top rope','Climbing / 2026','castleHall');
hall.walkArea=[{x:370,y:905},{x:393,y:856},{x:526,y:813},{x:665,y:790},{x:1045,y:790},{x:1330,y:824},{x:1424,y:872},{x:1400,y:910}];
hall.obstacles=[{x:0,y:741,w:353,h:150},{x:1480,y:520,w:192,h:421},
 // A modest foot-space footprint keeps exploration clear of Namrata's stance.
 {x:1234,y:796,w:68,h:42}];
hall.spawn={x:792,y:874};hall.companionSpawn={x:1030,y:870};
// Click the staged climber; approach on the existing safe mat corridor. These
// contact points leave Namrata's belaying stance clear of the two protagonists.
hall.interactions=[{...observe('ropes','Our top-rope evenings',920,850,'castle-evenings'),marker:{x:916,y:338},hit:{x:835,y:285,w:165,h:250}},
 {...observe('group','The climbing group',1000,875),marker:{x:1162,y:425},hit:{x:1080,y:340,w:165,h:235}},
 {...observe('progress','A little further, together',1000,875),marker:{x:1162,y:425},hit:{x:1080,y:340,w:165,h:235}},
 portal('garden','Back to the garden',405,883,'castle-garden')];
export const castleHall=study(hall);
castleHall.memories=[{id:'castle-evenings',title:'Our climbing evenings',subtitle:'London / The Castle, 2026',caption:'Top rope, a shared passion, and Yingruo, Namrata and Flora. Group staging and the exploration quest are still to be written.',asset:'castleHall',placeholder:true}];
castleHall.observations={ropes:true,group:true,progress:true};
