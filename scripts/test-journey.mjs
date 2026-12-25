import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { bundle } from './build-portable.mjs';
import { imageInfo } from './image-info.mjs';
import { finishSection } from './test-story-helpers.mjs';

const { journeyStops } = vm.runInNewContext(bundle('src/content/journey.ts'));
const { Game } = vm.runInNewContext(bundle('src/core/Game.ts'));
const { setUiViewport, uiSize, uiFont, uiLines, interfaceTokens } = vm.runInNewContext(bundle('src/ui/tokens.ts'));
const uiBundle = bundle('src/ui/Interface.ts');
const { Interface, LIVE_UI, interactionAt,
  visibleInteractions, TRAVEL_MARKERS } = vm.runInNewContext(uiBundle);
const { Interface: TouchInterface, LIVE_UI: touchControls, interactionAt: touchAt } = vm.runInNewContext(uiBundle, { matchMedia: () => ({ matches: true }) });
const { InputController } = vm.runInNewContext(bundle('src/input/InputController.ts'));
const { ActivityStage } = vm.runInNewContext(bundle('src/render/ActivityStage.ts'));
const { activityActionAt } = vm.runInNewContext(bundle('src/ui/ActivityInterface.ts'));
const { sceneList, assets } = vm.runInNewContext(bundle('src/content/scenes.ts'));
const narration = bundle('src/render/NarrativeStage.ts');
const { drawPassage } = vm.runInNewContext(narration);
const { drawPassage: drawTouchPassage } = vm.runInNewContext(narration, { matchMedia: () => ({ matches: true }) });
const expectedRoute = ['modena-2019','windsor-town','windsor-long-walk','turin-square','turin-apartment',
  'wembley-olympic-way','vonder-apartment','vonder-common','tokyo-night','castle-garden','castle-top-rope',
  'vonder-apartment','osaka-sushi','toya-lake','toya-farm','tenerife-coast','amsterdam-canal','amsterdam-apartment'];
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
    createRadialGradient() { return { addColorStop() {} }; },
    arc(x, y, radius) { this.arcs.push({ x, y, radius }); }, fill() { this.fills++; },
    fillText(text, x, y) { this.labels.push({ text, x, y, color: this.fillStyle }); },
    drawImage(...args) { this.images.push(args); },
    measureText(text) { return { width: parseFloat(this.font) * text.length / 2 }; },
  };
}

test('V4 flow keeps 17 settings with Hanoi between the party and Castle and Tenerife after Japan', () => {
  assert.deepEqual(copy(journeyStops.map(stop => stop.sceneId)), expectedRoute);
  assert.deepEqual([...new Set(journeyStops.map(stop => stop.sceneId))].sort(), [...sceneList.map(scene => scene.location.id)].sort());
  for (const [index, stop] of journeyStops.entries()) {
    assert.equal(stop.previous, expectedRoute[index - 1]);
    assert.equal(stop.next, expectedRoute[index + 1]);
    assert.equal(stop.optional, undefined);
  }
});

test('All 18 stops can be visited directly from the title without earning memories', () => {
  for (const stop of journeyStops) {
    const game = new Game(undefined, 'title');
    game.openJourney();
    game.selectJourneyScene(stop.sceneId, stop.flowIndex);
    assert.equal(game.canResumeJourney, false);
    game.visitJourneyScene();
    settle(game);
    assert.equal(game.flowIndex, stop.flowIndex);
    assert.equal(game.location.id, stop.sceneId);
    assert.deepEqual(copy(game.progress.memories), []);
    game.openJourney();
    assert.equal(game.canResumeJourney, true);
    game.visitJourneyScene();
    assert.equal(game.isTransitioning, true);
    settle(game);
    assert.equal(game.flowIndex, stop.flowIndex);
  }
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
    assert.deepEqual(copy(arrows.map(action => action.enabled)), [index > 0, !game.state.sequence && index < expectedRoute.length - 1]);
    const c = context(); new Interface(c, {}, game).markers();
    assert.deepEqual(c.strokes.slice(0, 2).map(stroke => stroke.color), Array.from(arrows, arrow => arrow.enabled ? interfaceTokens.ink : interfaceTokens.disabled), id);
    for (const action of actions) assert.equal(interactionAt(game, action.marker)?.id, action.id, id + '/' + action.id);
  }
});

