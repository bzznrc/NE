import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { bundle } from './build-portable.mjs';
import { readMasterScript } from './script-source.mjs';

const { Game } = vm.runInNewContext(bundle('src/core/Game.ts'));
const { sceneList } = vm.runInNewContext(bundle('src/content/scenes.ts'));
const { ActivityStage } = vm.runInNewContext(bundle('src/render/ActivityStage.ts'));
const { SupportingStage } = vm.runInNewContext(bundle('src/render/SupportingStage.ts'));
const { drawIcecreamCharacter, ICECREAM_ART } = vm.runInNewContext(bundle('src/actors/IcecreamAppearance.ts'));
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
function play(game,id,{observe=()=>{}}={}) {
  const section=game.content.script.sections.find(section=>section.id===id);
  game.beginDialogue(id);
  const lines=[];let lastBeat=-1,guard=0;
  while(game.snapshot().script.currentSectionId&&guard++<4000){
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

test('Every V2 source section plays exactly in authored story-flow order across 17 existing maps',()=>{
  const game=new Game(undefined,true),visited=new Set();let dialogue=0,sections=0;
  for(const [index,step] of source.story_flow.entries()){
    if(step.type!=='scene')continue;
    visit(game,step.runtime_id,index);visited.add(step.runtime_id);
    for(const id of step.sections){
      const section=game.content.script.sections.find(section=>section.id===id);
      assert.deepEqual(plain(play(game,id)),expected(section));dialogue+=expected(section).length;sections++;
      if(game.timing)game.activityAction('exit');
    }
  }
  assert.equal(visited.size,17);assert.equal(sections,28);assert.equal(dialogue,80);
  assert.deepEqual(plain(game.progress.memories),[]);assert.equal(game.progress.visited.length,17);
});
test('WIP/TBD and pending author-photo interactions remain unspoken and have no misleading markers',()=>{
  const game=new Game(undefined,true);
  assert.equal(game.story.enabled(game,'exit'),false);assert.equal(game.story.enabled(game,'weekend'),false);
  visit(game,'tokyo-night');assert.equal(game.line,undefined);assert.equal(game.story.enabled(game,'lights'),false);
  visit(game,'tenerife-coast');assert.equal(game.story.enabled(game,'water'),false);
  assert.equal(game.story.enabled(game,'surf-marker'),true);assert.equal(game.story.enabled(game,'windsurf-marker'),true);
  play(game,'water-intro');assert.equal(game.timing,null);assert.equal(game.coast.phase,'beach');
});
test('Vonder gaming and Barilla are separate visits, and direct late access never requires platformer completion',()=>{
  const game=new Game(undefined,true),late=source.story_flow.findIndex(step=>step.visit==='later-revisit');
  visit(game,'vonder-apartment');assert.equal(game.story.enabled(game,'games'),true);assert.equal(game.story.enabled(game,'kitchen'),false);
  play(game,'games');assert.equal(game.timing.settings.kind,'platformer');game.activityAction('exit');
  visit(game,'vonder-apartment',late);assert.equal(game.story.enabled(game,'games'),false);assert.equal(game.story.enabled(game,'kitchen'),true);
  const lines=play(game,'barilla');assert.deepEqual(lines.map(line=>line.text),['Mi hanno detto di no.','Dai che troviamo una soluzione.']);
  const direct=new Game(undefined,true);visit(direct,'vonder-apartment',late);assert.equal(direct.story.enabled(direct,'kitchen'),true);
});
test('Vonder gaming renders two complete illustrated grips with no controller overlays or moved floor contacts',()=>{
  const game=new Game(undefined,true);visit(game,'vonder-apartment');const floor=plain(game.actors.map(({id,x,y})=>({id,x,y})));
  game.beginDialogue('games');const draws=[],seats=[],scales=[];let overlays=0;
  const context=new Proxy({drawImage:(...args)=>draws.push(args),fill:()=>overlays++,createLinearGradient:()=>({addColorStop(){}}),
    translate:(x,y)=>seats.push({x,y}),scale:(x,y)=>scales.push({x,y})},{get:(target,key)=>target[key]??(()=>{})});
  const couchGaming={width:1190,height:887};
  const stage=new SupportingStage(context,{couchGaming,[game.location.background]:{width:1672,height:941}},game);
  assert.equal(stage.hideOrdinaryActors,true);for(const layer of stage.layers())layer.draw();
  const bodies=draws.filter(args=>args[0]===couchGaming);
  assert.equal(bodies.length,2);assert.deepEqual(bodies.map(args=>args.slice(1,5)),[[0,0,600,887],[600,0,590,887]]);
  assert.equal(overlays,0,'Each complete drawing includes its held controller and wrapped fingers');
  assert.deepEqual(seats,[{x:850,y:640},{x:1070,y:625}]);assert.deepEqual(scales[0],scales[1],'One source density and floor calibration apply to both poses');
  assert.deepEqual(plain(game.actors.map(({id,x,y})=>({id,x,y}))),floor);
  assert.ok(game.snapshot().script.directionLedger[0].detail.includes('hands and naturally held controllers'));
  game.state.sequence='barilla';assert.equal(stage.hideOrdinaryActors,false);assert.equal(stage.layers().length,0);
});
test('Turin uses all six timelapse frames with no extra dialogue and freezes the sequence under Journey/blur',()=>{
  const game=new Game(undefined,true);visit(game,'turin-apartment');
  play(game,'dinner');const frames=new Set();let froze=false;
  const lines=play(game,'visit',{observe:g=>{
    const lapse=g.scriptPresentation.timelapse;if(!lapse?.active)return;frames.add(lapse.frame);
    if(!froze&&lapse.frame===2){
      froze=true;const before=plain(lapse);g.openJourney();tick(g,10000);assert.deepEqual(plain(g.scriptPresentation.timelapse),before);g.closeJourney();
      g.focusLost();tick(g,10000);assert.deepEqual(plain(g.scriptPresentation.timelapse),before);g.focusGained();
    }
  }});
  assert.deepEqual([...frames],[0,1,2,3,4,5]);assert.ok(froze);assert.equal(lines.length,3);assert.equal(game.scriptPresentation.timelapse.active,false);
});
test('The stove is a separate carbonara visual gag with Friso exact reaction and Enrico retreat',()=>{
  const game=new Game(undefined,true);visit(game,'turin-apartment');play(game,'dinner');
  let reaction=false;
  const lines=play(game,'carbonara-heat',{observe:g=>{if(g.line?.speaker==='Friso')reaction=g.supporting.actors.find(actor=>actor.id==='friso').pose==='gesturing';}});
  assert.ok(reaction,'Friso reacts after Enrico arrives, so the gesture has not expired during his approach');
  assert.deepEqual(lines,[{speaker:'Friso',text:'COSÌ CUOCI LE UOVAAAHHH!'}]);
  assert.equal(game.supporting.stove,'off-heat');assert.equal(game.timing,null);
  assert.ok(game.snapshot().script.directionLedger.some(item=>item.sectionId==='carbonara-heat'&&item.action==='gesture'&&item.status==='enacted'));
});
test('Enrico reads Sapiens silently, opens/reads/closes the book and finishes without on-screen speech',()=>{
  const game=new Game(undefined,true);visit(game,'windsor-long-walk');const phases=new Set();
  const lines=play(game,'book',{observe:g=>{if(g.scriptPresentation.readingPhase)phases.add(g.scriptPresentation.readingPhase);assert.equal(g.line,undefined);}});
  assert.deepEqual(lines,[]);assert.deepEqual([...phases],['opening','reading','closing']);assert.equal(game.scriptPresentation.readingPhase,'closing');
  assert.ok(game.scriptPresentation.readingElapsedMs>=4700);assert.equal(game.scriptPresentation.reading,true);
  game.keyDown('d');tick(game,120);game.keyUp('d');assert.equal(game.scriptPresentation.reading,false);assert.equal(game.state.player.pose,'walk');
  assert.equal(game.progress.scenes['windsor-long-walk'].scriptSections.includes('running'),false);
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
  assert.equal(lines[6].delivery,'via translator');assert.equal(game.scriptPresentation.phone,false);
});
test('Murder mystery party named roles keep their event bindings while unsupplied likenesses remain invisible',()=>{
  const game=new Game(undefined,true);visit(game,'vonder-common');const lines=play(game,'birthday');
  assert.equal(lines.length,5);assert.equal(lines.at(-1).speaker,'Paul');assert.equal(lines.at(-1).text,'Were you related to her, by any chance?');
  for(const id of ['ollie','sophie','jonathan','paul','french-group']){
    const actor=game.snapshot().supporting.actors.find(actor=>actor.id===id);assert.ok(actor);assert.equal(actor.visible,false);assert.equal(actor.referenceStatus,'pending');
  }
  assert.equal(game.content.script.sections[0].gameplay.status,'wip');assert.equal(game.timing,null);
});
test('Castle keeps Yingruo/Flora/Namrata exact dialogue, fixed contacts and rope timing',()=>{
  const game=new Game(undefined,true);visit(game,'castle-top-rope');game.startActivity('climb');const stage=new ActivityStage({}, {}, game);
  assert.equal(stage.activeClimbing,true);game.beginDialogue('yingruo');assert.equal(stage.activeClimbing,false);assert.equal(game.timing.paused,true);
  assert.equal(game.line.text,'TAKE! TAKE! TAKE!');lineNext(game);tick(game,200);const tension=game.supporting.ropes[0].tension;
  game.openJourney();tick(game,10000);assert.equal(game.supporting.ropes[0].tension,tension);game.closeJourney();tick(game,720);
  assert.equal(game.line.text,'Trovata.');lineNext(game);assert.equal(stage.activeClimbing,true);game.activityAction('exit');
  const lines=play(game,'flora');assert.equal(lines.at(-1).text,'Thank you. Very helpful.');
  const snapshot=game.snapshot().supporting;assert.equal(snapshot.holds.length,4);assert.equal(snapshot.ropes.length,2);
  assert.equal(snapshot.actors.find(actor=>actor.id==='yingruo-belayer').visible,false);
});
test('Toya wasp script launches real two-player paddling without creating an activity record',()=>{
  const game=new Game(undefined,true);visit(game,'toya-lake');const lines=play(game,'view');
  assert.equal(lines[1].text,'VESPAAAHHH!');assert.equal(lines.at(-1).text,'STO REMANDO!');
  assert.equal(game.timing.settings.kind,'canoe');assert.equal(game.progress.activityBests?.canoe,undefined);
});
test('Ice-cream holding is a brief whole-pose direction and legacy observations never restore cones',()=>{
  const store=storage({version:6,sceneId:'toya-farm',visited:['toya-farm'],memories:['future-memory'],scenes:{'toya-farm':{completedConversation:false,observations:['icecream']}}});
  const game=new Game(store,true);assert.equal(game.scriptPresentation.icecream,false);game.beginDialogue('icecream');
  for(let guard=0;guard<1000&&!game.scriptPresentation.icecream;guard++){if(game.line)lineNext(game);else game.tick(20);}
  assert.equal(game.scriptPresentation.icecream,true);const draws=[];
  const context=new Proxy({drawImage:(...args)=>draws.push(args)},{get:(target,key)=>target[key]??(()=>{})});
  const image={width:400,height:512},floor=plain(game.actors.map(({id,x,y})=>({id,x,y})));
  for(const actor of game.actors)assert.equal(drawIcecreamCharacter(context,{icecreamHolding:image},game,actor),true);
  assert.equal(draws.length,2);assert.deepEqual(draws.map(args=>args.slice(1,5)).sort((a,b)=>a[0]-b[0]),[[0,0,200,512],[200,0,200,512]]);
  assert.deepEqual(plain(game.actors.map(({id,x,y})=>({id,x,y}))),floor);
  tick(game,820);assert.equal(game.scriptPresentation.icecream,false);assert.equal(drawIcecreamCharacter(context,{icecreamHolding:image},game,game.state.player),false);
  for(let guard=0;guard<1000&&game.snapshot().script.currentSectionId;guard++){if(game.line)lineNext(game);else game.tick(20);}
  game.persist();const restored=new Game(store,true);assert.equal(restored.scriptPresentation.icecream,false);assert.ok(restored.state.observations.has('icecream'));
  assert.equal(ICECREAM_ART.asset,'icecreamHolding');assert.deepEqual(plain(restored.progress.memories),['future-memory']);
});
test('Tenerife has independent optional surfing and windsurfing source triggers',()=>{
  const game=new Game(undefined,true);visit(game,'tenerife-coast');
  assert.deepEqual(play(game,'surf'),[]);assert.equal(game.coast.phase,'surf');assert.equal(game.state.player.id,'nur');assert.equal(game.timing.settings.kind,'surf');
  game.activityAction('exit');assert.equal(game.coast.phase,'beach');
  assert.deepEqual(play(game,'windsurf'),[]);assert.equal(game.coast.phase,'windsurf');assert.equal(game.state.player.id,'enrico');assert.equal(game.timing.settings.kind,'windsurf');
  game.activityAction('exit');assert.equal(game.coast.phase,'beach');assert.equal(game.state.player.id,'nur');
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
