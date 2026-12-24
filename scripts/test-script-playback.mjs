import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { bundle } from './build-portable.mjs';
import { readMasterScript } from './script-source.mjs';
import { approvedPhotos, photoGroups, PHOTO_DISSOLVE_MS } from '../src/content/storyPhotos.ts';

const { Game } = vm.runInNewContext(bundle('src/core/Game.ts'));
const { sceneList, assets } = vm.runInNewContext(bundle('src/content/scenes.ts'));
const { SupportingStage } = vm.runInNewContext(bundle('src/render/SupportingStage.ts'));
const { drawIcecreamCharacter, ICECREAM_ART } = vm.runInNewContext(bundle('src/actors/IcecreamAppearance.ts'));
const { effectOpacity, holdEffect, releaseEffect, updateEffects } = vm.runInNewContext(bundle('src/systems/SceneEffects.ts'));
const { Interlude } = vm.runInNewContext(bundle('src/content/Interlude.ts'));
const source = readMasterScript();
const results = [], plain = value => JSON.parse(JSON.stringify(value));
function test(name, run) {
  try { run(); results.push({ name, pass: true }); console.log('PASS', name); }
  catch (error) { results.push({ name, pass: false, error: String(error) }); console.error('FAIL', name, error); }
}
function tick(game, milliseconds) { for (let elapsed=0;elapsed<milliseconds;elapsed+=20) game.tick(Math.min(20,milliseconds-elapsed)); }
function visit(game,id,index=source.story_flow.findIndex(step=>step.runtime_id===id)) {
  if(game.location.id!==id||game.flowIndex!==index){game.travel(id,index);tick(game,800);}
  assert.equal(game.location.id,id);assert.equal(game.flowIndex,index);
}
function lineNext(game) { assert.ok(game.line);game.advance();game.advance(); }
function assertFades(game, effect) {
  const effects = game.scriptPresentation.effects;
  const remaining = effects[effect];
  assert.ok(typeof remaining === 'number' && remaining >= 1500 && remaining <= 3000, effect);
  tick(game, remaining - 1500);
  assert.equal(effectOpacity(effects, effect), .5, effect);
  tick(game, 1480);
  assert.ok(effectOpacity(effects, effect) > 0, effect);
  tick(game, 20);
  assert.equal(effectOpacity(effects, effect), 0, effect);
}
function play(game,id,{observe=()=>{}}={}) {
  const section=game.content.script.sections.find(section=>section.id===id);
  if(game.snapshot().script.currentSectionId!==id){
    if(section.trigger==='exit')game.activate('@next');else game.beginDialogue(id);
  }
  const lines=[];let lastBeat=-1,guard=0;
  while(game.snapshot().script.currentSectionId===id&&guard++<4000){
    const state=game.snapshot().script;observe(game);
    if(game.line){
      if(state.currentBeatIndex!==lastBeat){lines.push({speaker:game.line.speaker,text:game.line.text,...(game.line.delivery?{delivery:game.line.delivery}:{})});lastBeat=state.currentBeatIndex;}
      lineNext(game);
    }else{
      if(game.scriptPresentation.photo?.elapsedMs >= PHOTO_DISSOLVE_MS)game.advance();
      game.tick(20);
    }
  }
  assert.ok(guard<4000,`${game.location.id}/${id} settles`);
  assert.ok(game.progress.scenes[game.location.id].scriptSections.includes(section.id),`${id} completed`);
  return lines;
}
function expected(section){return plain(section.beats.filter(beat=>beat.type==='dialogue').map(({speaker,text,delivery})=>({speaker,text,...(delivery?{delivery}:{})})));}
function storage(data){const values=new Map(data?[['ne.v06',JSON.stringify(data)]]:[]);return{getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};}