test('Disabled arrows consume their pointer hit without walking, travelling or wrapping', () => {
  const game = new Game();
  for (const [scene, arrow] of [['modena-2019', '@previous'], ['amsterdam-apartment', '@next']]) {
    visit(game, scene);finishSection(game);
    if (scene === 'amsterdam-apartment') {
      assert.equal(visibleInteractions(game).length, 0);
      InputController.prototype.click.call({ game }, { x: 836, y: 470 });
    }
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
    ['vonder-apartment', 'vonder-kitchen'], ['castle-top-rope', 'castle-friends'], ['osaka-sushi', 'osaka-2024'],
  ]);
  for (const id of expectedRoute.slice(1)) {
    finishSection(game);
    const arrow = visibleInteractions(game).find(action => action.id === '@next');
    assert.ok(arrow.enabled, 'exploration opens the route to ' + id);
    const expected = game.scriptSectionAvailable('barilla') ? undefined : exits.get(game.location.id);
    InputController.prototype.click.call({ game }, arrow.marker);
    assert.equal(game.scriptPresentation.photo?.id, expected, 'closing image before ' + id);
    if (game.state.sequence === 'depart' || game.state.sequence === 'party-photo') {
      InputController.prototype.click.call({ game }, arrow.marker);
      assert.equal(game.isTransitioning, false);
      finishSection(game);
    } else if (game.scriptPresentation.photo) finishSection(game);
    settleRoute(game);
    assert.equal(game.location.id, id);
  }
  for (const id of expectedRoute.slice(0, -1).reverse()) {
    const arrow = visibleInteractions(game).find(action => action.id === '@previous');
    InputController.prototype.click.call({ game }, arrow.marker);
    assert.equal(game.scriptPresentation.photo, undefined);
    settleRoute(game); assert.equal(game.location.id, id);
  }
  assert.equal(JSON.stringify(game.progress.memories), legacy);
});

test('Only Vonder trims its right margin. All prints are centred with the Osaka year below', () => {
  for (const [draw, controls] of [[drawPassage, LIVE_UI], [drawTouchPassage, touchControls]]) for (const [id, file] of Object.entries(assets)) {
    if (!file.startsWith('assets/memories/')) continue;
    const image = imageInfo('public/' + file), c = context();
    const year = id.startsWith('osaka-') ? id.slice(-4) : undefined;
    const count = year ? 3 : 1;
    draw(c, { [id]: image }, { scriptPresentation: { photo: { id, year, count, index: 0 } } });
    assert.equal(c.arcs.length, count > 1 ? count : 0);
    assert.equal(c.images.length, 1, id);
    const [, sx, sy, sw, sh, x, y, w, h] = c.images[0];
    assert.equal(sx, 0); assert.equal(sy, 0); assert.equal(sh, image.height);
    if (id === 'vonder-group') {
      assert.ok(sw >= image.width * .96 && sw < image.width * .97, 'keep everyone through the brown coat');
    } else assert.equal(sw, image.width, 'full width for ' + id);
    assert.ok(x > 0 && y > 0 && x + w < 1672 && y + h < 941, id);
    assert.ok(x + w <= controls.music.x || y >= controls.music.y + controls.music.h, 'clear of controls: ' + id);
    assert.ok(Math.abs(w / h - sw / sh) < 1e-8, id);
    assert.equal(x + w / 2, 836, id);
    assert.deepEqual(c.labels.map(label => label.text), year ? [year] : []);
    if (year) assert.ok(c.labels[0].y > y + h && c.labels[0].y < 941);
    else assert.equal(y + h / 2, 459, id);
  }
});

