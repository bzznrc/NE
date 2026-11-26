import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { bundle } from './build-portable.mjs';

const { Game } = vm.runInNewContext(bundle('src/core/Game.ts'));
const { sceneList } = vm.runInNewContext(bundle('src/content/scenes.ts'));
const { ActivityStage } = vm.runInNewContext(bundle('src/render/ActivityStage.ts'));
const { actorScale } = vm.runInNewContext(bundle('src/actors/Actor.ts'));
const results = [];
const plain = value => JSON.parse(JSON.stringify(value));
const speech = beat => ({ speaker: beat.speaker, text: beat.text, ...(beat.delivery ? { delivery: beat.delivery } : {}) });
function test(name, run) {
  try { run(); results.push({ name, pass: true }); console.log('PASS', name); }
  catch (error) { results.push({ name, pass: false, error: String(error) }); console.error('FAIL', name, error); }
}
function tick(game, milliseconds) { for (let elapsed = 0; elapsed < milliseconds; elapsed += 20) game.tick(Math.min(20, milliseconds - elapsed)); }
function visit(game, id) { if (game.location.id !== id) { game.travel(id); tick(game, 800); assert.equal(game.location.id, id); } }
function lineNext(game) { assert.ok(game.line); game.advance(); game.advance(); }
function settleActive(game) {
  for (let step = 0; step < 3000; step++) {
    if (!game.snapshot().script.currentSectionId) return;
    if (game.line) lineNext(game);
    else if (game.scriptAction) game.advance();
    else game.tick(20);
  }
  throw Error('Current source section did not settle');
}
function play(game, id) {
  game.beginDialogue(id);
  assert.equal(game.snapshot().script.currentSectionId, id);
  const lines = []; let lastBeat = -1; let guard = 0;
  while (game.snapshot().script.currentSectionId && guard++ < 2000) {
    const state = game.snapshot().script;
    if (game.line) {
      if (state.currentBeatIndex !== lastBeat) { lines.push(speech(game.line)); lastBeat = state.currentBeatIndex; }
      lineNext(game);
    } else if (game.scriptAction) game.advance();
    else game.tick(20);
  }
  assert.ok(guard < 2000, `${game.location.id}/${id} completed`);
  return lines;
}
function store(data) {
  const values = new Map(data ? [['ne.v06', JSON.stringify(data)]] : []);
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
}

test('All17 settings play all25 source sections with exact99 speech beats and46 nonspoken directions', () => {
  const game = new Game(undefined, true); let lineCount = 0, directionCount = 0, sectionCount = 0;
  for (const content of sceneList) {
    visit(game, content.location.id);
    for (const section of game.content.script.sections) {
      assert.deepEqual(plain(play(game, section.id)), plain(section.beats.filter(beat => beat.type === 'dialogue').map(speech)));
      lineCount += section.beats.filter(beat => beat.type === 'dialogue').length;
      sectionCount++;
      if (game.state.mode === 'ending') game.returnToSquare();
    }
    const ledger = game.snapshot().script.directionLedger;
    const expected = game.content.script.sections.flatMap(section => section.beats.flatMap((beat, beatIndex) =>
      beat.type === 'direction' ? [{ sectionId: section.id, beatIndex, text: beat.text }] : []));
    assert.deepEqual(plain(ledger.map(({ sectionId, beatIndex, text }) => ({ sectionId, beatIndex, text }))), plain(expected));
    assert.ok(ledger.every(item => ['enacted', 'preserved-gap'].includes(item.status)));
    if (content.location.id === 'windsor-long-walk') {
      const phone = ledger.find(item => item.action === 'phone');
      assert.equal(phone.status, 'preserved-gap');
      assert.match(phone.detail, /no visible handset or vibration staging/);
    }
    if (content.location.id === 'osaka-sushi') assert.equal(ledger.find(item => item.action === 'phone').status, 'enacted');
    directionCount += ledger.length;
  }
  assert.equal(lineCount, 99); assert.equal(directionCount, 46); assert.equal(sectionCount, 25);
  assert.equal(game.progress.memories.length, 18); assert.equal(game.progress.visited.length, 17);
});

