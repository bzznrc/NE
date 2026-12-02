import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { bundle } from './build-portable.mjs';

const { journeyStops, journeyUnlocked, journeyStop } = vm.runInNewContext(bundle('src/content/journey.ts'));
const { Game } = vm.runInNewContext(bundle('src/core/Game.ts'));
const { setUiViewport, uiSize, uiFont, uiLines, uiMarker } = vm.runInNewContext(bundle('src/ui/tokens.ts'));
const { Interface, JOURNEY_UI, journeyRows, clampJourneyScroll, interactionAt, interactionMarkerKind,
  visibleInteractions, TRAVEL_MARKERS, POINT_MARKERS } = vm.runInNewContext(bundle('src/ui/Interface.ts'));
const { InputController } = vm.runInNewContext(bundle('src/input/InputController.ts'));
const { ActivityStage, activityActionAt, ACTIVITY_UI } = vm.runInNewContext(bundle('src/render/ActivityStage.ts'));
const { sceneList } = vm.runInNewContext(bundle('src/content/scenes.ts'));
const expectedRoute = ['modena-2019','windsor-town','windsor-long-walk','turin-square','turin-apartment',
  'wembley-olympic-way','vonder-apartment','vonder-common','castle-garden','castle-top-rope',
  'tokyo-night','osaka-sushi','toya-lake','toya-farm','vonder-apartment','tenerife-coast','amsterdam-canal','amsterdam-apartment'];
const results = [];
function test(name, run) {
  try { run(); results.push({ name, pass: true }); console.log('PASS', name); }
  catch (error) { results.push({ name, pass: false, error: String(error) }); console.error('FAIL', name, error); }
}
function settle(game) { for (let frame = 0; frame < 40; frame++) game.tick(40); }
function visit(game, id, index) { game.travel(id, index); settle(game); assert.equal(game.location.id, id); }
function settleRoute(game) {
  settle(game);
  for (let frame = 0; game.interlude && frame < 1000; frame++) { game.tick(20); if (game.line) game.advance(); }
  settle(game);
}
const copy = value => JSON.parse(JSON.stringify(value));
function context() {
  const stack = [];
  return { arcs: [], labels: [], outlines: [], images: [], fills: 0, globalAlpha: 1, font: '', fillStyle: '',
    save() { stack.push({ alpha: this.globalAlpha, fill: this.fillStyle, font: this.font }); },
    restore() { const state = stack.pop(); this.globalAlpha = state.alpha; this.fillStyle = state.fill; this.font = state.font; },
    beginPath() {}, stroke() {}, rect() {}, clip() {}, fillRect() {},
    arc(x, y, radius) { this.arcs.push({ x, y, radius }); }, fill() { this.fills++; },
    fillText(text, x, y) { this.labels.push({ text, x, y, color: this.fillStyle }); },
    strokeText(text, x, y) { this.outlines.push({ text, x, y, color: this.strokeStyle, width: this.lineWidth }); },
    drawImage(...args) { this.images.push(args); },
    measureText(text) { return { width: parseFloat(this.font) * text.length / 2 }; },
  };
}

test('V2 flow keeps 17 settings with the late Vonder revisit and Tenerife after Japan', () => {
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
    assert.deepEqual(copy(arrows.map(action => action.enabled)), [index > 0, index < expectedRoute.length - 1]);
    const c = context(); new Interface(c, {}, game).markers();
    assert.deepEqual(c.labels.map(label => label.text), ['<', '>'], id);
    for (const action of actions) assert.equal(interactionAt(game, action.marker)?.id, action.id, id + '/' + action.id);
  }
});