test('Continue from drinks replays Windsor and one fresh advance from the photo leads to the Long Walk', () => {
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
  assert.equal(game.scriptPresentation.photo.count, 1);
  game.persist();
  const resumed = new Game(store, 'title');
  resumed.continueGame(); settle(resumed);
  assert.equal(resumed.scriptPresentation.photo, undefined);
  assert.equal(resumed.state.sequence, 'phone');
  finishSection(resumed);
  resumed.activate('@next');
  settle(resumed);
  assert.equal(resumed.scriptPresentation.photo.id, 'windsor-drinks');
  resumed.keyDown('e');
  InputController.prototype.click.call({ game: resumed }, { x: 836, y: 460 }); // rapid duplicate
  resumed.keyUp('e');
  settle(resumed);
  assert.equal(resumed.location.id, 'windsor-long-walk');
  assert.equal(resumed.scriptPresentation.photo, undefined);
  assert.equal(resumed.progress.currentVisit, undefined);
  resumed.activate('@previous'); settle(resumed);
  assert.equal(resumed.location.id, 'windsor-town'); assert.equal(resumed.scriptPresentation.photo, undefined);
  assert.equal(resumed.state.sequence, 'phone'); finishSection(resumed);
  resumed.activate('@next'); assert.equal(resumed.scriptPresentation.photo.id, 'windsor-drinks');
  resumed.openJourney(); resumed.selectJourneyScene('tokyo-night'); resumed.visitJourneyScene(); settle(resumed);
  assert.equal(resumed.location.id, 'tokyo-night'); assert.equal(resumed.scriptPresentation.photo, undefined);
  assert.deepEqual(copy(resumed.progress.memories), []);
});

test('Forward waits for the opening. Back leaves an interrupted entry available for a return',()=>{
  const game=new Game();visit(game,'windsor-long-walk');
  assert.equal(game.state.mode,'dialogue');assert.equal(game.snapshot().script.currentSectionId,'running');
  const arrows=visibleInteractions(game);assert.deepEqual(copy(arrows.map(action=>action.id)),['@previous','@next']);
  const c=context();new Interface(c,{},game).markers();assert.equal(c.strokes.length,2);assert.equal(c.labels.length,0);
  const sectionState=()=>game.progress.scenes['windsor-long-walk']?.scriptSections??[];
  assert.ok(!sectionState().includes('running'));
  const next=arrows.find(action=>action.id==='@next');
  assert.equal(next.enabled,false);
  InputController.prototype.click.call({game},next.marker);settleRoute(game);
  assert.equal(game.location.id,'windsor-long-walk');assert.ok(!sectionState().includes('running'));
  InputController.prototype.click.call({game},arrows.find(action=>action.id==='@previous').marker);settleRoute(game);
  assert.equal(game.location.id,'windsor-town');assert.ok(!sectionState().includes('running'));
  visit(game,'windsor-long-walk');
  assert.equal(game.location.id,'windsor-long-walk');assert.equal(game.state.mode,'dialogue');
  assert.equal(game.snapshot().script.currentSectionId,'running');assert.ok(!sectionState().includes('running'));
  finishSection(game);assert.ok(sectionState().includes('running'));
});