test('Required sections cannot jump ahead; optional conversations never gate the required ending', () => {
  const game = new Game();
  game.beginDialogue('depart'); assert.equal(game.line, undefined);
  play(game, 'greet'); assert.equal(game.progress.scenes['modena-2019'].completedConversation, false);
  game.travel('windsor-town'); assert.equal(game.isTransitioning, false);
  play(game, 'depart'); assert.equal(game.state.mode, 'ending');
  assert.equal(game.progress.scenes['modena-2019'].completedConversation, true);
  assert.equal(game.progress.scenes['modena-2019'].scriptSections.includes('weekend'), false);
  game.travel('windsor-town'); assert.equal(game.isTransitioning, true);
});

test('Replaying completed Modena greeting stays in the scene and never duplicates rewards', () => {
  const game = new Game(); play(game, 'greet'); play(game, 'depart'); game.returnToSquare();
  const memories = [...game.progress.memories]; play(game, 'greet');
  assert.equal(game.state.mode, 'world'); assert.equal(game.state.stage, 'together');
  assert.deepEqual(plain(game.progress.memories), plain(memories));
  play(game, 'depart'); assert.equal(game.state.mode, 'ending');
});

test('The eyes emoji reveals as one Unicode codepoint, without a half surrogate', () => {
  const game = new Game(); game.beginDialogue('greet');
  for (let index = 0; index < 3; index++) lineNext(game);
  assert.equal(game.line.text, '👀'); assert.equal(game.state.revealed, 0);
  game.advance(); assert.equal(game.state.revealed, 1); assert.equal(game.line.text, '👀');
  game.advance(); assert.equal(game.line, undefined); assert.equal(game.state.stage, 'seating');
});

test('Modena source seating follows safe existing paths and never starts removed table prose', () => {
  const game = new Game(); const announced = []; game.onAnnounce = text => announced.push(text);
  play(game, 'greet');
  assert.equal(game.state.player.pose, 'sit'); assert.equal(game.state.companion.pose, 'sit');
  assert.equal(game.scriptPresentation.beers, true);
  assert.equal(announced.filter(text => text.startsWith('Nur:') || text.startsWith('Enrico:')).length, 4);
  game.keyDown('a'); tick(game, 2400); game.keyUp('a');
  assert.equal(game.state.player.pose, 'walk'); assert.equal(game.nav.walkable(game.state.player), true);
});

test('A bounded source pause freezes under Journey and focus loss without catch-up', () => {
  const game = new Game(); play(game, 'greet'); game.beginDialogue('depart');
  for (let index = 0; index < 4; index++) lineNext(game);
  assert.equal(game.line, undefined); assert.equal(game.snapshot().script.currentBeatIndex, 4);
  tick(game, 200); game.openJourney(); tick(game, 20_000); game.closeJourney();
  tick(game, 100); assert.equal(game.line, undefined);
  game.focusLost(); tick(game, 20_000); game.focusGained(); tick(game, 100); assert.equal(game.line, undefined);
  tick(game, 220); assert.equal(game.line.text, 'Però possiamo provarci.');
});

test('Reload after completed greeting restores together staging while departure remains pending', () => {
  const storage = store(); const game = new Game(storage); play(game, 'greet'); game.persist();
  const restored = new Game(storage);
  assert.equal(restored.state.stage, 'together'); assert.equal(restored.memoryUnlocked, true);
  assert.equal(restored.progress.scenes['modena-2019'].completedConversation, false);
  assert.equal(restored.story.enabled(restored, 'exit'), true);
  assert.equal(restored.scriptPresentation.beers, true);
  assert.equal(restored.nav.walkable(restored.state.player), true);
});