test('Every playable V4 source section plays exactly in authored story-flow order across 17 settings',()=>{
  const game=new Game(undefined,true),visited=new Set();let dialogue=0,sections=0;
  for(const [index,step] of source.story_flow.entries()){
    if(step.type!=='scene')continue;
    visit(game,step.runtime_id,index);visited.add(step.runtime_id);
    for(const id of step.sections){
      const section=game.content.script.sections.find(section=>section.id===id);
      assert.deepEqual(plain(play(game,id)),expected(section));dialogue+=expected(section).length;sections++;
      if(game.platformer){game.activityAction('exit');tick(game,800);}
    }
  }
  assert.equal(visited.size,17);assert.equal(sections,37);assert.equal(dialogue,137);
  assert.deepEqual(plain(game.progress.memories),[]);assert.equal(game.progress.visited.length,17);
});
test('Memories have no interaction markers and Tenerife choices follow the opening',()=>{
  const game=new Game(undefined,true);
  assert.equal(game.story.enabled(game,'exit'),false);assert.equal(game.story.enabled(game,'weekend'),false);
  assert.ok(!game.location.interactions.some(item=>item.id==='weekend'));
  visit(game,'vonder-common');assert.ok(!game.location.interactions.some(item=>item.id==='photo'));
  visit(game,'tokyo-night');assert.equal(game.line,undefined);assert.equal(game.location.interactions.length,0);
  visit(game,'tenerife-coast');assert.equal(game.story.enabled(game,'water'),false);
  play(game,'water-intro');assert.equal(game.story.enabled(game,'surf-marker'),true);assert.equal(game.story.enabled(game,'windsurf-marker'),true);
  assert.equal(game.platformer,null);assert.equal(game.coast.phase,'beach');
});
test('A prop can be held, released, reclaimed and released again without extending a running fade',()=>{
  const effects={};holdEffect(effects,'sample');updateEffects(effects,10000);
  assert.equal(effectOpacity(effects,'sample'),1);
  releaseEffect(effects,'sample');updateEffects(effects,1500);releaseEffect(effects,'sample');
  assert.equal(effectOpacity(effects,'sample'),.5);
  holdEffect(effects,'sample');updateEffects(effects,10000);assert.equal(effectOpacity(effects,'sample'),1);
  releaseEffect(effects,'sample');updateEffects(effects,3000);
  assert.equal(effects.sample,undefined);
});
test('Continue keeps an unfinished Replay separate from lifetime opening history',()=>{
  for(const [scene,opening,next] of [['modena-2019','greet','weekend'],['turin-apartment','news','visit']]){
    const store=storage(),game=new Game(store);
    visit(game,scene);play(game,opening);play(game,next);
    game.replayScene();tick(game,1000);
    assert.equal(game.state.sequence,opening);
    const resumed=new Game(store,false,'title');
    resumed.continueGame();tick(resumed,1000);
    assert.equal(resumed.state.sequence,opening);
    assert.equal(resumed.scriptSectionCompleted(next),false);
    assert.ok(resumed.progress.scenes[scene].scriptSections.includes(next));
    if(scene==='modena-2019')assert.equal(resumed.state.stage,'arrive');
    play(resumed,opening);assert.equal(resumed.state.sequence,next);
  }
});
test('Continuing during Sirmione returns to the seated couple and preserves the departure',()=>{
  const store=storage(),game=new Game(store);
  play(game,'greet');
  const resumed=new Game(store,false,'title');
  resumed.continueGame();tick(resumed,1500);
  assert.equal(resumed.scriptPresentation.photo?.id,'lake-garda-2019');
  assert.deepEqual(play(resumed,'weekend'),[]);
  assert.equal(resumed.scriptPresentation.effects.beers,'in-use');
  for(const actor of resumed.actors){
    const seat=resumed.location.seats[actor.id];
    assert.deepEqual([actor.x,actor.y,actor.pose],[seat.x,seat.y,'sit']);
  }
  resumed.activate('@next');assert.equal(resumed.state.sequence,'depart');
});
test('Modena beers stay for the seated visit and fade for three seconds when they leave the table',()=>{
  const game=new Game();
  const effects=game.scriptPresentation.effects;
  assert.equal(effectOpacity(effects,'beers'),0);
  const frames=new Set();
  const lines=play(game,'greet',{observe:g=>{
    if(g.scriptPresentation.passage?.kind==='montage'){
      assert.equal(g.line,undefined);
      assert.equal(g.state.lineIndex,5);
      frames.add(g.scriptPresentation.tableau);
    }
    assert.equal(g.scriptPresentation.timelapse,undefined);
  }});
  assert.deepEqual([...frames],['date-0','date-1','date-2','date-3','date-4']);
  assert.equal(lines.length,10);
  assert.ok(lines.every(line=>!line.text.includes('Windsor')));
  assert.deepEqual(lines.slice(-2).map(l=>l.text),['Facciamo un giretto a Sirmione?','👀👀']);
  assert.equal(game.state.sequence,'weekend');
  assert.equal(game.scriptPresentation.photo.id,'lake-garda-2019');
  assert.deepEqual(play(game,'weekend'),[]);
  assert.ok(game.scriptSectionCompleted('weekend'));
  assert.equal(game.state.mode,'world');assert.equal(game.scriptPresentation.photo,undefined);
  tick(game,10000);
  assert.equal(effects.beers,'in-use');
  assert.ok(game.actors.every(actor=>actor.pose==='sit'));
  game.navigate({x:game.state.player.x,y:game.state.player.y});tick(game,120);
  assert.equal(effects.beers,'in-use');
  game.keyDown('d');game.keyUp('d');
  for(let guard=0;game.state.stage==='leaving'&&guard<300;guard++){
    assert.equal(effects.beers,'in-use');tick(game,20);
  }
  assert.ok(game.actors.every(actor=>actor.pose==='idle'));
  assert.equal(effects.beers,3000);
  assertFades(game,'beers');
  visit(game,'windsor-town');visit(game,'modena-2019');
  assert.equal(effectOpacity(game.scriptPresentation.effects,'beers'),0);
});
test('Vonder gaming and Barilla are separate visits, and direct late access never requires platformer completion',()=>{
  const game=new Game(undefined,true),late=source.story_flow.findIndex(step=>step.visit==='later-revisit');
  visit(game,'vonder-apartment');play(game,'home-routine');assert.equal(game.story.enabled(game,'games'),true);assert.equal(game.story.enabled(game,'kitchen'),false);
  play(game,'games');assert.ok(game.platformer);game.activityAction('exit');tick(game,800);
  visit(game,'vonder-apartment',late);assert.equal(game.story.enabled(game,'games'),false);assert.equal(game.state.sequence,'barilla');
  const lines=play(game,'barilla');assert.equal(lines.length,12);assert.ok(lines[5].text.includes('di no'));
  assert.equal(game.story.enabled(game,'kitchen'),false);
  game.replayScene();tick(game,800);
  assert.equal(game.flowIndex,late);assert.equal(game.state.sequence,'barilla');assert.equal(game.story.enabled(game,'games'),false);
  const direct=new Game(undefined,true);visit(direct,'vonder-apartment',late);assert.equal(direct.state.sequence,'barilla');
});
test('Vonder gaming renders two complete illustrated grips with no controller overlays or moved floor contacts',()=>{
  const game=new Game(undefined,true);visit(game,'vonder-apartment');play(game,'home-routine');const floor=plain(game.actors.map(({id,x,y})=>({id,x,y})));
  game.beginDialogue('games');const draws=[],seats=[],scales=[];let overlays=0,point,projection;
  const couchGaming={width:1190,height:887};
  const context=new Proxy({drawImage:(...args)=>{
      draws.push(args);
      if(args[0]===couchGaming){seats.push(point);scales.push(projection);}
    },fill:()=>overlays++,createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),
    translate:(x,y)=>{point={x,y};},scale:(x,y)=>{projection={x,y};}},{get:(target,key)=>target[key]??(()=>{})});
  const stage=new SupportingStage(context,{couchGaming,[game.location.background]:{width:1672,height:941}},game);
  assert.ok(game.actors.every(actor=>stage.hideActor(actor)));for(const layer of stage.layers())layer.draw();
  const bodies=draws.filter(args=>args[0]===couchGaming);
  assert.equal(bodies.length,2);assert.deepEqual(bodies.map(args=>args.slice(1,5)),[[0,0,600,887],[600,0,590,887]]);
  assert.equal(overlays,0,'Each complete drawing includes its held controller and wrapped fingers');
  assert.deepEqual(seats,[{x:850,y:650},{x:1070,y:635}]);
  for (const pose of scales) assert.equal(pose.x,pose.y,'The complete grip scales uniformly');
  assert.equal(scales[0].x,scales[1].x,'Nur keeps her adjusted height on the shared sofa sheet');
  assert.deepEqual(plain(game.actors.map(({id,x,y})=>({id,x,y}))),floor);
  assert.ok(game.snapshot().script.directionLedger.find(d=>d.sectionId==='games').detail.includes('hands and naturally held controllers'));
  play(game,'games');tick(game,4000);
  assert.equal(game.scriptPresentation.effects.television,'in-use');
  game.activityAction('exit');tick(game,800);
  assert.ok(game.actors.every(actor=>!stage.hideActor(actor)));assert.equal(stage.layers().length,1);
  assertFades(game,'television');assert.equal(stage.layers().length,0);
});
test('Vonder victory pauses on the sofa, resumes the authored walk and keeps a safe floor checkpoint',()=>{
  const store=storage(), game=new Game(store,true);
  visit(game,'vonder-apartment');play(game,'home-routine');play(game,'games');
  game.platformer.phase='complete';tick(game,1650);
  assert.notEqual(game.couchReturnMs,null);
  const elapsed=game.couchReturnMs;
  game.openJourney();tick(game,1500);game.closeJourney();
  assert.equal(game.couchReturnMs,elapsed);
  tick(game,2080-game.couchReturnMs);
  assert.ok(!game.nav.walkable(game.state.player),'They pass behind the armchair on the way out');
  game.persist();
  const saved=JSON.parse(store.getItem('ne.v06'));
  assert.ok(saved.currentVisit.actions.includes('activity:platformer'));
  assert.ok(game.nav.walkable(saved.scenes['vonder-apartment'].player));
  game.focusLost();tick(game,900);game.focusGained();tick(game,6000);
  assert.equal(game.couchReturnMs,null);
  assert.ok(game.actors.every(actor=>game.nav.walkable(actor)&&actor.pose==='idle'&&!actor.path.length));
  assert.ok(game.actors.every(actor=>actor.walkDistance>150));
  assert.ok(!game.activeInteractions.some(interaction=>interaction.id==='games'));
});
test('Turin uses all five timelapse frames with no extra dialogue and freezes the sequence under Journey/blur',()=>{
  const game=new Game(undefined,true);visit(game,'turin-apartment');
  assert.equal(game.snapshot().script.entering,true);assert.match(play(game,'news')[0].text,/240 metri quadri/);
  const frames=new Set();let froze=false,sawSwitch=false;
  const lines=play(game,'visit',{observe:g=>{
    if(g.scriptPresentation.photo){
      assert.equal(g.scriptPresentation.photo.id,'turin-switch');
      assert.equal(g.scriptPresentation.timelapse.active,false);assert.equal(frames.size,5);
      sawSwitch=true;
    }
    const lapse=g.scriptPresentation.timelapse;if(!lapse?.active)return;frames.add(lapse.frame);
    if(!froze&&lapse.frame===2){
      froze=true;const before=plain(lapse);g.openJourney();tick(g,10000);assert.deepEqual(plain(g.scriptPresentation.timelapse),before);g.closeJourney();
      g.focusLost();tick(g,10000);assert.deepEqual(plain(g.scriptPresentation.timelapse),before);g.focusGained();
    }
  }});
  assert.deepEqual([...frames],[0,1,2,3,4]);assert.ok(froze&&sawSwitch);assert.equal(lines.length,3);assert.equal(game.scriptPresentation.timelapse.active,false);
  assertFades(game,'seasons');
});
test("Giulia's shout gets one 1.75 second reaction, with or without a tap during it",()=>{
  for (const early of [false,true]) {
    const game=new Game();visit(game,'turin-apartment');play(game,'news');play(game,'visit');
    game.beginDialogue('dinner');
    for(let n=0;n<150&&game.line?.speaker!=='Giulia';n++){
      if(game.line)game.advance();else game.tick(20);
    }
    assert.equal(game.line.speaker,'Giulia');
    if(early)game.advance();
    else for(let n=0;n<40&&game.supporting.lastCue!=='cover-ears';n++)game.tick(20);
    assert.equal(game.supporting.lastCue,'cover-ears');
    assert.equal(game.line.speaker,'Giulia');
    tick(game,550);
    if(early)game.advance();
    game.openJourney();tick(game,3000);game.closeJourney();
    game.focusLost();tick(game,3000);game.focusGained();
    tick(game,1199);assert.equal(game.supporting.lastCue,'cover-ears');
    tick(game,1);assert.notEqual(game.supporting.lastCue,'cover-ears');
    if(!early){
      tick(game,3500);
      assert.equal(game.line.speaker,'Giulia','a slow reader keeps the caption');
      game.advance();
    }
    assert.equal(game.line.speaker,'Friso','the gesture never repeats after a tap');
    assert.equal(game.supporting.lastCue,'carbonara');
  }
});
test('The stove is a separate carbonara visual gag with Friso exact reaction and Enrico retreat',()=>{
  const game=new Game(undefined,true);visit(game,'turin-apartment');play(game,'news');play(game,'visit');
  assert.ok(game.supporting.actors.every(actor=>!actor.visible));
  assert.equal(game.story.enabled(game,'stove'),false);
  let reactionMs=0;
  play(game,'dinner',{observe:g=>{
    assert.ok(g.actors.every(actor=>actor.pose!=='sit'));
    assert.ok(g.supporting.actors.every(actor=>actor.visible));
    if(g.supporting.lastCue==='cover-ears')reactionMs=Math.max(reactionMs,g.supporting.cueElapsedMs);
  }});
  assert.ok(reactionMs>=1730 && reactionMs<=1750,'even immediate double taps keep the full reaction');
  assert.equal(game.story.enabled(game,'stove'),true);
  assert.equal(game.snapshot().supporting.stoveOpacity,1);
  tick(game,1500);
  const fading=game.snapshot().supporting.stoveOpacity;
  assert.equal(fading,.5,'the completed dinner fades out the pan');
  game.openJourney();tick(game,1000);game.closeJourney();
  assert.equal(game.snapshot().supporting.stoveOpacity,fading,'the fade pauses under Journey');
  tick(game,1480);
  assert.ok(game.snapshot().supporting.stoveOpacity>0);
  tick(game,20);
  assert.equal(game.supporting.stove,'idle');
  assert.equal(game.snapshot().supporting.stoveOpacity,0);
  let reaction=false,cooking=false;
  const lines=play(game,'carbonara-heat',{observe:g=>{
    const cook=g.supporting.actors.find(actor=>actor.id==='friso');
    if(cook.pose==='cooking')cooking=true;
    if(g.line?.speaker==='Friso')reaction=cook.pose==='gesturing';
  }});
  assert.ok(cooking,'Friso is cooking again before Enrico arrives');
  assert.ok(reaction,'Friso reacts after Enrico arrives, so the gesture has not expired during his approach');
  assert.deepEqual(lines,[{speaker:'Friso',text:'AARRGGHH non cuocere le uova!'}]);
  assert.equal(game.supporting.stove,'off-heat');assert.equal(game.platformer,null);
  assert.ok(game.snapshot().script.directionLedger.some(item=>item.sectionId==='carbonara-heat'&&item.action==='gesture'&&item.status==='enacted'));
  tick(game,3000);
  assert.equal(game.supporting.stove,'idle');
  assert.equal(game.snapshot().supporting.stoveOpacity,0);
  assert.equal(game.supporting.actors.find(actor=>actor.id==='friso').pose,'idle');
});
test('Reading ends on the bench after five active seconds even without a walk request',()=>{
  const game=new Game();visit(game,'windsor-long-walk');play(game,'running');play(game,'book');
  const {player}=game.state, start=player.x;
  tick(game,2800);game.openJourney();tick(game,9000);game.closeJourney();
  game.focusLost();tick(game,9000);game.focusGained();tick(game,2100);
  assert.equal(game.scriptPresentation.readingPhase,'reading');assert.equal(game.forwardReady,false);
  tick(game,150);assert.equal(game.scriptPresentation.readingPhase,'closing');
  tick(game,600);assert.equal(game.scriptPresentation.readingPhase,undefined);
  assert.equal(player.pose,'idle');assert.equal(player.x,start);assert.equal(game.forwardReady,true);
  assert.equal(game.scriptPresentation.effects.book,undefined);
});
test('The Long Walk opens quietly and waits for Read, including after Continue',()=>{
  const saved=storage(),arrival=new Game(saved,true);visit(arrival,'windsor-long-walk');const phases=new Set();
  assert.equal(arrival.snapshot().script.currentSectionId,'running');
  play(arrival,'running',{observe:g=>{
    assert.equal(g.snapshot().scriptPresentation.reading,false);
    assert.equal(g.scriptPresentation.readingPhase,undefined);
    assert.equal(g.scriptPresentation.effects.book,undefined);
    assert.equal(g.state.player.pose,'idle');
    assert.equal(g.scriptPresentation.effects.motes,undefined);
  }});
  assert.equal(arrival.scriptPresentation.effects.book,undefined);
  assert.equal(arrival.state.player.pose,'idle');
  const game=new Game(saved,false,'title');game.continueGame();tick(game,1200);
  assert.equal(game.location.id,'windsor-long-walk');assert.equal(game.state.mode,'world');
  for (const key of ['e',' ','enter']) { game.keyDown(key);game.keyUp(key);tick(game,200); }
  assert.equal(game.snapshot().script.currentSectionId,null);
  const book=game.activeInteractions.find(action=>action.id==='book');
  assert.equal(book.label,'Read'); assert.equal(game.state.nearest,null);
  game.navigate(book.position,book.id);
  const lines=play(game,'book',{observe:g=>{if(g.scriptPresentation.readingPhase)phases.add(g.scriptPresentation.readingPhase);assert.equal(g.line,undefined);}});
  assert.deepEqual(lines,[]);assert.ok(phases.has('opening'));tick(game,1700);assert.equal(game.scriptPresentation.readingPhase,'reading');
  assert.equal(game.scriptPresentation.effects.book,'in-use');
  assert.equal(game.scriptPresentation.effects.motes,'in-use');
  const reader=game.state.player;
  assert.equal(reader.pose,'sit','the reader keeps the bench contact and the open book');
  game.navigate({x:reader.x,y:reader.y});tick(game,200);
  assert.equal(game.scriptPresentation.effects.book,'in-use');
  const original=game.nav.slide;game.nav.slide=({x,y})=>({x,y});
  game.keyDown('d');tick(game,100);game.keyUp('d');game.nav.slide=original;
  assert.equal(reader.pose,'sit');assert.equal(game.scriptPresentation.effects.book,'in-use');
  const x=reader.x;
  game.keyDown('d');tick(game,120);game.keyUp('d');
  assert.equal(game.scriptPresentation.readingPhase,'closing');assert.equal(reader.pose,'sit');assert.equal(reader.x,x);
  game.focusLost();tick(game,2000);game.focusGained();
  assert.equal(game.scriptPresentation.readingPhase,'closing');
  tick(game,520);assert.equal(game.scriptPresentation.effects.book,undefined);
  tick(game,500);assert.ok(reader.x>x);assert.notEqual(reader.pose,'sit');
  assert.equal(game.story.enabled(game,'running'),false);
});
test('Osaka animates one complete mother-child sushi-steal sequence before the exact new dialogue',()=>{
  const game=new Game(undefined,true);visit(game,'osaka-sushi');const frames=new Set(),years=new Map();
  const lines=play(game,'sushi',{observe:g=>{
    const steal=g.scriptPresentation.sushiSteal;if(steal&&steal.elapsedMs<steal.durationMs){
      const meal=g.snapshot().mealPresentation;frames.add(meal.actors.find(actor=>actor.id==='naru').frame);
      assert.equal(meal.actors.find(actor=>actor.id==='natsumi').asset,'mealFamilySteal');assert.equal(meal.phone.heldBy,'natsumi');
    }
  }});
  assert.deepEqual([...frames],[0,1,2]);assert.equal(lines[6].text,'Naru!');assert.equal(lines[7].text,'He also wants sushi.');
  assert.equal(lines[8].delivery,'via translator');
  assert.equal(game.scriptPresentation.photo,undefined);
  assert.equal(game.snapshot().mealPresentation.phone.heldBy,null);
  assert.equal(game.snapshot().mealPresentation.phone.visible,true,'the released handset is on the table');
  assertFades(game,'phone');
  play(game,'reunions',{observe:g=>{
    const photo=g.scriptPresentation.photo;
    assert.equal(g.line,undefined);
    years.set(photo.id,photo.year);
  }});
  assert.deepEqual([...years],[['osaka-2024','2024'],['osaka-2025','2025'],['osaka-2026','2026']]);
  assert.equal(game.snapshot().mealPresentation.phone.visible,false);
});
test('Continue keeps the Osaka year and Replay starts at dinner',()=>{
  const store=storage(),original=new Game(store);
  visit(original,'osaka-sushi');
  let checkpoint;
  play(original,'sushi');
  play(original,'reunions',{observe:g=>{
    if(!checkpoint&&g.scriptPresentation.photo?.year==='2025')checkpoint=JSON.parse(store.getItem('ne.v06'));
  }});
  assert.equal(checkpoint.currentVisit.photo,'osaka-2025');
  const game=new Game(storage(checkpoint),false,'title');
  game.continueGame();tick(game,1500);
  assert.equal(game.scriptPresentation.photo.year,'2025');
  assert.equal(game.line,undefined);assert.equal(game.scriptSectionCompleted('sushi'),true);
  game.advance();tick(game,800);assert.equal(game.scriptPresentation.photo.year,'2026');
  assert.deepEqual(play(game,'reunions'),[]);
  tick(game,850);assert.equal(game.location.id,'toya-lake');
  assert.equal(game.scriptPresentation.photo,undefined);assert.equal(game.progress.currentVisit.photo,undefined);
  assert.deepEqual([...game.progress.memories],[]);
  game.activate('@previous');tick(game,800);
  game.replayScene();tick(game,800);
  assert.equal(game.line.text,game.content.dialogues.sushi.lines[0].text);
});
test('Vonder keeps the party cast and three independent chats, then Candice invites everyone on forward travel',()=>{
  const game=new Game(storage(),true);visit(game,'vonder-common');
  const ids=['aeneias','candice','lily','lisa','jonathan','paul','alina','mathilde',
    'vasilis','shradha','james','sophie','ollie','alessia','fede','pat'];
  const birthday=game.content.script.sections.find(s=>s.id==='birthday');
  assert.deepEqual(plain(birthday.beats[0].action_options.guests),ids);
  const guests=()=>plain(game.snapshot().supporting.actors);
  const verifyCast=()=>{
    const people=guests();
    assert.deepEqual(people.map(a=>a.id).sort(),[...ids].sort());
    assert.deepEqual(plain(game.actors.map(a=>a.id).sort()),['enrico','nur']);
    assert.ok(people.every(a=>a.visible && a.referenceStatus==='provided' && a.artStatus==='reference-draft'));
    assert.equal(new Set(people.map(a=>JSON.stringify(a.sourceFrame.source))).size,ids.length);
    const height=id=>people.find(a=>a.id===id).canonicalHeight;
    assert.ok(height('jonathan')>height('aeneias') && height('mathilde')>height('candice'));
    assert.ok(height('ollie')>height('james') && height('sophie')>height('lisa'));
    assert.ok(Math.abs(height('lisa')-height('alina'))<=4);
  };
  assert.deepEqual(guests().filter(a=>!a.visible).map(a=>a.id),['paul']);
  const lines=play(game,'birthday');
  assert.equal(lines.length,6);assert.equal(lines.at(-1).speaker,'Paul');
  verifyCast();
  const available=()=>plain(game.activeInteractions.map(h=>h.id));
  const all=['siblings','paul','friends'];
  assert.deepEqual(available(),all);
  game.activate('photo');game.beginDialogue('party-photo');assert.equal(game.state.mode,'world');
  for(const id of ['party-siblings','party-friends','party-paul']){
    const before=available(),section=game.content.script.sections.find(s=>s.id===id);
    assert.ok(section.optional&&before.includes(section.interactions[0]));
    const lines=play(game,id,{observe:()=>{
      const name=game.line?.speaker.toLowerCase();
      if(name==='nur' && id==='party-friends'){
        assert.equal(guests().some(a=>a.expression==='speaking'),false);
        assert.equal(game.state.player.direction,'right');
      }else if(name&&name!=='enrico'){
        assert.ok(ids.includes(name),name);
        assert.deepEqual(guests().filter(a=>a.expression==='speaking').map(a=>a.id),[name]);
      }
    }});
    if(id==='party-friends')assert.deepEqual(lines.map(l=>l.speaker),['Jonathan','Nur','Jonathan']);
    if(id==='party-siblings')assert.deepEqual(lines.map(l=>l.speaker),['Sophie','Ollie','Sophie']);
    assert.deepEqual(available(),before.filter(item=>item!==section.interactions[0]));
    verifyCast();
  }
  assert.equal(game.content.script.sections[0].gameplay,undefined);assert.equal(game.platformer,null);
  let photo=false;
  const invitation=play(game,'party-photo',{observe:g=>{
    if(g.line)assert.deepEqual(guests().filter(a=>a.expression==='speaking').map(a=>a.id),['candice']);
    if(g.scriptPresentation.photo)photo=g.scriptPresentation.photo.id;
  }});
  assert.deepEqual(invitation.map(l=>l.speaker),['Candice']);
  assert.equal(photo,'vonder-group');
  assert.ok(game.isTransitioning);
  tick(game,800);assert.equal(game.location.id,'tokyo-night');visit(game,'vonder-common');
  assert.equal(game.line,undefined);verifyCast();assert.deepEqual(available(),all);
  game.beginDialogue('party-siblings');assert.equal(game.state.sequence,'party-siblings');
  game.activate('@next');assert.equal(game.state.sequence,'party-siblings');
  assert.equal(game.scriptSectionCompleted('party-siblings'),false);
  play(game,'party-siblings');
  assert.deepEqual(play(game,'party-photo'),invitation);
});
test('Castle plays Yingruo on entry once, then repeats the rope cue without Trovata',()=>{
  const store=storage(),game=new Game(store,true);visit(game,'castle-top-rope');
  assert.equal(game.snapshot().script.entering,true);assert.equal(game.story.enabled(game,'ropes'),false);assert.equal(game.climbElapsedMs,null);
  assert.equal(game.line.text,'TAKE! TAKE! TAKE!');lineNext(game);tick(game,200);const tension=game.supporting.ropes[0].tension;
  game.openJourney();tick(game,10000);assert.equal(game.supporting.ropes[0].tension,tension);game.closeJourney();tick(game,720);
  assert.equal(game.line.text,'Trovata.');lineNext(game);assert.equal(game.story.enabled(game,'ropes'),true);
  const reloaded=new Game(store,true);visit(reloaded,'castle-top-rope');assert.equal(reloaded.line,undefined);
  assert.deepEqual(play(reloaded,'yingruo').map(line=>line.text),['TAKE! TAKE! TAKE!']);
  assert.equal(reloaded.story.enabled(reloaded,'ropes'),false);
  const replay=new Game(store,true);visit(replay,'castle-top-rope');
  assert.equal(replay.story.enabled(replay,'ropes'),true);
  assert.equal(replay.line,undefined);
  replay.replayScene();tick(replay,800);
  assert.equal(replay.snapshot().script.entering,true);
  assert.deepEqual(play(replay,'yingruo').map(line=>line.text),['TAKE! TAKE! TAKE!','Trovata.']);
  assert.equal(replay.story.enabled(replay,'ropes'),true);
  assert.ok(reloaded.snapshot().script.directionLedger.some(beat=>beat.action==='supporting'&&beat.text.includes('rope tight')));
  const lines=play(game,'flora');assert.equal(lines.at(-1).text,'Thank you. Very helpful.');
  const snapshot=game.snapshot().supporting;assert.equal(snapshot.holds.length,4);assert.equal(snapshot.ropes.length,2);
  assert.equal(snapshot.actors.find(actor=>actor.id==='yingruo-belayer').visible,true);
});
test('Continue keeps the Castle return line through the fade until it is read',()=>{
  const store=storage(),game=new Game(store);visit(game,'castle-top-rope');
  play(game,'yingruo');game.activate('climb');
  while(!game.isTransitioning)game.tick(20);
  assert.equal(game.progress.currentVisit.pendingReturnLine,true);
  function resume(){
    const next=new Game(store,false,'title');next.continueGame();tick(next,800);return next;
  }
  const inRoom=resume();assert.equal(inRoom.line.text,'Taaac brava!');inRoom.persist(true);
  const reopened=resume();assert.equal(reopened.line.speaker,'Enrico');
  lineNext(reopened);assert.equal(reopened.state.mode,'world');
  assert.equal(resume().line,undefined);
});
test('Continue resolves the moved Hanoi and Castle visits by scene ID',()=>{
  for(const [sceneId,storyFlowIndex] of [['tokyo-night',12],['castle-garden',10],['castle-top-rope',11]]){
    const game=new Game(storage({version:6,sceneId,storyFlowIndex,scenes:{},visited:[sceneId],memories:[]}),false,'title');
    game.continueGame();tick(game,1000);
    assert.equal(game.location.id,sceneId);
    assert.equal(game.flowIndex,source.story_flow.findIndex(step=>step.runtime_id===sceneId));
  }
});
test('Continue distinguishes the second Vonder visit and the incoming call',()=>{
  for(const [sceneId,storyFlowIndex] of [['vonder-apartment',13],['tenerife-coast',18]]){
    const game=new Game(storage({version:6,sceneId,storyFlowIndex,scenes:{},visited:[sceneId],memories:[]}),false,'title');
    game.continueGame();tick(game,1000);
    assert.equal(game.flowIndex,storyFlowIndex);
    if(sceneId==='vonder-apartment')assert.equal(game.state.sequence,'barilla');
    else assert.equal(game.interlude.source.id,'uniqlo-call');
  }
});
test('The public directory contains only registered game art and its atlas metadata',()=>{
  const files = fs.readdirSync('public', { recursive: true })
    .filter(file => fs.statSync('public/' + file).isFile() && !/(^|[\\/])(Thumbs\.db|\.DS_Store|desktop\.ini)$/i.test(file))
    .map(file => file.replaceAll('\\','/')).sort();
  const expected = new Set([...Object.values(assets), 'assets/characters/atlas.json', 'assets/characters/outfits.json']);
  assert.deepEqual(files, [...expected].sort());
});
test('All ten illustrations have unique registered exports ordered by story cue',()=>{
  const slots=['lake-garda-2019','windsor-drinks','turin-switch','wembley-stadium','vonder-kitchen',
    'vonder-group','castle-friends','osaka-2024','osaka-2025','osaka-2026'];
  assert.deepEqual(Object.values(photoGroups).flat(),slots);
  assert.deepEqual(Object.keys(approvedPhotos).sort(),[...slots].sort());
  assert.equal(new Set(Object.values(approvedPhotos)).size,slots.length);
  for(const id of slots){
    assert.match(approvedPhotos[id],/^assets\/memories\/[a-z0-9-]+\.(?:png|webp)$/);
    assert.equal(assets[id],approvedPhotos[id]);
  }
});
test('Windsor entry and optional call stay complete until a new visit or replay',()=>{
  const save=storage({version:6,sceneId:'windsor-town',visited:['windsor-town'],memories:[],
    scenes:{'windsor-town':{completedConversation:false,observations:['visits'],scriptSections:['phone','home']}}});
  const game=new Game(save,false,'title');game.continueGame();tick(game,900);
  assert.deepEqual([...game.progress.scenes['windsor-town'].scriptSections],['phone','home']);
  assert.equal(game.activeInteractions.length,0);
  visit(game,'modena-2019');visit(game,'windsor-town');
  assert.deepEqual(plain(game.activeInteractions.map(a=>a.id)),['my-door']);
  game.replayScene();tick(game,900);assert.equal(game.state.sequence,'phone');
  play(game,'phone');play(game,'home');assert.equal(game.activeInteractions.length,0);
});
test('Toya plays every wasp line even if one person only reads',()=>{
  const game=new Game(undefined,true);visit(game,'toya-lake');const lines=play(game,'view');
  assert.equal(lines[1].text,'VESPAAAHHH!');assert.equal(lines.at(-1).text,'STO REMANDO!');
  assert.equal(game.platformer,null);assert.equal(game.state.mode,'world');
  assert.ok(game.scriptSectionCompleted('view'));assert.equal(game.progress.activityBests,undefined);
});
test('Whole ice-cream poses keep both cones until actual exploration and legacy observations never restore them',()=>{
  const store=storage({version:6,sceneId:'toya-farm',visited:['toya-farm'],memories:['future-memory'],scenes:{'toya-farm':{completedConversation:false,observations:['icecream']}}});
  const game=new Game(store,true);visit(game,'toya-farm');const effects=game.scriptPresentation.effects;
  assert.equal(effects.icecream,undefined);game.beginDialogue('icecream');
  for(let guard=0;guard<1000&&!effects.icecream;guard++){if(game.line)lineNext(game);else game.tick(20);}
  assert.equal(effects.icecream,'in-use');const draws=[];
  const alphas=[],stack=[];
  const context={globalAlpha:1,translate(){},scale(){},
    drawImage(...args){draws.push(args);alphas.push(this.globalAlpha);},
    save(){stack.push(this.globalAlpha);},restore(){this.globalAlpha=stack.pop();}};
  const image={width:400,height:512},floor=plain(game.actors.map(({id,x,y})=>({id,x,y})));
  for(const actor of game.actors)assert.equal(drawIcecreamCharacter(context,{icecreamHolding:image},game,actor),true);
  assert.equal(draws.length,2);assert.deepEqual(draws.map(args=>args.slice(1,5)).sort((a,b)=>a[0]-b[0]),[[0,0,200,512],[200,0,200,512]]);
  assert.deepEqual(plain(game.actors.map(({id,x,y})=>({id,x,y}))),floor);
  tick(game,820);assert.equal(effects.icecream,'in-use');
  for(let guard=0;guard<1000&&game.snapshot().script.currentSectionId;guard++){if(game.line)lineNext(game);else game.tick(20);}
  game.openJourney();tick(game,4000);game.closeJourney();
  tick(game,10000);assert.equal(effects.icecream,'in-use');
  assert.deepEqual(plain(game.actors.map(({id,x,y})=>({id,x,y}))),floor);
  for(const actor of game.actors)assert.equal(drawIcecreamCharacter(context,{icecreamHolding:image},game,actor),true);
  assert.deepEqual(draws.slice(2).map(args=>args.slice(1,5)),[[0,0,200,512],[200,0,200,512]]);
  assert.deepEqual(alphas,[1,1,1,1]);
  const {x,y}=game.state.player;
  game.navigate({x,y});tick(game,120);assert.equal(effects.icecream,'in-use');
  game.navigate({x:x+90,y});tick(game,120);
  assert.notEqual(game.state.player.x,x);assert.equal(effects.icecream,undefined);
  assert.equal(drawIcecreamCharacter(context,{icecreamHolding:image},game,game.state.player),false);
  game.persist();const restored=new Game(store,true);visit(restored,'toya-farm');assert.equal(restored.scriptPresentation.effects.icecream,undefined);assert.ok(restored.state.observations.has('icecream'));
  visit(game,'toya-lake');visit(game,'toya-farm');assert.equal(game.state.mode,'world');game.replayScene();tick(game,800);play(game,'icecream');
  assert.equal(game.scriptPresentation.effects.icecream,'in-use');
  game.replayScene();tick(game,800);
  assert.equal(game.scriptPresentation.effects.icecream,undefined);
  assert.equal(ICECREAM_ART.asset,'icecreamHolding');assert.deepEqual(plain(restored.progress.memories),['future-memory']);
});
test('Tenerife has independent optional surfing and windsurfing source triggers',()=>{
  const game=new Game(undefined,true);visit(game,'tenerife-coast');
  play(game,'water-intro');for(const kind of ['surf','windsurf']){
    let seen=false;
    assert.deepEqual(play(game,kind,{observe:g=>{if(g.coast.phase===kind)seen=true;}}),[]);
    assert.ok(seen);assert.equal(game.coast.phase,'beach');
    assert.equal(game.state.player.id,'nur');assert.equal(game.platformer,null);
  }
});
test('All three interludes preserve authored calls, captions, pauses and destinations',()=>{
  for (const script of source.interludes) {
    const cut=new Interlude(script), lines=[], captions=[];
    if(script.id==='covid-transition'){
      const news=script.beats.filter(b=>b.action==='scenery');
      assert.equal(news.length,2);
      assert.equal(news[0].action_options.broadcast_caption,undefined);
      assert.match(news[1].action_options.broadcast_caption,/congiunti/);
    }
    for(let i=0;i<1000&&!cut.finished;i++){
      if(cut.broadcast&&!captions.includes(cut.broadcast))captions.push(cut.broadcast);
      if(cut.line){lines.push(cut.line.text);cut.advance();}else cut.update(50);
    }
    assert.ok(cut.finished);assert.equal(cut.destination,script.beats.at(-1).action_options.runtime_id);
    assert.deepEqual(lines,script.beats.filter(b=>b.type==='dialogue').map(b=>b.text));
    assert.deepEqual(captions,script.beats.map(b=>b.action_options?.broadcast_caption).filter(Boolean));
  }
});
test('A quick duplicate dialogue input keeps a just-revealed line on screen',()=>{
  const game=new Game();game.beginDialogue('greet');tick(game,3400);
  game.keyDown('e');game.keyUp('e');const revealed=game.line;
  game.action();assert.equal(game.line,revealed);
  tick(game,190);game.action();assert.notEqual(game.line,revealed);
});

