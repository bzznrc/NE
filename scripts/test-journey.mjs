import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { bundle } from './build-portable.mjs';
import { imageInfo } from './image-info.mjs';
import { finishSection } from './test-story-helpers.mjs';

const { journeyStops, journeyUnlocked, journeyStop } = vm.runInNewContext(bundle('src/content/journey.ts'));
const { Game } = vm.runInNewContext(bundle('src/core/Game.ts'));
const { setUiViewport, uiSize, uiFont, uiLines, interfaceTokens } = vm.runInNewContext(bundle('src/ui/tokens.ts'));
const { Interface, JOURNEY_UI, LIVE_UI, journeyRows, clampJourneyScroll, interactionAt, interactionMarkerKind,
  visibleInteractions, TRAVEL_MARKERS, ACTION_ROW } = vm.runInNewContext(bundle('src/ui/Interface.ts'));
const { InputController } = vm.runInNewContext(bundle('src/input/InputController.ts'));
const { ActivityStage } = vm.runInNewContext(bundle('src/render/ActivityStage.ts'));
const { activityActionAt } = vm.runInNewContext(bundle('src/ui/ActivityInterface.ts'));
const { sceneList, assets } = vm.runInNewContext(bundle('src/content/scenes.ts'));
const { drawPassage } = vm.runInNewContext(bundle('src/render/NarrativeStage.ts'));
const expectedRoute = ['modena-2019','windsor-town','windsor-long-walk','turin-square','turin-apartment',
  'wembley-olympic-way','vonder-apartment','vonder-common','castle-garden','castle-top-rope',
  'tokyo-night','vonder-apartment','osaka-sushi','toya-lake','toya-farm','tenerife-coast','amsterdam-canal','amsterdam-apartment'];
const results = [];
function test(name, run) {
  try { run(); results.push({ name, pass: true }); console.log('PASS', name); }
  catch (error) { results.push({ name, pass: false, error: String(error) }); console.error('FAIL', name, error); }
}
function settle(game) { for (let frame = 0; frame < 40; frame++) game.tick(40); }
function visit(game, id, index) { game.travel(id, index); settle(game); assert.equal(game.location.id, id); }
function settleRoute(game) {
  settle(game);
  for (let frame = 0; game.interlude && frame < 1600; frame++) { game.tick(20); if (game.line) game.advance(); }
  settle(game);
}
const copy = value => JSON.parse(JSON.stringify(value));
function context() {
  const stack = [];
  return { arcs: [], labels: [], strokes: [], surfaces: [], images: [], fills: 0, globalAlpha: 1, font: '', fillStyle: '',
    save() { stack.push({ alpha: this.globalAlpha, fill: this.fillStyle, font: this.font }); },
    restore() { const state = stack.pop(); this.globalAlpha = state.alpha; this.fillStyle = state.fill; this.font = state.font; },
    beginPath() {}, quadraticCurveTo() {}, rect() {}, clip() {}, fillRect() {}, translate() {}, scale() {}, moveTo() {}, lineTo() {},
    stroke() { this.strokes.push({ color: this.strokeStyle, width: this.lineWidth }); },
    roundRect(x, y, w, h, radius) { this.surfaces.push({ x, y, w, h, radius }); },
    createLinearGradient() { return { addColorStop() {} }; },
    arc(x, y, radius) { this.arcs.push({ x, y, radius }); }, fill() { this.fills++; },
    fillText(text, x, y) { this.labels.push({ text, x, y, color: this.fillStyle }); },
    drawImage(...args) { this.images.push(args); },
    measureText(text) { return { width: parseFloat(this.font) * text.length / 2 }; },
  };
}

test('V4 flow keeps 17 settings with Vonder after Hanoi and Tenerife after Japan', () => {
  assert.deepEqual(copy(journeyStops.map(stop => stop.sceneId)), expectedRoute);
  assert.deepEqual([...new Set(journeyStops.map(stop => stop.sceneId))].sort(), [...sceneList.map(scene => scene.location.id)].sort());
  for (const [index, stop] of journeyStops.entries()) {
    assert.equal(stop.previous, expectedRoute[index - 1]);
    assert.equal(stop.next, expectedRoute[index + 1]);
    assert.equal(stop.optional, undefined);
  }
});

