import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { bundle } from './build-portable.mjs';

const { journeyStops, journeyUnlocked, journeyStop } = vm.runInNewContext(bundle('src/content/journey.ts'));
const { Game } = vm.runInNewContext(bundle('src/core/Game.ts'));
const { setUiViewport, uiSize, uiLines, uiMarker } = vm.runInNewContext(bundle('src/ui/tokens.ts'));
const { interactionAt, interactionMarker, interactionMarkerKind, visibleInteractions, TRAVEL_MARKERS, POINT_MARKERS } = vm.runInNewContext(bundle('src/ui/Interface.ts'));
const { ActivityStage, activityActionAt, ACTIVITY_UI } = vm.runInNewContext(bundle('src/render/ActivityStage.ts'));
const { sceneList } = vm.runInNewContext(bundle('src/content/scenes.ts'));
const results = [];
function test(name, fn) {
  try { fn(); results.push({ name, pass: true }); console.log('PASS', name); }
  catch (error) { results.push({ name, pass: false, error: String(error) }); console.error('FAIL', name, error); }
}

test('Explicit itinerary contains every existing scene exactly once', () => {
  assert.equal(journeyStops.length, 17);
  assert.equal(new Set(journeyStops.map(stop => stop.sceneId)).size, 17);
  assert.deepEqual([...journeyStops.map(stop => stop.sceneId)].sort(), [...sceneList.map(scene => scene.location.id)].sort());
});
test('Main itinerary connections are reciprocal and Tenerife remains optional', () => {
  for (const stop of journeyStops.filter(stop => !stop.optional)) {
    if (stop.next) assert.equal(journeyStop(stop.next).previous, stop.sceneId);
    if (stop.previous) assert.equal(journeyStop(stop.previous).next, stop.sceneId);
  }
  assert.equal(journeyStop('tenerife-coast').optional, true);
  assert.equal(journeyStop('amsterdam-canal').next, 'amsterdam-apartment');
});
test('Story access uses earned memories while review visits remain roster history', () => {
  const progress = { visited: ['modena-2019'], scenes: {} };
  assert.equal(journeyUnlocked('modena-2019', progress, false), true);
  assert.equal(journeyUnlocked('windsor-town', progress, false), false);
  progress.scenes['modena-2019'] = { completedConversation: true };
  assert.equal(journeyUnlocked('windsor-town', progress, false), true);
  assert.equal(journeyUnlocked('turin-square', progress, false), false);
  progress.visited.push('turin-square');
  assert.equal(journeyUnlocked('turin-square', progress, false), false);
  progress.scenes['turin-square'] = { completedConversation: true };
  assert.equal(journeyUnlocked('turin-square', progress, false), true);
});
test('Review access does not invent visited settings or collected rewards', () => {
  const progress = { visited: ['modena-2019'], scenes: {} };
  const before = JSON.stringify(progress);
  for (const stop of journeyStops) assert.equal(journeyUnlocked(stop.sceneId, progress, true), true);
  assert.equal(journeyUnlocked('not-a-place', progress, true), false);
  assert.equal(JSON.stringify(progress), before);
});
test('Journey selection clamps and never creates an invalid selected scene', () => {
  const game = new Game();
  const state = game.journey;
  game.journeyMove(-100); assert.equal(state.selectedSceneId, 'modena-2019');
  game.journeyMove(100); assert.equal(state.selectedSceneId, 'tenerife-coast');
  game.selectJourneyScene('missing'); assert.equal(state.selectedSceneId, 'tenerife-coast');
  state.memoryIndex = 8; game.selectJourneyScene('osaka-sushi'); assert.equal(state.memoryIndex, 0);
});

test('Menu Test toggle is session-only and never grants story rewards', () => {
  const game = new Game();
  const before = JSON.stringify(game.progress);
  game.openJourney(); game.keyDown('t');
  assert.equal(game.reviewMode, true);
  for (const stop of journeyStops) assert.equal(journeyUnlocked(stop.sceneId, game.progress, game.reviewMode), true);
  assert.equal(JSON.stringify(game.progress), before);
  game.keyDown('t'); assert.equal(game.reviewMode, false);
  assert.equal(JSON.stringify(game.progress), before);
  assert.equal(journeyUnlocked('tenerife-coast', game.progress, game.reviewMode), false);
  assert.equal(new Game().reviewMode, false);
});

test('Every visible scene marker points to the same action as pointer input', () => {
  const game = new Game(undefined, true);
  for (const scene of sceneList) {
    game.travel(scene.location.id);
    for (let frame = 0; frame < 30; frame++) game.tick(40, (frame + 1) * 40);
    for (const action of visibleInteractions(game)) {
      const marker = interactionMarker(game, action);
      assert.ok(Number.isFinite(marker.x) && Number.isFinite(marker.y));
      assert.equal(interactionAt(game, marker)?.id, action.id, `${scene.location.id}/${action.id}`);
    }
  }
});

test('Responsive type and wrapping use the same measured font', () => {
  setUiViewport(1672); assert.equal(uiSize(23), 23);
  setUiViewport(960); assert.ok(uiSize(23) * 960 / 1672 >= 16);
  const context = { font: '', save() {}, restore() {}, measureText(text) { return { width: parseFloat(this.font) * text.length / 2 }; } };
  const rows = uiLines(context, 'A small readable memory', 180, 23);
  assert.equal(rows.join(' '), 'A small readable memory');
  assert.ok(rows.every(row => context.measureText(row).width <= 180));
  setUiViewport(1672);
});