test('Each outcome has one aligned icon with matching bounds, hover and touch labels', () => {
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
      const c=context();new Interface(c,{},game).markers();
      assert.equal(c.labels.length, 0, 'desktop labels wait for hover');
      const touch=context();new TouchInterface(touch,{},game).markers();
      assert.deepEqual(touch.labels.map(label=>label.text),copy(ordinary.map(action=>action.label)));
      for (const [i, label] of touch.labels.entries()) {
        assert.equal(touchAt(game, label, touch)?.id, ordinary[i].id, 'the caption also accepts a tap');
      }
      assert.equal(c.strokes.filter(stroke=>stroke.color===interfaceTokens.accent).length,
        ordinary.filter(action=>action.markerKind==='activity').length, 'only activities have the warm rim');
      assert.ok(c.surfaces.every(surface=>surface.radius===interfaceTokens.radius),'all button backgrounds share a corner radius');
      assert.equal(interactionAt(game, {x: 836, y: 870}), undefined, 'no hit remains in the retired bottom strip');
      for (const action of ordinary) {
        const original = game.activeInteractions.find(candidate => candidate.id === action.id);
        assert.ok(original && original.action !== 'travel');
        assert.deepEqual(copy(action.position), copy(original.position), 'choosing still uses the authored world approach');
        assert.deepEqual(copy(action.marker), copy(original.marker));
        assert.ok(action.icon && action.label && action.hit.w >= 80 && action.hit.h === action.hit.w);
        assert.equal(action.marker.y,ordinary[0].marker.y,'a shared baseline across neighbouring actions');
        assert.equal(action.hit.x + action.hit.w / 2,action.marker.x);
        assert.equal(action.hit.y + action.hit.h / 2,action.marker.y);
        assert.ok(c.surfaces.some(s=>s.x===action.hit.x&&s.y===action.hit.y&&s.w===action.hit.w&&s.h===action.hit.h));
        assert.equal(interactionAt(game, action.marker)?.id, action.id);
        assert.equal(interactionAt(game, { x: action.hit.x + 8, y: action.hit.y + 8 })?.id, action.id,
          'the full visible button is clickable');
        game.state.hoveredAction = action.id;
        const hovered=context();new Interface(hovered,{},game).markers();
        assert.deepEqual(hovered.labels.map(l=>l.text), [action.icon==='chat' ? 'Talk to ' + action.label : action.label]);
        assert.ok(hovered.labels[0].y < action.hit.y && hovered.labels[0].y > LIVE_UI.journey.y + LIVE_UI.journey.h);
      }
      for (let a = 0; a < ordinary.length; a++) for (let b = a + 1; b < ordinary.length; b++) {
        const one = ordinary[a], two = ordinary[b];
        assert.ok(Math.abs(one.marker.x-two.marker.x) >= one.hit.w + 32, scene.location.id + ': separate button targets');
      }
      audit.push({ scene: scene.location.id, completedSectionPrefix: prefix,
        points: ordinary.map(action => ({ id: action.id, sequence: action.sequence, marker: action.marker })) });
    }
  }
  fs.mkdirSync('tests/results', { recursive: true });
  fs.writeFileSync('tests/results/interaction-choice-audit.json', JSON.stringify(audit, null, 2));
});

test('Dinner reveals a pan beside Friso with a live tooltip and a separate floor approach', () => {
  const game = new Game();
  visit(game, 'turin-apartment');
  finishSection(game);
  const buttons = () => visibleInteractions(game).filter(item => item.action !== 'travel');
  const activate = button => {
    InputController.prototype.click.call({ game }, button.marker);
    for (let frame = 0; frame < 300 && !game.state.sequence; frame++) game.tick(20);
    assert.equal(game.state.sequence, button.sequence);
    assert.equal(game.forwardReady, false);
    assert.equal(buttons().length, 0);
    finishSection(game);
  };
  assert.deepEqual(copy(buttons().map(item => item.id)), ['dinner']);
  activate(buttons()[0]);
  const [pan] = buttons();
  assert.equal(pan.id, 'stove');
  assert.equal(pan.icon, 'pan');
  assert.notDeepEqual(copy(pan.marker), copy(pan.position));
  const listeners = {};
  const canvas = {
    addEventListener(name, fn) { listeners[name] = fn; },
    removeEventListener() {}, setAttribute() {}, style: {},
    getBoundingClientRect() { return { left: 0, top: 0, width: 836, height: 470.5 }; },
  };
  const { InputController: Controller } = vm.runInNewContext(bundle('src/input/InputController.ts'), { document: canvas, window: canvas });
  const input = new Controller(game, canvas);
  listeners.pointermove({ clientX: pan.marker.x / 2, clientY: pan.marker.y / 2 });
  const c = context(); new Interface(c, {}, game).markers();
  assert.deepEqual(c.labels.map(label => label.text), ['Help Friso']);
  listeners.pointerleave();
  assert.equal(game.state.hoveredAction, undefined);
  activate(pan);
  assert.equal(game.forwardReady, true);
  assert.equal(buttons().length, 0);
  input.dispose();
});

