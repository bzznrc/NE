import type {SceneDefinition} from '../../../core/types';
import {baseLocation,observe,portal} from '../../sceneHelpers';

const street=baseLocation('amsterdam-canal','amsterdam','Amsterdam','A street by the water','Our next beginning','amsterdamCanal');
// The clear foreground paving is a promenade, not a single-file corridor.
// At its right/rear edge the actors remain in front of the painted visitors'
// lower legs, never their faces. Bollards, flowers and bicycles stay protected.
street.walkArea=[{x:474,y:936},{x:474,y:860},{x:498,y:817},{x:515,y:780},
 {x:550,y:780},{x:556,y:850},{x:598,y:875},{x:635,y:890},
 {x:738,y:890},{x:780,y:903},{x:780,y:936}];
street.obstacles=[];
street.spawn={x:535,y:900};street.companionSpawn={x:696,y:910};
street.interactions=[
 {...observe('canal','A city to get to know',546,817,'amsterdam-first-walk'),marker:{x:1110,y:620}},
 {...observe('bicycles','Different streets, the same us',702,909),marker:{x:1280,y:750}},
 portal('home','Home: our apartment',540,892,'amsterdam-apartment'),
 portal('coast','Travel preview: Tenerife',568,916,'tenerife-coast')];
// Canal rail and bicycles are scenery, outside the reachable paving.
export const amsterdamCanal:SceneDefinition={location:street,protagonist:'nur',companion:true,
 memories:[{id:'amsterdam-first-walk',title:'One more beginning',subtitle:'Amsterdam / A first walk',caption:'A setting for what comes next. Illustration placeholder; not a claim about an event that has already happened.',asset:'amsterdamCanal',placeholder:true}],
 observations:{canal:true,bicycles:true}};

const home=baseLocation('amsterdam-apartment','amsterdam','Amsterdam','Our apartment','Our next beginning','amsterdamHome');
// Reference kitchen on the right, sofa/footstool left, table in the near left.
// The clear central/right floor is the walking corridor, not the furniture.
home.walkArea=[{x:782,y:916},{x:791,y:804},{x:671,y:728},{x:674,y:667},{x:793,y:652},{x:1028,y:611},{x:1128,y:619},{x:1187,y:701},{x:1345,y:775},{x:1473,y:824},{x:1495,y:916}];
home.obstacles=[];home.spawn={x:975,y:839};home.companionSpawn={x:1220,y:832};
home.interactions=[
 observe('sofa','The green sofa and footstool',782,729),
 observe('kitchen','Make something together',1270,800),
 observe('home','A place for our memories',1070,742,'amsterdam-home-memory'),
 portal('outside','Outside: the canal',866,890,'amsterdam-canal')];
export const amsterdamHome:SceneDefinition={location:home,protagonist:'nur',companion:true,
 memories:[{id:'amsterdam-home-memory',title:'Room for what comes next',subtitle:'Amsterdam / Our apartment',caption:'Green leather seating, a matching footstool and familiar things in a new home. The interactive unpacking finale is still to be written.',asset:'amsterdamHome',placeholder:true}],
 observations:{sofa:true,kitchen:true,home:true}};

export const amsterdamScenes=[amsterdamCanal,amsterdamHome];