test('All known places are available without pictures, source completion, activities or Test mode', () => {
  for (const progress of [{}, { memories: [], visited: [], scenes: {} },
    { memories: ['legacy-picture-id'], scenes: { 'modena-2019': { completedConversation: false } } }]) {
    for (const stop of journeyStops) assert.equal(journeyUnlocked(stop.sceneId, progress, false), true);
  }
  assert.equal(journeyUnlocked('missing'), false);
});

test('Every setting renders exactly two fixed arrows, with disabled boundaries and no stacks', () => {
  const game = new Game();
  for (const [index, id] of expectedRoute.entries()) {
    visit(game, id, journeyStops[index].flowIndex);
    const actions = visibleInteractions(game);
    const arrows = actions.filter(action => action.action === 'travel');
    assert.equal(arrows.length, 2, id);
    assert.deepEqual(copy(arrows.map(action => action.id)), ['@previous', '@next']);
    assert.deepEqual(copy(arrows.map(action => action.marker)), [
      { x: TRAVEL_MARKERS.left, y: TRAVEL_MARKERS.y }, { x: TRAVEL_MARKERS.right, y: TRAVEL_MARKERS.y }]);
    assert.deepEqual(copy(arrows.map(action => action.target ?? null)), [expectedRoute[index - 1] ?? null, expectedRoute[index + 1] ?? null]);
    assert.deepEqual(copy(arrows.map(action => action.enabled)), [index > 0, index > 0 && index < expectedRoute.length - 1]);
    const c = context(); new Interface(c, {}, game).markers();
    assert.deepEqual(c.strokes.map(stroke => stroke.color), Array.from(arrows, arrow => arrow.enabled ? interfaceTokens.ink : interfaceTokens.disabled), id);
    for (const action of actions) assert.equal(interactionAt(game, action.marker)?.id, action.id, id + '/' + action.id);
  }
});

test('Disabled arrows consume their pointer hit without walking, travelling or wrapping', () => {
  const game = new Game();
  for (const [scene, arrow] of [['modena-2019', '@previous'], ['amsterdam-apartment', '@next']]) {
    visit(game, scene);finishSection(game);
    const action = visibleInteractions(game).find(action => action.id === arrow);
    const before = copy(game.state.player);
    assert.equal(action.enabled, false);
    InputController.prototype.click.call({ game }, action.marker);
    settle(game);
    assert.equal(game.location.id, scene); assert.equal(game.isTransitioning, false);
    assert.deepEqual(copy(game.state.player), before);
  }
});

test('Actual arrow pointer dispatch traverses the complete route both ways in ordinary play', () => {
  const game = new Game();
  const legacy = JSON.stringify(game.progress.memories);
  const exits = new Map([
    ['windsor-town', 'windsor-drinks'], ['wembley-olympic-way', 'wembley-stadium'],
    ['vonder-apartment', 'vonder-kitchen'], ['castle-top-rope', 'castle-friends'],
  ]);
  finishSection(game);
  for (const id of expectedRoute.slice(1)) {
    const arrow = visibleInteractions(game).find(action => action.id === '@next');
    const expected = game.scriptSectionAvailable('barilla') ? undefined : exits.get(game.location.id);
    InputController.prototype.click.call({ game }, arrow.marker);
    assert.equal(game.scriptPresentation.photo?.id, expected, 'closing image before ' + id);
    if (game.state.sequence === 'depart' || game.state.sequence === 'party-photo') {
      InputController.prototype.click.call({ game }, arrow.marker);
      assert.equal(game.isTransitioning, false);
      finishSection(game);
    } else if (game.scriptPresentation.photo) finishSection(game);
    settleRoute(game);
    assert.equal(game.location.id, id); assert.equal(game.reviewMode, false);
  }
  for (const id of expectedRoute.slice(0, -1).reverse()) {
    const arrow = visibleInteractions(game).find(action => action.id === '@previous');
    InputController.prototype.click.call({ game }, arrow.marker);
    assert.equal(game.scriptPresentation.photo, undefined);
    settleRoute(game); assert.equal(game.location.id, id);
  }
  assert.equal(JSON.stringify(game.progress.memories), legacy);
});