test('Journey, Resume and Continue start all 18 completed stops with fresh actions', () => {
  const completedActions = ['activity:climb', 'activity:platformer', 'activity:canoe', 'activity:surf', 'activity:windsurf'];
  const savedScenes = Object.fromEntries(sceneList.map(scene => [scene.location.id, {
    completedConversation: true, observations: ['legacy-observation'], player: { x: 1014, y: 814 },
    scriptSections: scene.script.sections.map(section => section.id),
    completedActions: [...completedActions, ...scene.script.sections.map(section => `repeat:${section.id}`)],
  }]));
  const data = new Map([['ne.v06', JSON.stringify({ version: 6, sceneId: 'amsterdam-apartment',
    memories: ['legacy-memory'], visited: expectedRoute, scenes: savedScenes })]]);
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  const saved = new Game(storage, 'title');
  for (const stop of journeyStops) {
    const fresh = new Game();
    visit(fresh, stop.sceneId, stop.flowIndex);
    saved.openJourney();
    saved.selectJourneyScene(stop.sceneId, stop.flowIndex);
    saved.visitJourneyScene();
    const checkArrival = game => {
      settle(game);
      assert.equal(game.flowIndex, stop.flowIndex);
      assert.equal(game.state.sequence, fresh.state.sequence, stop.sceneId + ' opening');
      assert.deepEqual(copy(game.actors), copy(fresh.actors));
      assert.deepEqual(copy(game.completedScriptSections), copy(fresh.completedScriptSections));
    };
    checkArrival(saved);
    finishSection(saved);
    const continued = new Game(storage, 'title');
    continued.continueGame();
    checkArrival(continued);
    saved.openJourney();
    saved.visitJourneyScene();
    checkArrival(saved);
    finishSection(saved);
    finishSection(fresh);
    assert.equal(saved.closing, stop.sceneId === 'amsterdam-apartment');
    const choices = game => visibleInteractions(game).filter(item => item.action !== 'travel').map(item => item.id);
    assert.deepEqual(choices(saved), choices(fresh), `${stop.sceneId}/${stop.flowIndex} keeps its full set of actions`);
    assert.deepEqual(copy(saved.progress.scenes[stop.sceneId].scriptSections), copy(savedScenes[stop.sceneId].scriptSections));
    assert.deepEqual(copy(saved.progress.scenes[stop.sceneId].completedActions), copy(savedScenes[stop.sceneId].completedActions));
    const exit = saved.content.script.sections.find(s => s.trigger === 'exit' && saved.scriptSectionAvailable(s.id));
    if (exit) {
      saved.activate('@next');
      assert.equal(saved.state.sequence, exit.id);
      finishSection(saved);
      settle(saved);
      assert.equal(saved.location.id, stop.next);
    }
  }
});

test('Closing Journey keeps the ending on screen and Resume replays all of Amsterdam', () => {
  const game = new Game();
  visit(game, 'amsterdam-apartment');
  finishSection(game);
  assert.ok(game.closing);
  game.openJourney();
  game.closeJourney();
  assert.ok(game.closing);
  game.openJourney();
  assert.equal(game.canResumeJourney, true);
  game.keyDown('enter');
  settle(game);
  assert.equal(game.state.sequence, 'unpack');
  assert.equal(game.closing, false);
  finishSection(game);
  assert.ok(game.closing);
  const c = context();
  drawPassage(c, assets, game);
  assert.deepEqual(c.labels.map(label => label.text), ['to a happy new life']);
  assert.deepEqual(c.images.map(([image]) => image), [assets.enricoPortrait, assets.nurPortrait]);
});