test('Both faces stay serious through the pauses and soften only on the last Hanoi line',()=>{
  const game=new Game();visit(game,'tokyo-night');
  const reactions=[];
  assert.ok(game.scriptPresentation.serious);
  play(game,'night',{observe:g=>{
    if(g.line)reactions.push(g.scriptPresentation.serious);
    else if(!g.scriptPresentation.passage)assert.ok(g.scriptPresentation.serious);
    else assert.equal(g.scriptPresentation.serious,false);
  }});
  assert.deepEqual(reactions,[true,true,true,false]);
});
test('Both callers smile after Nur announces London and keep the smile through her reply',()=>{
  const call=new Interlude(source.interludes.find(s=>s.id==='london-rotation'));
  call.update(650);
  assert.equal(call.line.speaker,'Nur');assert.equal(call.sharedSmile,false);
  call.advance();assert.equal(call.line.speaker,'Enrico');assert.equal(call.sharedSmile,true);
  call.advance();assert.equal(call.line.speaker,'Nur');assert.equal(call.sharedSmile,true);
});
test('The Windsor reaction is silent and holds under Journey before the exact reply',()=>{
  const game=new Game();visit(game,'windsor-town');let reaction=false;
  play(game,'phone');play(game,'home',{observe:g=>{
    if(reaction||!g.scriptPresentation.reactionPortrait)return;
    reaction=true;assert.equal(g.line,undefined);assert.equal(g.actors.length,1);
    g.openJourney();tick(g,2000);g.closeJourney();assert.equal(g.scriptPresentation.reactionPortrait,'nurFacepalm');
    tick(g,960);assert.equal(g.line.text,"Non c'è niente da ridere.");assert.equal(g.scriptPresentation.reactionPortrait,undefined);
  }});
  assert.ok(reaction);
});

