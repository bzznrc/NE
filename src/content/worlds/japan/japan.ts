import type {SceneDefinition,LocationDefinition} from '../../../core/types';
import {baseLocation,observe,portal} from '../../sceneHelpers';

/** Layout and memory catalog only. Story beats come from story-script.yaml. */
const study=(location:LocationDefinition):SceneDefinition=>({
 location,protagonist:'nur',companion:true,memories:[],observations:{}});

const night=baseLocation('tokyo-night','japan','Tokyo','A night out together','Japan / returning adventures','tokyoNight');
night.walkArea=[{x:254,y:895},{x:360,y:790},{x:540,y:690},{x:670,y:602},{x:863,y:602},{x:995,y:686},{x:1185,y:801},{x:1307,y:895}];
night.spawn={x:704,y:838};night.companionSpawn={x:905,y:824};
night.lightPoints=[[278,388,80],[1228,374,110],[1040,530,90]];
night.interactions=[observe('lights','Just one more street',819,715,'tokyo-night-memory'),
 observe('vending','A small late-night stop',534,786),
 observe('food','Something delicious down here',1075,802),
 portal('osaka','Next: dinner in Osaka',1225,868,'osaka-sushi'),
 portal('london','Back to London previews',373,866,'wembley-olympic-way')];
export const tokyoNight=study(night);
tokyoNight.observations={lights:true,vending:true,food:true};
tokyoNight.memories=[{id:'tokyo-night-memory',title:'One more street',subtitle:'Tokyo / nights together',caption:'An illustrated placeholder for one of your real Tokyo evenings. The exact visit and dialogue are still open.',asset:'tokyoNight',placeholder:true}];

const sushi=baseLocation('osaka-sushi','japan','Osaka','Nigiri, beer & old friends','Reunions / 2024-2026','osakaSushi');
// The dinner is intentionally a seated vignette. No walking through furniture.
sushi.walkArea=[{x:450,y:830},{x:450,y:905},{x:1300,y:905},{x:1300,y:830}];
sushi.spawn={x:775,y:860};sushi.companionSpawn={x:950,y:860};
sushi.interactions=[
 {...observe('sushi','Nigiri & a toast',420,860),marker:{x:289,y:840},hit:{x:200,y:813,w:178,h:55}},
 {...observe('translate','Pass the translator',685,860),marker:{x:526,y:840},hit:{x:404,y:813,w:244,h:55}},
 {...observe('naru','A little attention for Naru',975,860),marker:{x:826,y:840},hit:{x:674,y:813,w:305,h:55}},
 {...portal('toya','Next: Lake Toya',1240,860,'toya-lake'),marker:{x:1143,y:840},hit:{x:1005,y:813,w:277,h:55}}
];
export const osakaSushi=study(sushi);
osakaSushi.activity='seated-meal';
osakaSushi.observations={sushi:true,translate:true,naru:true};
osakaSushi.memories=[{id:'osaka-table-memory',title:'Across the table',subtitle:'Osaka / a friendship that kept growing',caption:'The meal is a gentle composite of your reunions. Replace this illustration with your chosen Osaka photograph.',asset:'osakaSushi',placeholder:true}];

const lake=baseLocation('toya-lake','japan','Toya','Out on the lake','Hokkaido / August 2026','toyaLake');
// Craft centre/waterline, not human feet. Keep the entire canoe on clear water.
lake.walkArea=[{x:450,y:810},{x:428,y:717},{x:502,y:621},{x:664,y:568},{x:1100,y:568},{x:1325,y:631},{x:1350,y:760},{x:1190,y:818},{x:600,y:835}];
lake.spawn={x:657,y:775};lake.companionSpawn={x:792,y:775};
lake.interactions=[observe('view','Take in the view',945,666,'toya-water-memory'),
 {...observe('bees','Replay scene',1165,734),marker:{x:1165,y:665}},
 {...portal('farm','Back ashore: ice cream',493,758,'toya-farm'),marker:{x:258,y:665},hit:{x:156,y:632,w:227,h:58}},
 {...portal('dinner','Back to Osaka',581,804,'osaka-sushi'),marker:undefined,hit:{x:28,y:823,w:230,h:50}}
];
export const toyaLake=study(lake);
toyaLake.activity='canoe';
toyaLake.observations={view:true,bees:true,paddled:true};
toyaLake.memories=[{id:'toya-water-memory',title:'Perfectly calm. Almost.',subtitle:'Lake Toya / August 2026',caption:'Canoeing, that view, and the occasional bee-induced burst of speed. The gentle paddle activity is optional; this memory never depends on timing skill.',asset:'toyaLake',placeholder:true}];

const farm=baseLocation('toya-farm','japan','Toya','Ice cream & a summer festival','Hokkaido / August 2026','toyaFarm');
farm.walkArea=[{x:276,y:899},{x:349,y:822},{x:520,y:775},{x:717,y:723},{x:904,y:671},{x:1071,y:677},{x:1126,y:732},{x:1276,y:799},{x:1394,y:899}];
farm.spawn={x:727,y:842};farm.companionSpawn={x:926,y:833};
farm.interactions=[observe('icecream','Our ice-cream stop',608,774,'toya-icecream-memory'),
 observe('festival','An unexpected festival',1033,724),
 observe('flowers','Stay here a little longer',1126,833),
 portal('lake','Back to the lake',402,867,'toya-lake'),
 portal('tokyo','Japan scenes: Tokyo',1280,874,'tokyo-night')];
export const toyaFarm=study(farm);
toyaFarm.observations={icecream:true,festival:true,flowers:true};
toyaFarm.memories=[{id:'toya-icecream-memory',title:'Another scoop?',subtitle:'Toya / the ice-cream park',caption:'The shop, flower garden and festival grounds are based on your references, not a surveyed site plan.',asset:'toyaFarm',placeholder:true}];
export const japanScenes=[tokyoNight,osakaSushi,toyaLake,toyaFarm];
export const japanAssets={tokyoNight:'assets/japan/tokyo-night.png',osakaSushi:'assets/japan/osaka-sushi.png',toyaLake:'assets/japan/toya-lake.png',toyaFarm:'assets/japan/toya-farm.png',yugoPortrait:'assets/japan/yugo-portrait.png',natsumiPortrait:'assets/japan/natsumi-portrait.png',naruPortrait:'assets/japan/naru-portrait.png',sushiFront:'assets/japan/sushi-table-front.png',canoe:'assets/japan/canoe.png',paddle:'assets/japan/paddle.png'};
