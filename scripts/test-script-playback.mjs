import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { bundle } from './build-portable.mjs';
import { readMasterScript } from './script-source.mjs';

const { Game } = vm.runInNewContext(bundle('src/core/Game.ts'));
const { sceneList } = vm.runInNewContext(bundle('src/content/scenes.ts'));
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
  if(game.snapshot().script.currentSectionId!==id)game.beginDialogue(id);
  const lines=[];let lastBeat=-1,guard=0;
  while(game.snapshot().script.currentSectionId===id&&guard++<4000){
    const state=game.snapshot().script;observe(game);
    if(game.line){
      if(state.currentBeatIndex!==lastBeat){lines.push({speaker:game.line.speaker,text:game.line.text,...(game.line.delivery?{delivery:game.line.delivery}:{})});lastBeat=state.currentBeatIndex;}
      lineNext(game);
    }else game.tick(20);
  }
  assert.ok(guard<4000,`${game.location.id}/${id} settles`);
  assert.ok(game.progress.scenes[game.location.id].scriptSections.includes(section.id),`${id} completed`);
  return lines;
}
function expected(section){return plain(section.beats.filter(beat=>beat.type==='dialogue').map(({speaker,text,delivery})=>({speaker,text,...(delivery?{delivery}:{})})));}
function storage(data){const values=new Map(data?[['ne.v06',JSON.stringify(data)]]:[]);return{getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};}