test('Old schema6 completion, unknown memories/observations and Best survive new-script playback', () => {
  const data = { version: 6, sceneId: 'modena-2019', visited: ['modena-2019', 'windsor-town'],
    memories: ['modena-evenings', 'future-memory'], activityBests: { climb: 12345 },
    scenes: { 'modena-2019': { completedConversation: true, observations: ['future-observation'] } } };
  const game = new Game(store(data));
  assert.equal(game.story.enabled(game, 'enrico'), true);
  assert.equal(game.snapshot().script.completedSectionIds.length, 0);
  play(game, 'greet');
  assert.equal(game.progress.scenes['modena-2019'].completedConversation, true);
  assert.ok(game.progress.memories.includes('future-memory'));
  assert.ok(game.progress.scenes['modena-2019'].observations.includes('future-observation'));
  assert.equal(game.progress.activityBests.climb, 12345);
});

test('Osaka preserves ordered speech, translator delivery and interleaved care staging', () => {
  const game = new Game(undefined, true); visit(game, 'osaka-sushi'); game.beginDialogue('sushi');
  let guard = 0; while (game.line?.delivery !== 'via translator' && guard++ < 120) {
    if (game.line) lineNext(game); else game.tick(20);
  }
  assert.ok(guard < 120); assert.equal(game.scriptPresentation.phone, true);
  assert.equal(game.scriptPresentation.meal.phase, 'phone-use');
  assert.equal(game.line.speaker, 'Natsumi'); assert.equal(game.line.text, "It's nice that we can meet again every year.");
  lineNext(game); assert.equal(game.line.speaker, 'Nur'); lineNext(game);
  assert.equal(game.activity.care, 6); assert.equal(game.scriptPresentation.phone, false);
  assert.equal(game.scriptPresentation.meal.phase, 'care'); assert.equal(game.line, undefined);
  tick(game, 460);
  assert.equal(game.line.text, 'He also wants sushi.');
});

test('Castle source cues suspend the optional close-up and keep rope/gesture clocks paused under Journey', () => {
  const game = new Game(undefined, true); visit(game, 'castle-top-rope'); game.startActivity();
  const stage = new ActivityStage({}, {}, game);
  assert.equal(stage.activeClimbing, true);
  game.beginDialogue('yingruo'); assert.equal(stage.activeClimbing, false); assert.equal(game.timing.paused, true);
  assert.equal(game.line.text, 'TAKE! TAKE! TAKE!');
  assert.equal(game.supporting.actors.find(actor => actor.id === 'yingruo').expression, 'speaking');
  lineNext(game); assert.equal(game.line, undefined); tick(game, 200);
  const rope = game.supporting.ropes.find(rope => rope.climber === 'yingruo');
  assert.ok(rope.tension > .45);
  game.openJourney(); const frozen = plain(game.snapshot().supporting); tick(game, 10000);
  assert.deepEqual(plain(game.snapshot().supporting), frozen);
  game.closeJourney(); tick(game, 720); assert.equal(game.line.text, 'Trovata.');
  lineNext(game); assert.equal(game.state.mode, 'world'); assert.equal(stage.activeClimbing, true);
  assert.equal(game.timing.elapsedMs, 0);
});