test('Each illustrated memory is centred and uncropped with the Osaka year below the image', () => {
  for (const [id, file] of Object.entries(assets)) {
    if (!file.startsWith('assets/memories/')) continue;
    const image = imageInfo('public/' + file), c = context();
    const year = id.startsWith('osaka-') ? id.slice(-4) : undefined;
    drawPassage(c, { [id]: image }, { scriptPresentation: { photo: { id, year } } });
    assert.equal(c.images.length, 1, id);
    assert.equal(c.images[0].length, 5, 'full source rectangle for ' + id);
    const [, x, y, w, h] = c.images[0];
    assert.ok(x > 0 && y > 0 && x + w < 1672 && y + h < 941, id);
    assert.ok(x + w <= LIVE_UI.music.x || y >= LIVE_UI.music.y + LIVE_UI.music.h, 'clear of music control: ' + id);
    assert.ok(Math.abs(w / h - image.width / image.height) < 1e-8, id);
    assert.equal(x + w / 2, 836, id);
    assert.deepEqual(c.labels.map(label => label.text), year ? [year] : []);
    if (year) assert.ok(c.labels[0].y > y + h && c.labels[0].y < 941);
    else assert.equal(y + h / 2, 470.5, id);
  }
});

test('Windsor holds each memory for one input, pauses and continues on the exact image', () => {
  const data = new Map();
  const store = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  const game = new Game(store);
  visit(game, 'windsor-town'); finishSection(game);
  assert.equal(game.scriptPresentation.photo, undefined);
  assert.ok(game.activeInteractions.some(action => action.id === 'my-door'));
  game.activate('@next');
  assert.equal(game.scriptPresentation.photo?.id, 'windsor-drinks');
  const initial = copy(game.scriptPresentation.photo);
  assert.equal(initial.index, 0);
  assert.equal(visibleInteractions(game).length, 0); assert.equal(game.line, undefined);
  game.openJourney(); settle(game); game.closeJourney();
  game.focusLost(); settle(game); game.focusGained();
  assert.deepEqual(copy(game.scriptPresentation.photo), initial);
  game.keyDown('e'); game.keyUp('e'); // input during the first dissolve
  for (let i = 0; i < 5; i++) settle(game);
  assert.equal(game.scriptPresentation.photo.id, 'windsor-drinks');
  game.keyDown('e');
  InputController.prototype.click.call({ game }, { x: 836, y: 460 }); // rapid duplicate
  settle(game); game.keyDown('e', true); game.keyUp('e'); settle(game);
  assert.equal(game.scriptPresentation.photo.id, 'windsor-call');
  assert.equal(game.scriptPresentation.photo.index, 1);
  game.persist();
  const resumed = new Game(store, false, 'title');
  resumed.continueGame(); settle(resumed);
  assert.equal(resumed.scriptPresentation.photo.id, 'windsor-call');
  InputController.prototype.click.call({ game: resumed }, { x: 836, y: 460 });
  settle(resumed);
  assert.equal(resumed.location.id, 'windsor-long-walk');
  assert.equal(resumed.scriptPresentation.photo, undefined);
  assert.equal(resumed.progress.currentVisit.photo, undefined);
  resumed.activate('@previous'); settle(resumed);
  assert.equal(resumed.location.id, 'windsor-town'); assert.equal(resumed.scriptPresentation.photo, undefined);
  resumed.activate('@next'); assert.equal(resumed.scriptPresentation.photo.id, 'windsor-drinks');
  resumed.openJourney(); resumed.selectJourneyScene('tokyo-night'); resumed.visitJourneyScene(); settle(resumed);
  assert.equal(resumed.location.id, 'tokyo-night'); assert.equal(resumed.scriptPresentation.photo, undefined);
  assert.deepEqual(copy(resumed.progress.memories), []);
});