test('Disabled arrows consume their pointer hit without walking, travelling or wrapping', () => {
  const game = new Game();
  for (const [scene, arrow] of [['modena-2019', '@previous'], ['amsterdam-apartment', '@next']]) {
    visit(game, scene);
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
  for (const id of expectedRoute.slice(1)) {
    const arrow = visibleInteractions(game).find(action => action.id === '@next');
    InputController.prototype.click.call({ game }, arrow.marker); settleRoute(game);
    assert.equal(game.location.id, id); assert.equal(game.reviewMode, false);
  }
  for (const id of expectedRoute.slice(0, -1).reverse()) {
    const arrow = visibleInteractions(game).find(action => action.id === '@previous');
    InputController.prototype.click.call({ game }, arrow.marker); settleRoute(game); assert.equal(game.location.id, id);
  }
  assert.equal(JSON.stringify(game.progress.memories), legacy);
});

test('Fresh and completed scenes show one point per source outcome at its authored anchor', () => {
  const audit = [];
  for (const scene of sceneList) {
    const game = new Game(); visit(game, scene.location.id);
    for (let prefix = 0; prefix <= game.content.script.sections.length; prefix++) {
      game.progress.scenes[scene.location.id] = { completedConversation: prefix === game.content.script.sections.length,
        observations: [], scriptSections: game.content.script.sections.slice(0, prefix).map(section => section.id) };
      const ordinary = visibleInteractions(game).filter(action => action.action !== 'travel');
      assert.equal(new Set(ordinary.map(action => action.sequence ?? action.id)).size, ordinary.length);
      const expected = new Set(game.activeInteractions.filter(action => action.action !== 'travel').map(action => action.sequence ?? action.id));
      assert.deepEqual([...new Set(ordinary.map(action => action.sequence ?? action.id))].sort(), [...expected].sort(),
        scene.location.id + ': every distinct enabled outcome has a visible point');
      for (const action of ordinary) {
        const original = game.activeInteractions.find(candidate => candidate.id === action.id);
        assert.ok(original && original.action !== 'travel');
        if (action.id !== 'enrico') {
          const anchor = original.marker ?? { x: original.hit.x + original.hit.w / 2, y: original.hit.y + original.hit.h / 2 };
          assert.deepEqual(copy(action.marker), copy(anchor), scene.location.id + '/' + action.id);
        }
        assert.equal(action.hit.w, POINT_MARKERS.hitRadius * 2);
        assert.equal(action.hit.h, POINT_MARKERS.hitRadius * 2);
        assert.equal(interactionAt(game, action.marker)?.id, action.id);
      }
      for (let a = 0; a < ordinary.length; a++) for (let b = a + 1; b < ordinary.length; b++) {
        const one = ordinary[a], two = ordinary[b];
        assert.ok(Math.hypot(one.marker.x - two.marker.x, one.marker.y - two.marker.y) >= POINT_MARKERS.hitRadius * 2,
          scene.location.id + ': separate pointer targets for ' + one.id + ' / ' + two.id);
      }
      audit.push({ scene: scene.location.id, completedSectionPrefix: prefix,
        points: ordinary.map(action => ({ id: action.id, sequence: action.sequence, marker: action.marker })) });
    }
  }
  fs.mkdirSync('tests/results/declutter/ui', { recursive: true });
  fs.writeFileSync('tests/results/declutter/ui/all17-marker-audit.json', JSON.stringify(audit, null, 2));
});

test('Route arrows remain available during an optional activity and leave it safely', () => {
  const game = new Game(); visit(game, 'castle-top-rope'); game.startActivity();
  assert.ok(game.timing);
  const actions = visibleInteractions(game); assert.equal(actions.length, 2);
  InputController.prototype.click.call({ game }, actions.find(action => action.id === '@next').marker);
  settle(game); assert.equal(game.location.id, 'tokyo-night'); assert.equal(game.timing, null);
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

test('Only activity markers use a central dot; unavailable arrows keep a muted fill and clear outline', () => {
  const c = context(); uiMarker(c, { x: 500, y: 500 }, 'circle'); assert.equal(c.arcs.length, 1); assert.equal(c.fills, 0);
  c.arcs = []; uiMarker(c, { x: 500, y: 500 }, 'activity', true); assert.equal(c.arcs.length, 2); assert.equal(c.fills, 1);
  uiMarker(c, { x: 64, y: 500 }, '<', false, false); uiMarker(c, { x: 1608, y: 500 }, '>');
  assert.equal(c.labels[0].text, '<'); assert.equal(c.labels[1].text, '>');
  assert.notEqual(c.labels[0].color, c.labels[1].color);
  assert.equal(c.labels[0].color, '#bcb1a2');
  assert.equal(c.outlines.length, 2); assert.ok(c.outlines.every(outline => outline.width >= 3));
});

test('Activities use their visible start action and never expose a Remember collection control', () => {
  assert.equal(ACTIVITY_UI.remember, undefined);
  for (const scene of ['castle-top-rope', 'toya-lake']) {
    const game = new Game(); visit(game, scene);
    const c = context(); new ActivityStage(c, {}, game).hud();
    const marker = c.arcs[0]; assert.equal(activityActionAt(game, marker), 'start');
    assert.equal(activityActionAt(game, { x: ACTIVITY_UI.start.x - 1, y: marker.y }), null);
    game.startActivity(); game.activityAction('skip');
    assert.equal(activityActionAt(game, { x: ACTIVITY_UI.retry.x + 50, y: ACTIVITY_UI.retry.y + 15 }), 'retry');
  }
});

test('Vonder gaming and Barilla are separate selectable visits to the same map', () => {
  const game = new Game(), stops = journeyStops.filter(stop => stop.sceneId === 'vonder-apartment');
  visit(game, stops[0].sceneId, stops[0].flowIndex);
  assert.equal(game.scriptSectionAvailable('games'), true); assert.equal(game.scriptSectionAvailable('barilla'), false);
  game.openJourney(); game.selectJourneyScene(stops[1].sceneId, stops[1].flowIndex); game.visitJourneyScene(); settle(game);
  assert.equal(game.location.id, 'vonder-apartment'); assert.equal(game.flowIndex, stops[1].flowIndex);
  assert.equal(game.scriptSectionAvailable('games'), false); assert.equal(game.scriptSectionAvailable('barilla'), true);
  assert.equal(game.routeStop.previous, 'toya-farm'); assert.equal(game.routeStop.next, 'tenerife-coast');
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
  game = new Game(storage); assert.equal(game.flowIndex, revisit.flowIndex); assert.equal(game.scriptSectionAvailable('barilla'), true);
  visit(game, 'tenerife-coast'); game.activate('@next');
  game = new Game(storage); assert.equal(game.interlude.source.id, 'uniqlo-call');
  assert.deepEqual([...game.progress.memories], ['unknown-legacy-memory']); assert.equal(game.progress.version, 6);
});

fs.mkdirSync('tests/results', { recursive: true });
fs.writeFileSync('tests/results/journey-report.json', JSON.stringify({
  total: results.length, passed: results.filter(result => result.pass).length, results,
}, null, 2));
if (results.some(result => !result.pass)) process.exitCode = 1;