test('A real near-companion approach finishes a safe visible step before Castle beat0, with menu/focus suspension', () => {
  const game = new Game(undefined, true); visit(game, 'castle-top-rope'); play(game, 'yingruo');
  game.navigate({ x: 1130, y: 875 }, 'group');
  for (let step = 0; step < 700 && game.snapshot().script.currentSectionId !== 'flora'; step++) game.tick(20);
  assert.equal(game.snapshot().script.currentSectionId, 'flora');
  assert.equal(game.snapshot().script.currentBeatIndex, 0); assert.equal(game.line, undefined);
  const minimum = 100 * Math.max(actorScale(game.state.player), actorScale(game.state.companion));
  assert.ok(Math.hypot(game.state.player.x - game.state.companion.x, game.state.player.y - game.state.companion.y) < minimum,
    'the fixture reaches the real overlapping entry state');
  game.tick(20); game.openJourney();
  const positions = () => ({ player: { x: game.state.player.x, y: game.state.player.y },
    companion: { x: game.state.companion.x, y: game.state.companion.y } });
  const paused = positions(); tick(game, 10000); assert.deepEqual(positions(), paused);
  assert.equal(game.snapshot().script.currentBeatIndex, 0);
  game.closeJourney(); game.focusLost(); tick(game, 10000); assert.deepEqual(positions(), paused); game.focusGained();
  let previous = positions().companion, largestStep = 0;
  for (let step = 0; step < 400 && !game.line; step++) {
    game.tick(20); const current = positions().companion;
    largestStep = Math.max(largestStep, Math.hypot(current.x - previous.x, current.y - previous.y)); previous = current;
    assert.ok(game.nav.walkable(game.state.player) && game.nav.walkable(game.state.companion));
  }
  assert.ok(largestStep > 0 && largestStep < 6, 'clearance uses continuous walking rather than teleportation');
  assert.equal(game.line.text, "I can't move!");
  assert.ok(Math.hypot(game.state.player.x - game.state.companion.x, game.state.player.y - game.state.companion.y) >= minimum);
  assert.ok(game.snapshot().script.directionLedger.some(direction => direction.sectionId === 'flora' && direction.beatIndex === 0),
    'the first authored direction is executed after the clearance step');
});

test('Flora and Namrata keep distinct source-driven identities and unreferenced roles never borrow a protagonist', () => {
  const game = new Game(undefined, true); visit(game, 'castle-top-rope'); play(game, 'yingruo');
  game.beginDialogue('flora'); assert.equal(game.line.text, "I can't move!");
  const flora = game.snapshot().supporting.actors.find(actor => actor.id === 'flora');
  assert.equal(flora.name, 'Flora');
  assert.equal(flora.referenceStatus, 'provided'); assert.equal(flora.artStatus, 'reference-draft');
  // The supplied reference is known before image generation/registration ends.
  // The working fallback is invisible, never another person's illustration.
  if (flora.asset === null) assert.equal(flora.visible, false);
  else { assert.equal(flora.asset, 'supportingFlora'); assert.equal(flora.visible, true); }
  const belayer = game.snapshot().supporting.actors.find(actor => actor.id === 'yingruo-belayer');
  assert.equal(belayer.referenceStatus, 'pending'); assert.equal(belayer.visible, false); assert.equal(belayer.asset, null);
  lineNext(game); assert.equal(game.line.text, 'Just stand up!');
  assert.equal(game.supporting.actors.find(actor => actor.id === 'namrata').pose, 'belaying');
  assert.equal(game.supporting.actors.find(actor => actor.id === 'namrata').expression, 'speaking');
  settleActive(game); assert.ok(game.progress.memories.includes('castle-evenings'));
});

test('Turin dinner moves the carbonara off heat on Friso speech and restores normal exploration after the section', () => {
  const game = new Game(undefined, true); visit(game, 'turin-apartment'); game.beginDialogue('dinner');
  assert.equal(game.line, undefined); assert.equal(game.supporting.stove, 'stirring');
  tick(game, 1320);
  assert.equal(game.line.speaker, 'Friso'); assert.equal(game.line.text, "Don't cook the eggs!");
  assert.equal(game.supporting.tableSeated, true); assert.equal(game.supporting.stove, 'off-heat');
  assert.equal(game.snapshot().supporting.protagonists.length, 2);
  const ids = game.supporting.actors.map(actor => actor.id);
  assert.ok(ids.includes('friso') && ids.includes('graduate-1') && ids.includes('graduate-3'));
  assert.equal(game.snapshot().supporting.actors.find(actor => actor.id === 'friso').artStatus, 'placeholder');
  settleActive(game); assert.equal(game.supporting.tableSeated, false); assert.equal(game.state.player.id, 'nur');
  game.beginDialogue('visit'); assert.equal(game.line, undefined); tick(game, 460);
  assert.ok(game.scriptPresentation.bagsProgress > .4 && game.scriptPresentation.bagsProgress < .7);
  tick(game, 460); assert.equal(game.line.text, 'Comunque resto solo qualche giorno.');
  assert.equal(game.scriptPresentation.bagsProgress, 1); assert.equal(game.supporting.bagsProgress, 1);
});