test('Edge arrows interrupt entry dialogue without completing it, and returning retries the same source',()=>{
  const game=new Game();visit(game,'windsor-long-walk');
  assert.equal(game.state.mode,'dialogue');assert.equal(game.snapshot().script.currentSectionId,'running');
  const arrows=visibleInteractions(game);assert.deepEqual(copy(arrows.map(action=>action.id)),['@previous','@next']);
  const c=context();new Interface(c,{},game).markers();assert.equal(c.strokes.length,2);assert.equal(c.labels.length,0);
  const sectionState=()=>game.progress.scenes['windsor-long-walk']?.scriptSections??[];
  assert.ok(!sectionState().includes('running'));
  InputController.prototype.click.call({game},arrows.find(action=>action.id==='@next').marker);settleRoute(game);
  assert.equal(game.location.id,'turin-square');assert.ok(!sectionState().includes('running'));
  InputController.prototype.click.call({game},visibleInteractions(game).find(action=>action.id==='@previous').marker);settleRoute(game);
  assert.equal(game.location.id,'windsor-long-walk');assert.equal(game.state.mode,'dialogue');
  assert.equal(game.snapshot().script.currentSectionId,'running');assert.ok(!sectionState().includes('running'));
  finishSection(game);assert.ok(sectionState().includes('running'));
});

test('Each outcome has one live target in the centered row or at a party guest', () => {
  const audit = [];
  for (const scene of sceneList) {
    for (let prefix = 0; prefix <= scene.script.sections.length; prefix++) {
      const fixture={version:6,sceneId:scene.location.id,memories:[],visited:[],scenes:{[scene.location.id]:{
        completedConversation:prefix===scene.script.sections.length,observations:[],scriptSections:scene.script.sections.slice(0,prefix).map(section=>section.id)}}};
      const game = new Game({getItem:key=>key==='ne.v06'?JSON.stringify(fixture):null,setItem(){}});visit(game,scene.location.id);
      const ordinary = visibleInteractions(game).filter(action => action.action !== 'travel');
      assert.equal(new Set(ordinary.map(action => action.sequence ?? action.id)).size, ordinary.length);
      const expected = new Set((game.state.mode==='world'?game.activeInteractions:[]).filter(action => action.action !== 'travel').map(action => action.sequence ?? action.id));
      assert.deepEqual([...new Set(ordinary.map(action => action.sequence ?? action.id))].sort(), [...expected].sort(),
        scene.location.id + ': every distinct enabled outcome has a visible choice');
      const chats = ordinary.filter(action => action.markerKind === 'chat');
      const row = ordinary.filter(action => action.markerKind !== 'chat');
      if (row.length) {
        const first = row[0].hit, last = row.at(-1).hit;
        assert.equal((first.x + last.x + last.w) / 2, ACTION_ROW.centerX, 'the group stays horizontally centered');
      }
      for (const action of ordinary) {
        const original = game.activeInteractions.find(candidate => candidate.id === action.id);
        assert.ok(original && original.action !== 'travel');
        assert.deepEqual(copy(action.position), copy(original.position), 'choosing still uses the authored world approach');
        if (action.markerKind === 'chat') {
          assert.equal(scene.location.id, 'vonder-common');
          assert.deepEqual(copy(action.marker), copy(original.marker));
          assert.equal(interactionAt(game, action.marker)?.id, action.id);
          assert.equal(interactionAt(game, { x: ACTION_ROW.centerX, y: ACTION_ROW.y + 20 }), undefined);
          assert.ok(action.label && action.hit.w >= 60 && action.hit.h >= 60);
          continue;
        }
        assert.equal(action.hit.y, ACTION_ROW.y);
        assert.equal(action.hit.h, ACTION_ROW.height);
        assert.ok(action.label.length > 0);
        assert.equal(interactionAt(game, action.marker)?.id, action.id);
        assert.equal(interactionAt(game, { x: action.hit.x + 8, y: action.hit.y + 8 })?.id, action.id,
          'the full visible button is clickable');
        if (original.marker && original.marker.y < ACTION_ROW.y) {
          assert.equal(interactionAt(game, original.marker)?.id === action.id, false, 'no hit remains at the old dot');
        }
      }
      const c=context();new Interface(c,{},game).markers();
      assert.deepEqual(c.labels.map(label=>label.text),copy(row.map(action=>action.label)),'one visible label per row button');
      assert.equal(c.strokes.length,game.scriptPresentation.photo ? 0 : 2+chats.length,
        'the two arrows and speech bubbles stay off the cinematic image');
      assert.ok(c.surfaces.every(surface=>surface.radius===interfaceTokens.radius),'all button backgrounds share a corner radius');
      for (let a = 0; a < ordinary.length; a++) for (let b = a + 1; b < ordinary.length; b++) {
        const one = ordinary[a], two = ordinary[b];
        assert.ok(one.hit.x + one.hit.w < two.hit.x, scene.location.id + ': separate button targets');
      }
      audit.push({ scene: scene.location.id, completedSectionPrefix: prefix,
        points: ordinary.map(action => ({ id: action.id, sequence: action.sequence, marker: action.marker })) });
    }
  }
  fs.mkdirSync('tests/results', { recursive: true });
  fs.writeFileSync('tests/results/interaction-choice-audit.json', JSON.stringify(audit, null, 2));
});