test('Forward waits during a climb, then opens the Castle memory after the return line', () => {
  const game = new Game(); visit(game, 'castle-top-rope');finishSection(game);game.activate('climb');
  assert.equal(game.climbElapsedMs,0);
  const actions = visibleInteractions(game); assert.equal(actions.length, 2);
  assert.equal(actions.find(action => action.id === '@next').enabled,false);
  InputController.prototype.click.call({ game }, actions.find(action => action.id === '@next').marker);
  assert.equal(game.scriptPresentation.photo, undefined);
  assert.equal(game.climbElapsedMs,0);
  for(let i=0;i<30 && !game.line;i++) settle(game);
  assert.ok(game.line);
  assert.equal(game.forwardReady,false);
  finishSection(game);
  assert.equal(game.forwardReady,true);
  InputController.prototype.click.call({ game }, actions.find(action => action.id === '@next').marker);
  assert.equal(game.scriptPresentation.photo.id, 'castle-friends');
  assert.equal(game.climbElapsedMs, null);
  finishSection(game);
  settle(game); assert.equal(game.location.id, 'vonder-apartment'); assert.equal(game.state.sequence, 'barilla'); assert.equal(game.climbElapsedMs, null);
});

test('Journey uses a native places list with no collection or canvas scrolling state', () => {
  const game = new Game(); game.openJourney();
  assert.deepEqual(Object.keys(game.journey).sort(), ['selectedFlowIndex', 'selectedSceneId']);
  const menu = fs.readFileSync('index.html','utf8').match(/<dialog id="journey".*?<\/dialog>/s)[0];
  assert.ok(menu.includes('role="listbox"'));
  assert.deepEqual([...menu.matchAll(/<button .*?value="(.*?)"/g)].map(match=>match[1]), ['close', 'visit']);
  assert.ok(!menu.includes('<img'));
});

test('Keyboard selection clamps and M opens the same Journey', () => {
  const game = new Game(); game.keyDown('m'); assert.equal(game.state.mode, 'journey');
  game.journeyMove(100); assert.equal(game.journey.selectedSceneId, 'amsterdam-apartment');
  game.journeyMove(-100); assert.equal(game.journey.selectedSceneId, 'modena-2019');
  game.keyDown('pagedown'); assert.equal(game.journey.selectedSceneId, expectedRoute[5]);
  game.keyDown('pageup'); assert.equal(game.journey.selectedSceneId, expectedRoute[0]);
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
    const activities=visibleInteractions(game).filter(action=>action.markerKind==='activity');assert.equal(activities.length,1,scene);
    const marker=activities[0];game.state.hoveredAction=marker.id;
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
  assert.equal(game.routeStop.previous, 'castle-top-rope'); assert.equal(game.routeStop.next, 'osaka-sushi');
});

test('Uniqlo plays on black between Tenerife and Amsterdam without sports or new setting IDs', () => {
  const game = new Game(); visit(game, 'tenerife-coast'); finishSection(game); game.activate('@next');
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
  const game = new Game(); visit(game, 'tenerife-coast'); finishSection(game); game.activate('@next'); game.tick(100);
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
  visit(game, 'tenerife-coast'); finishSection(game); game.activate('@next');
  game = new Game(storage);assert.equal(game.location.id,'modena-2019');assert.equal(game.interlude,null);
  visit(game,'tenerife-coast');finishSection(game);game.activate('@next');assert.equal(game.interlude.source.id, 'uniqlo-call');
  assert.deepEqual([...game.progress.memories], ['unknown-legacy-memory']); assert.equal(game.progress.version, 6);
});

fs.mkdirSync('tests/results', { recursive: true });
fs.writeFileSync('tests/results/journey-report.json', JSON.stringify({
  total: results.length, passed: results.filter(result => result.pass).length, results,
}, null, 2));
if (results.some(result => !result.pass)) process.exitCode = 1;