test('Amsterdam photograph is the final interactive placement and alone finishes the final source section', () => {
  const game = new Game(undefined, true); visit(game, 'amsterdam-apartment'); play(game, 'unpack');
  game.beginDialogue('last-box');
  for (let step = 0; step < 2500 && game.scriptAction?.kind !== 'place-photo'; step++) {
    if (game.line) lineNext(game); else if (game.scriptAction) game.advance(); else game.tick(20);
  }
  assert.equal(game.scriptAction.kind, 'place-photo'); assert.equal(game.scriptPresentation.keepsakes, 3);
  assert.equal(game.scriptPresentation.photo, false); assert.ok(!game.progress.memories.includes('amsterdam-home-memory'));
  game.advance(); assert.equal(game.scriptPresentation.placement.phase, 'approach');
  assert.equal(game.scriptPresentation.placement.actor, 'enrico');
  tick(game, 100); game.openJourney(); const frozen = plain(game.snapshot().scriptPresentation);
  const player = { x: game.state.player.x, y: game.state.player.y }, companion = { x: game.state.companion.x, y: game.state.companion.y };
  tick(game, 10000); assert.deepEqual(plain(game.snapshot().scriptPresentation), frozen);
  assert.deepEqual({ x: game.state.player.x, y: game.state.player.y }, player);
  assert.deepEqual({ x: game.state.companion.x, y: game.state.companion.y }, companion);
  game.closeJourney(); settleActive(game);
  assert.equal(game.scriptPresentation.photo, true); assert.equal(game.scriptPresentation.placement.phase, 'idle');
  assert.ok(game.progress.memories.includes('amsterdam-home-memory'));
  assert.ok(game.progress.scenes['amsterdam-apartment'].scriptSections.includes('last-box'));
});

test('Every unpacking object stays on its measured complete-pose palm before a short table release', () => {
  const game = new Game(undefined, true); visit(game, 'amsterdam-apartment');
  const seen = new Set();
  for (const section of ['unpack', 'last-box']) {
    game.beginDialogue(section);
    for (let step = 0; step < 3000 && game.snapshot().script.currentSectionId; step++) {
      const placement = game.snapshot().scriptPresentation.placement;
      if (placement.phase === 'placing') {
        assert.equal(placement.pose.active, true);
        assert.ok(game.nav.walkable(placement.pose.feet));
        if (placement.elapsedMs < placement.durationMs * .65)
          assert.deepEqual(plain(placement.from), plain(placement.pose.hand));
        if (placement.elapsedMs >= placement.durationMs * .5) {
          assert.ok(Math.hypot(placement.from.x - placement.to.x, placement.from.y - placement.to.y) <= 50,
            `${placement.kind}/${placement.index}: release must stay near the registered palm`);
          seen.add(`${placement.kind}/${placement.index}`);
        }
      }
      if (game.line) lineNext(game); else if (game.scriptAction) game.advance(); else game.tick(20);
    }
  }
  assert.equal(seen.size, 4);
  assert.ok(Math.hypot(game.state.player.x - game.state.companion.x, game.state.player.y - game.state.companion.y) > 160);
});