test('Every scene uses fixed edge arrows and separates ordinary points without invisible old hotspots', () => {
  const game = new Game(undefined, true);
  for (const scene of sceneList) {
    game.travel(scene.location.id);
    for (let frame = 0; frame < 30; frame++) game.tick(40);
    game.progress.scenes[scene.location.id] = { completedConversation: true, observations: [], scriptSections: scene.script.sections.map(section => section.id) };
    const actions = visibleInteractions(game), ordinary = [];
    const rows = { '<': 0, '>': 0 };
    for (const action of actions) {
      const point = interactionMarker(game, action), kind = interactionMarkerKind(game, action);
      if (kind === '<' || kind === '>') {
        assert.equal(point.x, kind === '<' ? TRAVEL_MARKERS.left : TRAVEL_MARKERS.right);
        assert.equal(point.y, TRAVEL_MARKERS.y + rows[kind]++ * TRAVEL_MARKERS.spacing);
      } else {
        for (const previous of ordinary) assert.ok(Math.hypot(point.x - previous.x, point.y - previous.y) >= POINT_MARKERS.spacing - .01, scene.location.id);
        ordinary.push(point);
      }
      assert.equal(interactionAt(game, point)?.id, action.id);
      const radius = kind === '<' || kind === '>' ? TRAVEL_MARKERS.hitRadius : POINT_MARKERS.hitRadius;
      assert.equal(action.hit.w, radius * 2);
      assert.equal(action.hit.h, radius * 2);
    }
    // A point inside the old art hit rectangle is now just scenery unless an
    // actual drawn marker occupies it. This catches invisible retired controls.
    for (const original of game.activeInteractions) {
      const old = { x: original.hit.x + 2, y: original.hit.y + 2 };
      const hit = interactionAt(game, old);
      if (hit) assert.ok(Math.hypot(old.x - hit.marker.x, old.y - hit.marker.y) <= (['<', '>'].includes(interactionMarkerKind(game, hit)) ? TRAVEL_MARKERS.hitRadius : POINT_MARKERS.hitRadius));
    }
  }
});

test('Travel chevrons follow explicit previous connections, including long revisits', () => {
  const game = new Game(undefined, true);
  game.travel('amsterdam-canal');
  for (let frame = 0; frame < 30; frame++) game.tick(40);
  assert.equal(interactionMarkerKind(game, { action: 'travel', target: 'tokyo-night' }), '<');
  assert.equal(interactionMarkerKind(game, { action: 'travel', target: 'amsterdam-apartment' }), '>');
  assert.equal(interactionMarkerKind(game, { action: 'travel', target: 'tenerife-coast' }), '>');
  assert.equal(interactionMarkerKind(game, { action: 'inspect' }), 'circle');
  assert.equal(interactionMarkerKind(game, { action: 'inspect', markerKind: 'activity' }), 'activity');
});

test('Toya has a visible left return arrow for its enabled Osaka dinner portal', () => {
  const game = new Game(undefined, true);
  game.travel('toya-lake');
  for (let frame = 0; frame < 30; frame++) game.tick(40);
  const action = visibleInteractions(game).find(action => action.id === 'dinner');
  assert.ok(action, 'a unique enabled travel action must have a visible mark');
  assert.equal(interactionMarkerKind(game, action), '<');
  assert.equal(action.marker.x, TRAVEL_MARKERS.left);
  assert.equal(action.marker.y, TRAVEL_MARKERS.y);
  assert.equal(interactionAt(game, action.marker)?.id, 'dinner');
  game.navigate(action.marker, action.id);
  for (let frame = 0; frame < 30; frame++) game.tick(40);
  assert.equal(game.location.id, 'osaka-sushi');
  assert.equal(game.progress.memories.length, 0);
});

function markerContext() {
  return { arcs: [], fills: 0, labels: [], save() {}, restore() {}, beginPath() {}, stroke() {},
    arc(x, y, radius) { this.arcs.push({ x, y, radius }); }, fill() { this.fills++; },
    fillText(label) { this.labels.push(label); } };
}

test('Only activity markers have a central dot, and travel uses literal chevrons', () => {
  const context = markerContext();
  uiMarker(context, { x: 500, y: 500 }, 'circle');
  assert.equal(context.arcs.length, 1);
  assert.equal(context.fills, 0);
  context.arcs = [];
  uiMarker(context, { x: 500, y: 500 }, 'activity', true);
  assert.equal(context.arcs.length, 2);
  assert.ok(context.arcs[0].radius > context.arcs[1].radius);
  assert.equal(context.fills, 1);
  context.arcs = [];
  uiMarker(context, { x: 500, y: 500 }, '<');
  uiMarker(context, { x: 500, y: 500 }, '>');
  assert.deepEqual(context.labels, ['<', '>']);
  assert.equal(context.arcs.length, 0);
});

test('Climb and paddle bullseyes are inside their existing start action context', () => {
  for (const scene of ['castle-top-rope', 'toya-lake']) {
    const game = new Game(undefined, true);
    game.travel(scene);
    for (let frame = 0; frame < 30; frame++) game.tick(40);
    const context = markerContext();
    new ActivityStage(context, {}, game).hud();
    assert.equal(context.arcs.length, 2);
    const marker = context.arcs[0];
    assert.equal(activityActionAt(game, marker), 'start');
    assert.equal(activityActionAt(game, { x: ACTIVITY_UI.start.x - 1, y: marker.y }), null);
  }
});

fs.mkdirSync('tests/results', { recursive: true });
fs.writeFileSync('tests/results/journey-report.json', JSON.stringify({ total: results.length, passed: results.filter(result => result.pass).length, results }, null, 2));
if (results.some(result => !result.pass)) process.exitCode = 1;
