import type { SceneDefinition } from '../core/types';
import { modena, memory, observations } from './worlds/italian-roots/modena';
import { windsor, longWalk } from './worlds/england/windsor';
import { turinSquare, turinHome } from './worlds/turin/turin';
import { olympicWay, vonderHome, vonderCommon, castleGarden, castleHall } from './worlds/england/london';
import { japanScenes } from './worlds/japan/japan';
import { hanoi } from './worlds/vietnam/hanoi';
import { amsterdamScenes } from './worlds/amsterdam/amsterdam';
import { tenerifeCoast } from './worlds/islands/tenerife';

const goblet: SceneDefinition = { location: modena, protagonist: 'nur', companion: true,
 memories: [memory], observations, nextScene: 'windsor-town' };
export const sceneDefinitions = [goblet, windsor, longWalk, turinSquare, turinHome, olympicWay,
 vonderHome, vonderCommon, castleGarden, castleHall, hanoi, ...japanScenes, ...amsterdamScenes, tenerifeCoast];

export const worlds = [
 {id:'italian-roots',name:'Italian Roots',places:['Modena','Vignola'],optional:false,status:'Modena slice implemented; Vignola family context retained, no extra scene committed'},
 {id:'england',name:'England',places:['Windsor','London','Wembley','The Castle'],optional:false,status:'Windsor, Long Walk, Wembley/Vonder and Castle setting drafts implemented'},
 {id:'turin',name:'Turin',places:['Apartment with Giulia','Piazza','Graduate friends'],optional:false,status:'Square and apartment previews implemented; full chapter and group staging pending'},
 {id:'vietnam',name:'Vietnam',places:['Hanoi / Concon House'],optional:false,status:'Seated evening scene outside Concon House; discussion pending'},
 {id:'japan',name:'Japan',places:['Osaka sushi restaurant','Toya lake','Toya ice-cream park'],optional:false,status:'Three playable settings; final scripts and multi-year revisit states pending'},
 {id:'amsterdam',name:'A new beginning',places:['Canal street','Shared apartment'],optional:false,status:'Canal exterior and furnished apartment location studies implemented; a quiet shared-home conversation'},
 {id:'islands',name:'The Islands',places:['Tenerife beach and sea'],optional:true,status:'Optional beach/surf/windsurf setting implemented; other islands may appear as memories'}
] as const;
