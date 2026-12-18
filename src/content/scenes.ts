import type {SceneContent} from '../core/types';
import {assets as modenaAssets} from './worlds/italian-roots/modena';
import {attachMasterScript} from './masterScript';
import {japanAssets} from './worlds/japan/japan';
import {sceneDefinitions} from './worlds';
import {scaleProfiles} from './scaleProfiles';
import {validateCalibration} from '../systems/SceneScale';
import {appearanceAssets} from '../actors/CharacterAppearance';
import {supportingArtAssets} from '../actors/supportingArt';
import {mealAssets} from '../actors/MealAppearance';
import {approvedPhotos} from './storyPhotos';
import {runtimeImagePath} from './runtimeImageFormats';
export const sceneList:SceneContent[]=sceneDefinitions.map(attachMasterScript);
export const modenaContent=sceneList[0];
for(const scene of sceneList){
 const calibration=scaleProfiles[scene.location.id];
 if(!calibration)throw new Error(`Missing scale calibration: ${scene.location.id}`);
 validateCalibration(calibration);
 for(const plane of Object.values(calibration.planes??{}))validateCalibration(plane);
 scene.location.calibration=calibration;
}
export const scenes=Object.fromEntries(sceneList.map(scene=>[scene.location.id,scene]));
export const memories=sceneList.flatMap(s=>s.memories);
const logicalAssets:Record<string,string>={...approvedPhotos,...modenaAssets,...japanAssets,...appearanceAssets,...supportingArtAssets,...mealAssets,
 amsterdamCanal:'assets/final-places/amsterdam-canal.png',amsterdamHome:'assets/final-places/amsterdam-home.png',tenerifeBeach:'assets/final-places/tenerife-beach.png',nurSurf:'assets/final-places/nur-surf.png',enricoWind:'assets/final-places/enrico-windsurf.png',
 windsorTown:'assets/places/windsor-town.png',longWalk:'assets/places/long-walk.png',hanoiConconHouse:'assets/places/hanoi-concon-house.png',
 turinSquare:'assets/places/turin-square.png',turinHome:'assets/places/turin-home.png',olympicWay:'assets/places/olympic-way.png',vonderHome:'assets/places/vonder-apartment.png',vonderCommon:'assets/places/vonder-common.png',castleGarden:'assets/places/castle-garden.png',castleHall:'assets/places/castle-interior.png'};
export const assets:Record<string,string>=Object.fromEntries(Object.entries(logicalAssets).map(([id,path])=>[id,runtimeImagePath(path)]));