test('Completed saves offer the same choices as fresh arrivals at all 18 route stops', () => {
  const completedActions = ['activity:climb', 'activity:platformer', 'activity:canoe', 'activity:surf', 'activity:windsurf'];
  const savedScenes = Object.fromEntries(sceneList.map(scene => [scene.location.id, {
    completedConversation: true, observations: ['legacy-observation'],
    scriptSections: scene.script.sections.map(section => section.id),
    completedActions: [...completedActions, ...scene.script.sections.map(section => `repeat:${section.id}`)],
  }]));
  const fixture = JSON.stringify({ version: 6, sceneId: 'amsterdam-apartment',
    memories: ['legacy-memory'], visited: expectedRoute, scenes: savedScenes });
  const fresh = new Game(), saved = new Game({ getItem: key => key === 'ne.v06' ? fixture : null, setItem() {} });
  for (const stop of journeyStops) {
    for (const game of [fresh, saved]) {
      visit(game, stop.sceneId, stop.flowIndex);
      if (game.state.mode === 'dialogue') finishSection(game);
    }
    const choices = game => visibleInteractions(game).filter(item => item.action !== 'travel').map(item => item.id);
    assert.deepEqual(choices(saved), choices(fresh), `${stop.sceneId}/${stop.flowIndex} keeps its full choice row`);
    assert.deepEqual(copy(saved.progress.scenes[stop.sceneId].scriptSections), copy(savedScenes[stop.sceneId].scriptSections));
    assert.deepEqual(copy(saved.progress.scenes[stop.sceneId].completedActions), copy(savedScenes[stop.sceneId].completedActions));
  }
});

test('Route arrows remain available during an optional activity and leave it safely', () => {
  const game = new Game(); visit(game, 'castle-top-rope');finishSection(game);game.activate('climb');
  assert.equal(game.climbElapsedMs,0);
  const actions = visibleInteractions(game); assert.equal(actions.length, 2);
  InputController.prototype.click.call({ game }, actions.find(action => action.id === '@next').marker);
  assert.equal(game.scriptPresentation.photo.id, 'castle-friends');
  assert.equal(game.climbElapsedMs, null);
  finishSection(game);
  settle(game); assert.equal(game.location.id, 'tokyo-night'); assert.equal(game.climbElapsedMs, null);
});