test('Every playable V2 source section plays exactly in authored story-flow order across 17 settings',()=>{
  const game=new Game(undefined,true),visited=new Set();let dialogue=0,sections=0,pending=0;
  for(const [index,step] of source.story_flow.entries()){
    if(step.type!=='scene')continue;
    visit(game,step.runtime_id,index);visited.add(step.runtime_id);
    for(const id of step.sections){
      const section=game.content.script.sections.find(section=>section.id===id);
      if(section.review_status==='tbd'&&!section.trigger&&section.interactions.length===0){
        assert.deepEqual(expected(section),[]);
        game.beginDialogue(id);
        assert.equal(game.snapshot().script.currentSectionId,null);
        assert.equal(game.scriptSectionCompleted(id),false);
        pending++;
        continue;
      }
      assert.deepEqual(plain(play(game,id)),expected(section));dialogue+=expected(section).length;sections++;
      if(game.platformer){game.activityAction('exit');tick(game,800);}
    }
  }
  assert.equal(visited.size,17);assert.equal(sections,27);assert.equal(pending,1);assert.equal(dialogue,80);
  assert.deepEqual(plain(game.progress.memories),[]);assert.equal(game.progress.visited.length,17);
});
test('WIP/TBD and pending author-photo interactions remain unspoken and have no misleading markers',()=>{
  const game=new Game(undefined,true);
  assert.equal(game.story.enabled(game,'exit'),false);assert.equal(game.story.enabled(game,'weekend'),false);
  visit(game,'tokyo-night');assert.equal(game.line,undefined);assert.equal(game.location.interactions.length,0);
  visit(game,'tenerife-coast');assert.equal(game.story.enabled(game,'water'),false);
  assert.equal(game.story.enabled(game,'surf-marker'),true);assert.equal(game.story.enabled(game,'windsurf-marker'),true);
  play(game,'water-intro');assert.equal(game.platformer,null);assert.equal(game.coast.phase,'beach');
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
test('Modena beers stay for the seated visit and fade for three seconds when they leave the table',()=>{
  const game=new Game();
  const effects=game.scriptPresentation.effects;
  assert.equal(effectOpacity(effects,'beers'),0);
  const lines=play(game,'greet',{observe:g=>assert.equal(effectOpacity(g.scriptPresentation.effects,'beers'),0)});
  assert.equal(lines.length,4);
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
  visit(game,'vonder-apartment');assert.equal(game.story.enabled(game,'games'),true);assert.equal(game.story.enabled(game,'kitchen'),false);
  play(game,'games');assert.ok(game.platformer);game.activityAction('exit');tick(game,800);
  visit(game,'vonder-apartment',late);assert.equal(game.story.enabled(game,'games'),false);assert.equal(game.story.enabled(game,'kitchen'),true);
  const lines=play(game,'barilla');assert.deepEqual(lines.map(line=>line.text),['Mi hanno detto di no.','Dai che troviamo una soluzione.']);
  assert.equal(game.story.enabled(game,'kitchen'),false);
  game.replayScene();tick(game,800);
  assert.equal(game.flowIndex,late);assert.equal(game.story.enabled(game,'kitchen'),true);assert.equal(game.story.enabled(game,'games'),false);
  const direct=new Game(undefined,true);visit(direct,'vonder-apartment',late);assert.equal(direct.story.enabled(direct,'kitchen'),true);
});
test('Vonder gaming renders two complete illustrated grips with no controller overlays or moved floor contacts',()=>{
  const game=new Game(undefined,true);visit(game,'vonder-apartment');const floor=plain(game.actors.map(({id,x,y})=>({id,x,y})));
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
  assert.deepEqual(seats,[{x:850,y:650},{x:1070,y:635}]);assert.deepEqual(scales[0],scales[1],'One source density and floor calibration apply to both poses');
  assert.deepEqual(plain(game.actors.map(({id,x,y})=>({id,x,y}))),floor);
  assert.ok(game.snapshot().script.directionLedger[0].detail.includes('hands and naturally held controllers'));
  play(game,'games');tick(game,4000);
  assert.equal(game.scriptPresentation.effects.television,'in-use');
  game.activityAction('exit');tick(game,800);
  assert.ok(game.actors.every(actor=>!stage.hideActor(actor)));assert.equal(stage.layers().length,1);
  assertFades(game,'television');assert.equal(stage.layers().length,0);
});
test('Vonder victory pauses on the sofa, resumes the authored walk and keeps a safe floor checkpoint',()=>{
  const store=storage(), game=new Game(store,true);
  visit(game,'vonder-apartment');play(game,'games');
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
test('Turin uses all six timelapse frames with no extra dialogue and freezes the sequence under Journey/blur',()=>{
  const game=new Game(undefined,true);visit(game,'turin-apartment');
  assert.equal(game.snapshot().script.entering,true);assert.match(play(game,'news')[0].text,/240 metri quadri/);
  const frames=new Set();let froze=false;
  const lines=play(game,'visit',{observe:g=>{
    const lapse=g.scriptPresentation.timelapse;if(!lapse?.active)return;frames.add(lapse.frame);
    if(!froze&&lapse.frame===2){
      froze=true;const before=plain(lapse);g.openJourney();tick(g,10000);assert.deepEqual(plain(g.scriptPresentation.timelapse),before);g.closeJourney();
      g.focusLost();tick(g,10000);assert.deepEqual(plain(g.scriptPresentation.timelapse),before);g.focusGained();
    }
  }});
  assert.deepEqual([...frames],[0,1,2,3,4,5]);assert.ok(froze);assert.equal(lines.length,3);assert.equal(game.scriptPresentation.timelapse.active,false);
  assertFades(game,'seasons');
});
test('The stove is a separate carbonara visual gag with Friso exact reaction and Enrico retreat',()=>{
  const game=new Game(undefined,true);visit(game,'turin-apartment');play(game,'news');play(game,'visit');
  play(game,'dinner',{observe:g=>assert.ok(g.actors.every(actor=>actor.pose!=='sit'))});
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
  let reaction=false;
  const lines=play(game,'carbonara-heat',{observe:g=>{if(g.line?.speaker==='Friso')reaction=g.supporting.actors.find(actor=>actor.id==='friso').pose==='gesturing';}});
  assert.ok(reaction,'Friso reacts after Enrico arrives, so the gesture has not expired during his approach');
  assert.deepEqual(lines,[{speaker:'Friso',text:'COSÌ CUOCI LE UOVAAAHHH!'}]);
  assert.equal(game.supporting.stove,'off-heat');assert.equal(game.platformer,null);
  assert.ok(game.snapshot().script.directionLedger.some(item=>item.sectionId==='carbonara-heat'&&item.action==='gesture'&&item.status==='enacted'));
  tick(game,3000);
  assert.equal(game.supporting.stove,'idle');
  assert.equal(game.snapshot().supporting.stoveOpacity,0);
  assert.equal(game.supporting.actors.find(actor=>actor.id==='friso').pose,'idle');
});
test('The Long Walk opens with the call and waits for Read Sapiens, including after Continue',()=>{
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
  assert.equal(book.label,'Read Sapiens'); assert.equal(game.state.nearest,null);
  game.navigate(book.position,book.id);
  const lines=play(game,'book',{observe:g=>{if(g.scriptPresentation.readingPhase)phases.add(g.scriptPresentation.readingPhase);assert.equal(g.line,undefined);}});
  assert.deepEqual(lines,[]);assert.deepEqual([...phases],['opening','reading','closing']);assert.equal(game.scriptPresentation.readingPhase,'closing');
  assert.ok(game.scriptPresentation.readingElapsedMs>=4700);assert.equal(game.scriptPresentation.effects.book,'in-use');
  assertFades(game,'motes');
  const reader=game.state.player;
  assert.equal(reader.pose,'sit','the reader keeps the bench contact and the closed book');
  game.navigate({x:reader.x,y:reader.y});tick(game,200);
  assert.equal(game.scriptPresentation.effects.book,'in-use');
  const original=game.nav.slide;game.nav.slide=({x,y})=>({x,y});
  game.keyDown('d');tick(game,100);game.keyUp('d');game.nav.slide=original;
  assert.equal(reader.pose,'sit');assert.equal(game.scriptPresentation.effects.book,'in-use');
  game.keyDown('d');tick(game,120);game.keyUp('d');
  assert.equal(game.scriptPresentation.effects.book,undefined);assert.equal(reader.pose,'walk');
  assert.equal(game.story.enabled(game,'running'),false);
});
test('Osaka animates one complete mother-child sushi-steal sequence before the exact new dialogue',()=>{
  const game=new Game(undefined,true);visit(game,'osaka-sushi');const frames=new Set();
  const lines=play(game,'sushi',{observe:g=>{
    const steal=g.scriptPresentation.sushiSteal;if(steal&&steal.elapsedMs<steal.durationMs){
      const meal=g.snapshot().mealPresentation;frames.add(meal.actors.find(actor=>actor.id==='naru').frame);
      assert.equal(meal.actors.find(actor=>actor.id==='natsumi').asset,'mealFamilySteal');assert.equal(meal.phone.heldBy,'natsumi');
    }
  }});
  assert.deepEqual([...frames],[0,1,2]);assert.equal(lines[4].text,'Naru!');assert.equal(lines[5].text,'He also wants sushi.');
  assert.equal(lines[6].delivery,'via translator');
  assert.equal(game.snapshot().mealPresentation.phone.heldBy,null);
  assert.equal(game.snapshot().mealPresentation.phone.visible,true,'the released handset is on the table');
  assertFades(game,'phone');
  assert.equal(game.snapshot().mealPresentation.phone.visible,false);
});
test('Murder mystery party named roles keep their event bindings while unsupplied likenesses remain invisible',()=>{
  const game=new Game(undefined,true);visit(game,'vonder-common');const lines=play(game,'birthday');
  assert.equal(lines.length,5);assert.equal(lines.at(-1).speaker,'Paul');assert.equal(lines.at(-1).text,'Were you related to her, by any chance?');
  for(const id of ['ollie','sophie','jonathan','paul','french-group']){
    const actor=game.snapshot().supporting.actors.find(actor=>actor.id===id);assert.ok(actor);assert.equal(actor.visible,false);assert.equal(actor.referenceStatus,'pending');
  }
  assert.equal(game.content.script.sections[0].gameplay,undefined);assert.equal(game.platformer,null);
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
  assert.equal(snapshot.actors.find(actor=>actor.id==='yingruo-belayer').visible,false);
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
test('Completed calls reappear on return and replay while saved completion is kept',()=>{
  const store=storage({version:6,sceneId:'windsor-town',visited:['windsor-town'],memories:['legacy-memory'],
    activityBests:{climb:4321},scenes:{'windsor-town':{completedConversation:false,observations:['legacy-observation']}}});
  const game=new Game(store);visit(game,'windsor-town');
  play(game,'phone');assert.equal(game.story.enabled(game,'work'),false);
  assert.equal(game.story.enabled(game,'my-door'),true);
  visit(game,'modena-2019');visit(game,'windsor-town');
  assert.equal(game.story.enabled(game,'work'),true);
  play(game,'phone');
  assert.equal(game.story.enabled(game,'work'),false);
  game.keyDown('d');tick(game,300);game.keyUp('d');assert.notEqual(game.state.player.x,game.location.spawn.x);
  game.replayScene();tick(game,800);
  assert.deepEqual(plain({x:game.state.player.x,y:game.state.player.y}),plain(game.location.spawn));
  assert.equal(game.story.enabled(game,'work'),true);assert.ok(!game.completedScriptSections.includes('phone'));
  assert.ok(game.progress.scenes['windsor-town'].scriptSections.includes('phone'));
  assert.ok(game.progress.scenes['windsor-town'].observations.includes('legacy-observation'));
  assert.deepEqual(plain(game.progress.memories),['legacy-memory']);assert.equal(game.progress.activityBests.climb,4321);
  play(game,'phone');assert.equal(game.story.enabled(game,'work'),false);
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
  visit(game,'toya-lake');visit(game,'toya-farm');play(game,'icecream');
  assert.equal(game.scriptPresentation.effects.icecream,'in-use');
  game.replayScene();tick(game,800);
  assert.equal(game.scriptPresentation.effects.icecream,undefined);
  assert.equal(ICECREAM_ART.asset,'icecreamHolding');assert.deepEqual(plain(restored.progress.memories),['future-memory']);
});
test('Tenerife has independent optional surfing and windsurfing source triggers',()=>{
  const game=new Game(undefined,true);visit(game,'tenerife-coast');
  for(const kind of ['surf','windsurf']){
    let seen=false;
    assert.deepEqual(play(game,kind,{observe:g=>{if(g.coast.phase===kind)seen=true;}}),[]);
    assert.ok(seen);assert.equal(game.coast.phase,'beach');
    assert.equal(game.state.player.id,'nur');assert.equal(game.platformer,null);
  }
});
test('The answered Uniqlo caller display fades without holding up dialogue or travel',()=>{
  const call=new Interlude(source.interludes[0]);
  assert.equal(call.phoneOpacity,0);
  call.update(700);
  assert.equal(call.display,'Nur is calling…');assert.equal(call.phoneOpacity,1);
  call.update(1600);call.update(500);
  assert.equal(call.line.text,'Enrico...');
  call.update(1000);assert.equal(call.phoneOpacity,.5);
  call.update(1500);assert.equal(call.phoneOpacity,0);assert.equal(call.display,'');
  for(let i=0;i<4;i++)call.advance();
  assert.equal(call.destination,'amsterdam-canal');assert.equal(call.finished,true);
});

test('A quick duplicate dialogue input keeps a just-revealed line on screen',()=>{
  const game=new Game();game.beginDialogue('greet');
  game.keyDown('e');game.keyUp('e');const revealed=game.line;
  game.action();assert.equal(game.line,revealed);
  tick(game,190);game.action();assert.notEqual(game.line,revealed);
});

test('The Windsor reaction is silent and holds under Journey before the exact reply',()=>{
  const game=new Game();visit(game,'windsor-town');let reaction=false;
  play(game,'adulting',{observe:g=>{
    if(reaction||!g.scriptPresentation.reactionPortrait)return;
    reaction=true;assert.equal(g.line,undefined);assert.equal(g.actors.length,1);
    g.openJourney();tick(g,2000);g.closeJourney();assert.equal(g.scriptPresentation.reactionPortrait,'nurFacepalm');
    tick(g,960);assert.equal(g.line.text,"Non c'è niente da ridere.");assert.equal(g.scriptPresentation.reactionPortrait,undefined);
  }});
  assert.ok(reaction);
});

test('The Uniqlo departure stays on black until the canal is staged at full opacity',()=>{
  const game=new Game();visit(game,'tenerife-coast');game.activate('@next');tick(game,2900);
  for(let beat=0;beat<4;beat++)lineNext(game);
  assert.ok(game.isTransitioning&&game.interlude?.finished);
  tick(game,300);assert.equal(game.interlude?.source.id,'uniqlo-call');
  tick(game,20);assert.equal(game.fade,1);assert.equal(game.location.id,'amsterdam-canal');
  assert.equal(game.interlude,null);
});
test('Schema6 memories, unknown stable IDs, observations and old records survive V2 playback and reload',()=>{
  const data={version:6,sceneId:'modena-2019',visited:['modena-2019','windsor-town'],memories:['modena-evenings','future-memory'],activityBests:{climb:12345},
    scenes:{'modena-2019':{completedConversation:true,scriptSections:['future-section'],observations:['future-observation']}}};
  const store=storage(data),game=new Game(store);play(game,'greet');game.persist();const restored=new Game(store);
  assert.ok(restored.progress.memories.includes('future-memory'));assert.ok(restored.progress.scenes['modena-2019'].scriptSections.includes('future-section'));
  assert.ok(restored.progress.scenes['modena-2019'].observations.includes('future-observation'));assert.equal(restored.progress.activityBests.climb,12345);
});
test('The unwritten final personal message stays a nonspoken gap and script diagnostics are immutable copies',()=>{
  const game=new Game(undefined,true);visit(game,'amsterdam-apartment');const lines=play(game,'unpack');
  assert.equal(lines.length,8);assert.equal(game.snapshot().script.directionLedger.at(-1).status,'preserved-gap');
  assert.equal(lines.some(line=>line.text.includes('Final personal message')),false);
  visit(game,'modena-2019');game.beginDialogue('greet');const snapshot=game.snapshot().script,original=game.line.text;
  snapshot.currentLine.text='changed';snapshot.directionLedger[0].text='changed';assert.equal(game.line.text,original);
  assert.equal(game.snapshot().script.directionLedger[0].text,game.content.script.sections[0].beats[0].text);
});
fs.mkdirSync('tests/results/v2',{recursive:true});
fs.writeFileSync('tests/results/v2/playback-report.json',JSON.stringify({total:results.length,passed:results.filter(result=>result.pass).length,results},null,2));
if(results.some(result=>!result.pass))process.exitCode=1;
