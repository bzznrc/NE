import type {SceneDefinition} from '../../../core/types';
import {baseLocation,observe,portal} from '../../sceneHelpers';

const street=baseLocation('amsterdam-canal','amsterdam','Amsterdam','A street by the water','Our next beginning','amsterdamCanal');
// Silhouette-safe lane between the painted visitor on the left and the couple
// by the tree. Feet-only access to the old upper/right polygon let a live head
// cover the couple's lower bodies. The corrected adult size needs a slimmer
// single-file lane; its center retains navigation-grid nodes at x550.
street.walkArea=[{x:538,y:925},{x:538,y:802},{x:544,y:781},{x:554,y:781},{x:560,y:802},{x:560,y:925}];
street.obstacles=[];
street.spawn={x:546,y:892};street.companionSpawn={x:550,y:816};
street.interactions=[
 observe('canal','A city to get to know',552,805,'amsterdam-first-walk'),
 observe('bicycles','Different streets, the same us',565,864),
 portal('home','Home: our apartment',540,892,'amsterdam-apartment'),
 portal('coast','Travel preview: Tenerife',568,916,'tenerife-coast')];
// Keep the narrow pavement clear. The distant crowd, canal rail and bicycles
// are scenery; there is no false walk-behind behaviour through their pixels.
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
