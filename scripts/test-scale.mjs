import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {bundle} from './build-portable.mjs';
const {sceneList,scenes}=vm.runInNewContext(bundle('src/content/scenes.ts'));
const {ARRIVAL_ADULT_HEIGHT,REFERENCE_BODY_HEIGHT,calibrationHeight,contactScale,validateCalibration}=vm.runInNewContext(bundle('src/systems/SceneScale.ts'));
const {actorScale}=vm.runInNewContext(bundle('src/actors/Actor.ts'));
const {PROTAGONIST_HEIGHT}=vm.runInNewContext(bundle('src/actors/castProportions.ts'));
const {mealSnapshot}=vm.runInNewContext(bundle('src/actors/MealAppearance.ts'));
const {Game}=vm.runInNewContext(bundle('src/core/Game.ts'));
const {Navigation}=vm.runInNewContext(bundle('src/systems/Navigation.ts'));
const results=[];
function test(name,run){try{run();results.push({name,pass:true});console.log('PASS '+name);}catch(error){results.push({name,pass:false,error:String(error)});console.error('FAIL '+name+' '+error);}}
for(const {location,companion} of sceneList){
  test(`${location.id}: both characters start at their Castle stature`,()=>{
    const game=new Game();
    if(game.location.id!==location.id){
      game.travel(location.id);
      for(let ms=0;ms<800;ms+=20)game.tick(20);
    }
    const meal=game.content.activity==='seated-meal' ? mealSnapshot(game.scriptPresentation) : undefined;
    for(const actor of game.actors){
      const expected=ARRIVAL_ADULT_HEIGHT*PROTAGONIST_HEIGHT[actor.id]/REFERENCE_BODY_HEIGHT;
      const scale=game.content.activity==='canoe' ? contactScale(actor.y,location.calibration,'boat') : actorScale(actor);
      const actual=meal ? meal.actors.find(person=>person.id===actor.id).uprightEquivalentHeight
        : scale*PROTAGONIST_HEIGHT[actor.id];
      assert.ok(Math.abs(actual-expected)<.01, `${actor.id} arrives at ${actual}px, expected ${expected}px`);
    }
  });
  test(`${location.id}: one valid, continuous, bounded human-height profile`,()=>{
    const calibration=location.calibration;
    validateCalibration(calibration);
    assert.ok(calibration.far.adultHeight>=40&&calibration.near.adultHeight<=480);
    let previous=0;
    for(let y=0;y<941;y++){
      const height=calibrationHeight(y,calibration);
      assert.ok(height>=previous&&Number.isFinite(height));previous=height;
    }
    assert.equal(calibrationHeight(-1000,calibration),calibration.far.adultHeight);
    assert.equal(calibrationHeight(2000,calibration),calibration.near.adultHeight);
    assert.equal(location.depth,undefined,'no second curve can drift from the calibration');
  });
  test(`${location.id}: two inspectable anchors and actual-art reference rationale`,()=>{
    assert.ok(location.calibration.reference.length>60);
    for(const anchor of [location.calibration.far,location.calibration.near]){
      assert.ok(Number.isFinite(anchor.x)&&anchor.label.length>5);
      assert.equal(calibrationHeight(anchor.feetY,location.calibration),anchor.adultHeight);
    }
    assert.equal(location.calibration.guides,undefined,'F4 reads the authored anchors directly');
  });
  test(`${location.id}: both arrivals and existing scene exits remain valid`,()=>{
    const nav=new Navigation(location.walkArea,location.obstacles,location.width,location.height);
    assert.ok(nav.walkable(location.spawn));
    if(companion)assert.ok(nav.walkable(location.companionSpawn));
    for(const interaction of location.interactions)if(interaction.target)assert.ok(scenes[interaction.target]);
  });
}
for(const [id,actorFeet,paintedFeet,paintedHeight] of [
  ['modena-2019',695,645,155],
  ['amsterdam-canal',800,700,213],
  ['tenerife-coast',755,680,110],
])test(`${id}: closer actor exceeds the measured painted adult`,()=>{
  assert.ok(actorFeet>paintedFeet);
  assert.ok(calibrationHeight(actorFeet,scenes[id].location.calibration)>paintedHeight);
});
test('Long Walk adult has natural stature beside the measured bench seat',()=>assert.ok(calibrationHeight(790,scenes['windsor-long-walk'].location.calibration)>=215));
test('Olympic Way feet stay on the promenade below the stadium entrance',()=>{
 const place=scenes['wembley-olympic-way'].location,nav=new Navigation(place.walkArea,place.obstacles,place.width,place.height);
 assert.equal(nav.walkable({x:840,y:660}),false);
 assert.ok(nav.walkable({x:840,y:740}));
 assert.ok(calibrationHeight(715,place.calibration)<65);
});
test('Hanoi seated actors share the same plane and their hips meet the top step',()=>{
 const {calibration,seats}=scenes['tokyo-night'].location;
 for(const seat of Object.values(seats)) assert.ok(Math.abs(seat.y-60*contactScale(seat.y,calibration,'chair')-726)<2);
});
test('Vonder adult is about twice the height of the painted counter at middle depth',()=>{
 const height=calibrationHeight(770,scenes['vonder-apartment'].location.calibration);
 assert.ok(height>=325&&height<=355);
});
test('F4 toggles inspection without changing story or saved progress',()=>{
  const game=new Game();game.travel('turin-square');for(let i=0;i<60;i++)game.tick(20);const before=JSON.stringify(game.progress);
  game.keyDown('f4');assert.equal(game.state.scaleGuide,true);
  game.keyDown('f4');assert.equal(game.state.scaleGuide,false);
  assert.equal(before,JSON.stringify(game.progress));
});
test('Castle remains London exploration with one labeled optional climbing moment',()=>{
  const scene=scenes['castle-top-rope'];assert.equal(scene.location.title,'London');
  assert.ok(scene.location.interactions.every(interaction=>['inspect','travel','activity'].includes(interaction.action)));
  const activities=scene.location.interactions.filter(interaction=>interaction.action==='activity');
  assert.equal(activities.length,1);assert.equal(activities[0].id,'climb');assert.equal(activities[0].label,'Climb');assert.equal(activities[0].markerKind,'activity');
});
fs.mkdirSync('tests/results',{recursive:true});
fs.writeFileSync('tests/results/scale-report.json',JSON.stringify({total:results.length,passed:results.filter(result=>result.pass).length,results},null,2));
if(results.some(result=>!result.pass))process.exitCode=1;