test('Journey is a places-only roster with Go/Resume, Close and the quiet Test control', () => {
  const game = new Game(); game.openJourney();
  assert.deepEqual(Object.keys(JOURNEY_UI).sort(), ['close', 'roster', 'test', 'visit']);
  assert.equal(game.journey.memoryIndex, undefined); assert.equal(game.journey.memoryScrollY, undefined);
  let c = context(); new Interface(c, {}, game).journey();
  let labels = c.labels.map(label => label.text);
  assert.ok(labels.includes('Journey') && labels.includes('Resume') && labels.includes('Close') && labels.includes('Test off'));
  assert.equal(c.images.length, 0, 'no photograph gallery or thumbnail collection');
  assert.ok(!labels.some(label => /\d+\/\d+|Still to discover|Remember|Illustration|Not yet|Optional/.test(label)));
  game.selectJourneyScene('amsterdam-apartment'); c = context(); new Interface(c, {}, game).journey();
  labels = c.labels.map(label => label.text); assert.ok(labels.includes('Go'));
});

test('Place selection clamps, roster scrolls, and M opens the same places-only Journey', () => {
  const game = new Game(); game.keyDown('m'); assert.equal(game.state.mode, 'journey');
  game.journeyMove(100); assert.equal(game.journey.selectedSceneId, 'amsterdam-apartment');
  game.journeyMove(-100); assert.equal(game.journey.selectedSceneId, 'modena-2019');
  game.keyDown('pagedown'); assert.equal(game.journey.selectedSceneId, expectedRoute[5]);
  game.keyDown('pageup'); assert.equal(game.journey.selectedSceneId, expectedRoute[0]);
  assert.equal(journeyRows(0).length, 18);
  assert.equal(clampJourneyScroll(-100), 0); assert.ok(clampJourneyScroll(100000) > 0);
});

test('The session Test control changes no saved legacy IDs or ordinary route access', () => {
  const game = new Game(); const before = JSON.stringify(game.progress);
  game.openJourney(); game.keyDown('t'); assert.equal(game.reviewMode, true);
  game.keyDown('t'); assert.equal(game.reviewMode, false);
  assert.equal(JSON.stringify(game.progress), before);
  for (const stop of journeyStops) assert.equal(journeyUnlocked(stop.sceneId, game.progress, false), true);
  assert.equal(new Game().reviewMode, false);
});

test('Responsive type and wrapping use the same measured font', () => {
  setUiViewport(1672); assert.equal(uiSize(23), 23);
  setUiViewport(960); assert.ok(uiSize(23) * 960 / 1672 >= 16);
  const c = context(), rows = uiLines(c, 'A small readable place title', 180, 23);
  assert.equal(rows.join(' '), 'A small readable place title');
  c.font = uiFont(23);
  assert.ok(rows.every(row => c.measureText(row).width <= 180));
  setUiViewport(1672);
});

test('Authored activity markers are the only room start controls; active games keep their own controls', () => {
  for (const scene of ['castle-top-rope', 'toya-lake']) {
    const game = new Game(); visit(game, scene);finishSection(game);
    const c = context(); new ActivityStage(c, {}, game).hud();
    assert.equal(c.labels.length,0);assert.equal(c.arcs.length,0,'no duplicate startup HUD dot');
    assert.equal(activityActionAt(game,{x:836,y:830}),null,'no invisible retired startup HUD hit');
    const activities=visibleInteractions(game).filter(action=>interactionMarkerKind(game,action)==='activity');assert.equal(activities.length,1,scene);
    const marker=activities[0];assert.equal(interactionMarkerKind(game,marker),'activity');
    const labels=context();new Interface(labels,{},game).markers();assert.equal(labels.labels.filter(label=>label.text===marker.label).length,1);
    assert.equal(labels.arcs.length, 0, 'activity choices use an inset glow without drawing a ring or dot');
    InputController.prototype.click.call({game},marker.marker);
    const playing=()=>game.climbElapsedMs!==null || !!game.scriptPresentation.canoe;
    for(let frame=0;!playing()&&frame<1000;frame++) game.tick(20);
    assert.ok(playing(),scene+': the choice starts in the scene');
    assert.equal(game.platformer,null);
    assert.equal(activityActionAt(game,{x:836,y:830}),null);
  }
});

