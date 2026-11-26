import type {LocationDefinition,Memory} from '../../../core/types';
export const WIDTH=1672,HEIGHT=941;
export const assets:Record<string,string>={
 bollardFront:'assets/modena/bollard-front.png',backdrop:'assets/modena/pomposa-backdrop.png',flowers:'assets/modena/foreground-flowers.png',terrace:'assets/modena/terrace-foreground.png',
 table:'assets/modena/table.png',chair:'assets/modena/chair.png',chairRight:'assets/modena/chair-right.png',
 nur:'assets/characters/nur.png',enrico:'assets/characters/enrico.png',
 nurPortrait:'assets/ui/nur-portrait.png',enricoPortrait:'assets/ui/enrico-portrait.png',panel:'assets/ui/panel.png',memory:'assets/memories/modena-placeholder.png'
};
/** Coordinates are world-space feet; art and collisions are independent. */
export const modena:LocationDefinition={
 id:'modena-2019',worldId:'italian-roots',title:'Modena',subtitle:'Piazza della Pomposa',date:'August 2019',width:WIDTH,height:HEIGHT,background:'backdrop',
 // Background crowds are flat artwork. The walk corridor NEVER enters them.
 // The little centre pocket stops in front of the rear people, not behind them.
 walkArea:[{x:180,y:755},{x:287,y:714},{x:470,y:716},{x:646,y:711},
 {x:675,y:665},{x:743,y:665},{x:762,y:724},{x:827,y:766},
 {x:1139,y:776},{x:1374,y:760},{x:1378,y:874},{x:1267,y:903},
 {x:254,y:903},{x:180,y:830}],
 lightPoints:[[207,269,27],[362,341,30],[556,416,31],[807,399,28],[1600,363,35]],
 obstacles:[{x:386,y:653,w:63,h:52},{x:345,y:589,w:43,h:31},{x:520,y:603,w:99,h:56},{x:759,y:598,w:73,h:124},{x:886,y:691,w:190,h:64},{x:1130,y:685,w:505,h:49}],
 props:[
  {id:'bollard-front',asset:'bollardFront',x:386,y:562,w:66,h:139,depth:681},
  {id:'left-chair',asset:'chair',x:827,y:622,w:77,h:115,depth:701},
  {id:'right-chair',asset:'chairRight',x:1058,y:622,w:77,h:115,depth:701},
  {id:'table',asset:'table',x:875,y:592,w:220,h:143,depth:738},
  {id:'terrace',asset:'terrace',x:1115,y:550,w:523,h:185,depth:740},
  {id:'flowers',asset:'flowers',x:0,y:742,w:229,h:199,depth:950}
 ],
 interactions:[
  {id:'enrico',label:'Say ciao to Enrico',position:{x:930,y:789},radius:145,hit:{x:903,y:548,w:133,h:238},action:'greet'},
  {id:'table',label:'Sit outside together',position:{x:866,y:784},radius:93,hit:{x:832,y:615,w:299,h:123},action:'sit'},
  {id:'board',label:'Read the Goblet chalkboard',position:{x:194,y:753},radius:97,hit:{x:30,y:551,w:130,h:153},action:'board'},
  {id:'piazza',label:'Take in the evening',position:{x:707,y:701},radius:80,hit:{x:655,y:635,w:100,h:85},action:'piazza'},
  {id:'weekend',label:'Talk about the weekend',position:{x:1178,y:810},radius:100,hit:{x:1135,y:765,w:93,h:98},action:'weekend'},
  {id:'exit',label:'Walk home together',position:{x:1295,y:855},radius:82,hit:{x:1240,y:745,w:118,h:145},marker:{x:1305,y:770},action:'leave'}
 ],
 spawn:{x:340,y:850},companionSpawn:{x:966,y:786},
 seats:{nur:{x:874,y:729},enrico:{x:1067,y:729}},
 stand:{nur:{x:854,y:796},enrico:{x:1056,y:796}},exit:{x:1295,y:855}
};
export const memory:Memory={id:'modena-evenings',title:'One evening. A beginning.',subtitle:'Goblet · Modena · August 2019',caption:'After work. Two beers. No idea how far this story would go.',asset:'memory',placeholder:true};
export const observations={board:true,piazza:true,weekend:true} as const;