test('Authored wasp acceleration stays visible after a long read and replaces unfinished timing', () => {
  const game = new Game(undefined, true); visit(game, 'toya-lake'); game.startActivity('canoe');
  assert.ok(game.timing); game.beginDialogue('view'); assert.equal(game.timing, null);
  tick(game, 20_000); assert.equal(game.activity.beeTriggered, false);
  lineNext(game); assert.equal(game.line.text, 'VESPA!'); assert.equal(game.activity.beeTriggered, true);
  while (game.line.text !== 'STO REMANDO!') lineNext(game);
  const before = { x: game.state.player.x, y: game.state.player.y };
  lineNext(game); assert.equal(game.line, undefined); tick(game, 1200);
  assert.ok(Math.hypot(game.state.player.x - before.x, game.state.player.y - before.y) > 10);
  assert.equal(game.scriptPresentation.scriptedPaddling, false); assert.equal(game.state.player.moving, false);
  assert.equal(game.timing, null); assert.equal(game.progress.activityBests?.canoe, undefined);
});

test('Tenerife exact introduction enters the existing optional Nur surf activity', () => {
  const game = new Game(undefined, true); visit(game, 'tenerife-coast');
  const spoken = play(game, 'water-intro'); assert.equal(spoken.length, 4);
  assert.equal(game.coast.phase, 'surf'); assert.equal(game.state.player.id, 'nur');
  assert.equal(game.timing.settings.kind, 'surf'); assert.equal(game.timing.phase, 'practice');
  game.activityAction('exit'); assert.equal(game.coast.phase, 'beach'); assert.equal(game.timing, null);
});

test('Tenerife Remember opens its existing memory even after the source section already awarded it', () => {
  const game = new Game(undefined, true); visit(game, 'tenerife-coast'); play(game, 'water-intro');
  const before = [...game.progress.memories]; assert.ok(before.includes('tenerife-sea-memory'));
  game.activate('sea-memory'); assert.equal(game.state.mode, 'journey');
  assert.equal(game.content.memories[game.journey.memoryIndex].id, 'tenerife-sea-memory');
  assert.deepEqual(plain(game.progress.memories), plain(before));
  game.closeJourney(); assert.equal(game.state.mode, 'world'); assert.equal(game.coast.phase, 'surf');
});

test('Amsterdam placements use existing E input, three unnamed keepsakes and the open final-message gap', () => {
  const game = new Game(undefined, true); visit(game, 'amsterdam-apartment');
  play(game, 'unpack'); assert.equal(game.scriptPresentation.keepsakes, 2); assert.equal(game.scriptPresentation.photo, false);
  const lines = play(game, 'last-box'); assert.equal(lines.length, 4);
  assert.equal(game.scriptPresentation.keepsakes, 3); assert.equal(game.scriptPresentation.photo, true);
  const last = game.snapshot().script.directionLedger.at(-1);
  assert.equal(last.text, '[Final personal message — to be written separately.]'); assert.equal(last.status, 'preserved-gap');
  assert.equal(lines.some(line => line.text.includes('Final personal message')), false);
});

test('Read-only script diagnostics cannot mutate live beats, hit targets or direction records', () => {
  const game = new Game(); game.beginDialogue('greet'); const view = game.snapshot().script;
  const original = game.line.text, x = game.location.interactions[0].hit.x;
  view.currentLine.text = 'changed'; view.sections[0].interactions[0].hit.x = -999; view.directionLedger[0].text = 'changed';
  assert.equal(game.line.text, original); assert.equal(game.location.interactions[0].hit.x, x);
  assert.equal(game.snapshot().script.directionLedger[0].text, game.content.script.sections[0].beats[0].text);
});

fs.mkdirSync('tests/results/script-integration', { recursive: true });
fs.writeFileSync('tests/results/script-integration/playback-report.json', JSON.stringify({ total: results.length,
  passed: results.filter(result => result.pass).length, results }, null, 2));
if (results.some(result => !result.pass)) process.exitCode = 1;