test('Vonder gaming and Barilla are separate selectable visits to the same map', () => {
  const game = new Game(), stops = journeyStops.filter(stop => stop.sceneId === 'vonder-apartment');
  visit(game, stops[0].sceneId, stops[0].flowIndex);
  assert.equal(game.scriptSectionAvailable('games'), true); assert.equal(game.scriptSectionAvailable('barilla'), false);
  game.openJourney(); game.selectJourneyScene(stops[1].sceneId, stops[1].flowIndex); game.visitJourneyScene(); settle(game);
  assert.equal(game.location.id, 'vonder-apartment'); assert.equal(game.flowIndex, stops[1].flowIndex);
  assert.equal(game.scriptSectionAvailable('games'), false); assert.equal(game.scriptSectionAvailable('barilla'), true);
  assert.equal(game.routeStop.previous, 'tokyo-night'); assert.equal(game.routeStop.next, 'osaka-sushi');
});

test('Uniqlo plays on black between Tenerife and Amsterdam without sports or new setting IDs', () => {
  const game = new Game(); visit(game, 'tenerife-coast'); game.activate('@next');
  assert.equal(game.interlude?.source.id, 'uniqlo-call'); assert.equal(game.location.id, 'tenerife-coast');
  const lines = [];
  for (let step = 0; game.interlude && step < 1000; step++) {
    if (game.line) { lines.push([game.line.speaker, game.line.text]); game.advance(); game.advance(); }
    else game.tick(20);
  }
  settle(game);
  assert.deepEqual(lines, [['Nur', 'Enrico...'], ['Nur', 'Uniqlo...'], ['Nur', 'MI HANNO PRESAAAHHH!'], ['Enrico', 'DAAAJEEE!']]);
  assert.equal(game.location.id, 'amsterdam-canal'); assert.ok(game.progress.completedInterludes.includes('uniqlo-call'));
  assert.equal(game.progress.visited.includes('uniqlo-call'), false); assert.deepEqual([...game.progress.memories], []);
});

test('Journey and focus pause the call and restore its current line', () => {
  const game = new Game(); visit(game, 'tenerife-coast'); game.activate('@next'); game.tick(100);
  const before = JSON.stringify(game.interlude.snapshot()); game.openJourney(); settle(game);
  assert.equal(JSON.stringify(game.interlude.snapshot()), before); game.closeJourney();
  game.focusLost(); settle(game); assert.equal(JSON.stringify(game.interlude.snapshot()), before);
  game.focusGained(); game.tick(100); assert.notEqual(JSON.stringify(game.interlude.snapshot()), before);
});

test('Optional schema6 route and interlude fields survive saves without deleting unknown IDs', () => {
  const values = new Map(), storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  let game = new Game(storage); const revisit = journeyStops.find(stop => stop.visit);
  visit(game, revisit.sceneId, revisit.flowIndex); game.progress.memories.push('unknown-legacy-memory'); game.persist();
  game = new Game(storage);assert.equal(game.location.id,'modena-2019');assert.equal(game.progress.storyFlowIndex,revisit.flowIndex);
  visit(game,revisit.sceneId,revisit.flowIndex);assert.equal(game.flowIndex, revisit.flowIndex); assert.equal(game.scriptSectionAvailable('barilla'), true);
  visit(game, 'tenerife-coast'); game.activate('@next');
  game = new Game(storage);assert.equal(game.location.id,'modena-2019');assert.equal(game.interlude,null);
  visit(game,'tenerife-coast');game.activate('@next');assert.equal(game.interlude.source.id, 'uniqlo-call');
  assert.deepEqual([...game.progress.memories], ['unknown-legacy-memory']); assert.equal(game.progress.version, 6);
});

fs.mkdirSync('tests/results', { recursive: true });
fs.writeFileSync('tests/results/journey-report.json', JSON.stringify({
  total: results.length, passed: results.filter(result => result.pass).length, results,
}, null, 2));
if (results.some(result => !result.pass)) process.exitCode = 1;