test('The Uniqlo departure stays on black until the canal is staged at full opacity',()=>{
  const game=new Game();visit(game,'tenerife-coast');play(game,'water-intro');game.activate('@next');tick(game,3200);
  for(let beat=0;beat<4;beat++){
    for(let i=0;!game.line&&i<300;i++)game.tick(20);
    lineNext(game);
  }
  tick(game,420);
  assert.ok(game.isTransitioning&&game.interlude?.finished);
  tick(game,300);assert.equal(game.interlude?.source.id,'uniqlo-call');
  tick(game,20);assert.equal(game.fade,1);assert.equal(game.location.id,'amsterdam-canal');
  assert.equal(game.interlude,null);
});
test('Schema6 memories, unknown stable IDs, observations and old records survive V4 playback and reload',()=>{
  const data={version:6,sceneId:'modena-2019',visited:['modena-2019','windsor-town'],memories:['modena-evenings','future-memory'],activityBests:{climb:12345},
    scenes:{'modena-2019':{completedConversation:true,scriptSections:['future-section'],observations:['future-observation']}}};
  const store=storage(data),game=new Game(store);play(game,'greet');game.persist();const restored=new Game(store);
  assert.ok(restored.progress.memories.includes('future-memory'));assert.ok(restored.progress.scenes['modena-2019'].scriptSections.includes('future-section'));
  assert.ok(restored.progress.scenes['modena-2019'].observations.includes('future-observation'));assert.equal(restored.progress.activityBests.climb,12345);
});
test('The closing title follows the shared smile and holds until a fresh advance',()=>{
  const game=new Game(undefined,true);visit(game,'amsterdam-apartment');const moments=new Set();
  const lines=play(game,'unpack',{observe:g=>{
    if(g.line)moments.add(g.scriptPresentation.tableau);
    if(g.scriptPresentation.passage?.kind==='ending'){
      assert.equal(g.scriptSectionCompleted('unpack'),false);
      assert.equal(g.line,undefined);
      assert.equal(g.state.player.direction,'right');
      assert.equal(g.state.companion.direction,'left');
    }
  }});
  assert.deepEqual([...moments],['sofa','at-home','kitchen']);
  assert.equal(lines.length,11);assert.equal(game.snapshot().script.directionLedger.at(-1).status,'enacted');assert.ok(game.progress.scenes['amsterdam-apartment'].completedConversation);
  assert.equal(lines.some(line=>line.text.includes('Final personal message')),false);
  assert.equal(game.scriptPresentation.passage.title,'to a happy new life');
  tick(game,10000);assert.equal(game.closing,true);
  game.openJourney();game.closeJourney();assert.equal(game.closing,true);
  game.keyDown('e');assert.equal(game.closing,false);
  visit(game,'modena-2019');game.beginDialogue('greet');tick(game,3400);const snapshot=game.snapshot().script,original=game.line.text;
  snapshot.currentLine.text='changed';snapshot.directionLedger[0].text='changed';assert.equal(game.line.text,original);
  assert.equal(game.snapshot().script.directionLedger[0].text,game.content.script.sections[0].beats[0].text);
});
fs.mkdirSync('tests/results/v4',{recursive:true});
fs.writeFileSync('tests/results/v4/playback-report.json',JSON.stringify({total:results.length,passed:results.filter(result=>result.pass).length,results},null,2));
if(results.some(result=>!result.pass))process.exitCode=1;
