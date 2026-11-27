import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { bundle } from './build-portable.mjs';

const { supportingCharacters: cast, createSupportingPresentation: create, updateSupportingPresentation: update,
  cueSupporting: cue, setSupportingSpeaker: speaker, supportingSnapshot: snapshot,
  supportingFrame: frame, supportingActorScale: scale, supportingPin: pin,
  supportingCueStatus: status, TURIN_PAN: pan, turinTableFacing: tableFacing,
  CASTLE_TOP_CLIPS: topClips } = vm.runInNewContext(bundle('src/actors/SupportingCharacters.ts'));
const checks = [];
function test(name, run) {
  try { run(); checks.push({ name, pass: true }); console.log('PASS', name); }
  catch (error) { checks.push({ name, pass: false, error: String(error) }); console.error('FAIL', name, error); }
}
const plain = value => JSON.parse(JSON.stringify(value));
const { arrivalSnapshot, drawArrivalCharacter } = vm.runInNewContext(bundle('src/actors/ArrivalAppearance.ts'));

test('Supporting identities are stable and never alias either protagonist', () => {
  assert.equal(new Set(Object.values(cast).map(character => character.id)).size, Object.keys(cast).length);
  for (const [id, character] of Object.entries(cast)) {
    assert.equal(id, character.id); assert.ok(character.name);
    assert.ok(!['nur', 'enrico'].includes(id));
    assert.ok(!['nur', 'enrico'].includes(character.art?.asset));
  }
});
test('References and the authorised Friso placeholder remain explicit', () => {
  assert.equal(cast.yingruo.referenceStatus, 'provided'); assert.equal(cast.namrata.referenceStatus, 'provided');
  assert.equal(cast.friso.referenceStatus, 'description-only'); assert.equal(cast.friso.artStatus, 'placeholder');
  assert.equal(cast.flora.referenceStatus, 'provided');
  assert.equal(cast['yingruo-belayer'].referenceStatus, 'pending'); assert.equal(cast['yingruo-belayer'].art, undefined);
  for (const id of ['yugo', 'natsumi', 'naru']) {
    assert.equal(cast[id].referenceStatus, 'existing-approved-art');
    assert.equal(cast[id].artStatus, 'reference-draft', 'New meal drawings do not inherit approval from their older art references');
    assert.ok(cast[id].visualSpecification);
  }
});
test('Pending cast has real event positions but no invented visible body', () => {
  const castle = create('castle-top-rope'); cue(castle, 'flora-squat');
  const pending = snapshot(castle).actors.find(actor => actor.id === 'yingruo-belayer');
  assert.ok(Number.isFinite(pending.contact.x) && Number.isFinite(pending.contact.y));
  assert.equal(pending.pose, 'belaying'); assert.equal(pending.visible, false);
  assert.equal(status(castle, 'rope-tighten').status, 'preserved-gap');
  cue(castle, 'react', 'flora'); assert.equal(castle.actors.find(actor => actor.id === 'flora').pose, 'squatting');
  assert.equal(status(castle, 'react').status, cast.flora.art ? 'enacted' : 'preserved-gap');
  assert.equal(status(castle, 'misspelled-cue').status, 'preserved-gap');
});
test('Same-plane relative heights are applied exactly once', () => {
  const castle = create('castle-top-rope'), ying = castle.actors.find(actor => actor.id === 'yingruo');
  const nurEquivalent = { ...ying, id: 'namrata' };
  assert.ok(Math.abs(scale(castle, ying) / scale(castle, nurEquivalent) - 232 / 208) < 1e-12);
  assert.ok(Math.abs(snapshot(castle).actors.find(actor => actor.id === 'yingruo').uprightEquivalentHeight - 190 * 232 / 208) < 1e-9);
});
test('Every registered pose preserves source aspect ratio and contact origin', () => {
  for (const character of Object.values(cast).filter(character => character.art)) {
    assert.ok(character.art.frames.length >= 3);
    for (const source of character.art.frames) {
      assert.ok(source.source.w > 0 && source.source.h > 0 && source.width > 0 && source.height > 0);
      assert.ok(Math.abs(source.width / source.source.w - source.height / source.source.h) < .001);
      assert.ok(source.pins.feet);
      if (character.id === 'yingruo') assert.ok(source.pins.harness);
      if (character.id === 'namrata') {
        assert.ok(source.pins.harness && source.pins.brakeHand && (source.pins.guideHand || source.pins.gestureHand));
        assert.ok(source.pins.brakeHand.y > source.pins.harness.y, 'The brake hand remains below the device in every pose.');
      }
    }
  }
  for (const scene of ['castle-top-rope', 'turin-apartment']) {
    const state = create(scene);
    for (const actor of state.actors) assert.deepEqual(plain(pin(state, actor, actor.contact)), plain(actor.position));
  }
});
test('Mirroring keeps all contacts attached to the complete body', () => {
  const state = create('castle-top-rope'), actor = state.actors.find(actor => actor.id === 'namrata');
  const left = pin(state, actor, 'brakeHand'); actor.facing = 'right'; const right = pin(state, actor, 'brakeHand');
  assert.ok(Math.abs(left.x + right.x - actor.position.x * 2) < 1e-9); assert.equal(left.y, right.y);
});
test('Rope endpoints follow harness and belayer hand pins through poses', () => {
  const state = create('castle-top-rope');
  for (const name of ['yingruo-hang', 'rope-tighten', 'flora-squat', 'advise']) {
    cue(state, name); update(state, .1);
    for (const rope of snapshot(state).ropes) {
      const climber = state.actors.find(actor => actor.id === rope.climber);
      const belayer = state.actors.find(actor => actor.id === rope.belayer);
      assert.deepEqual(plain(rope.harness), plain(pin(state, climber, 'harness')));
      assert.deepEqual(plain(rope.brakeHand), plain(pin(state, belayer, 'brakeHand')));
    }
  }
  assert.equal(state.holds.length, 4);
  const fixedHolds = plain(state.holds);
  const flora = state.actors.find(actor => actor.id === 'flora');
  for (const expression of ['worried', 'speaking', 'looking-down']) {
    flora.expression = expression;
    for (const hold of state.holds) {
      const contact = pin(state, flora, hold.pin);
      assert.ok(Math.hypot(contact.x - hold.position.x, contact.y - hold.position.y) <= hold.radius,
        `${expression}/${hold.pin}: the fixed hold must remain under the intended complete-body contact`);
    }
  }
  assert.deepEqual(plain(state.holds), fixedHolds);
});

test('Live ropes use the measured painted top clips without moving the actors', () => {
  const state=create('castle-top-rope');
  assert.deepEqual(plain(state.ropes.map(rope=>rope.anchor)),[{x:898,y:206},{x:1162,y:226}]);
  assert.deepEqual(plain(state.ropes[0].anchor),plain(topClips.yingruo));
  assert.deepEqual(plain(state.ropes[1].anchor),plain(topClips.flora));
  const actors=plain(state.actors.map(actor=>({id:actor.id,position:actor.position})));
  assert.deepEqual(actors,[{id:'yingruo',position:{x:916,y:418}},{id:'flora',position:{x:1162,y:492}},
    {id:'namrata',position:{x:1268,y:820}},{id:'yingruo-belayer',position:{x:985,y:794}}]);
});
test('Tightening is time-based and a paused update cannot charge the event', () => {
  const state = create('castle-top-rope'); cue(state, 'rope-tighten');
  update(state, .1); const first = state.ropes[0].tension;
  const stopped = JSON.stringify(snapshot(state)); update(state, 0); assert.equal(JSON.stringify(snapshot(state)), stopped);
  update(state, .1); assert.ok(state.ropes[0].tension > first);
});
test('Speaker changes select complete poses without losing the harness origin', () => {
  const state = create('castle-top-rope'), ying = state.actors.find(actor => actor.id === 'yingruo');
  speaker(state, 'Yingruo'); assert.equal(ying.expression, 'speaking');
  if (cast.yingruo.art) assert.equal(frame(ying).column, 1);
  cue(state, 'rope-tighten'); speaker(state, 'Enrico'); assert.equal(ying.expression, 'reassuring');
  if (cast.yingruo.art) assert.equal(frame(ying).column, 2);
  assert.deepEqual(plain(pin(state, ying, 'harness')), plain(ying.position));
  const namrata = state.actors.find(actor => actor.id === 'namrata');
  cue(state, 'advise', 'namrata');
  if (cast.namrata.art) {
    assert.equal(frame(namrata).column, 1);
    for (let step = 0; step < 6; step++) update(state, .1);
    assert.equal(frame(namrata).column, 2);
    assert.equal(snapshot(state).ropes.find(rope => rope.climber === 'flora').guideHand, null);
    for (let step = 0; step < 8; step++) update(state, .1);
    assert.equal(frame(namrata).column, 0);
  }
  const flora = state.actors.find(actor => actor.id === 'flora');
  cue(state, 'react', 'flora'); assert.equal(frame(flora).column, 1);
  cue(state, 'flora-look-down', 'flora'); speaker(state, 'Flora');
  assert.equal(frame(flora).column, 2); assert.equal(flora.pose, 'squatting');
});
test('Dinner, cooking and arrival are transient inside the same apartment', () => {
  const state = create('turin-apartment'); cue(state, 'carbonara');
  assert.equal(state.tableSeated, true); assert.equal(state.stove, 'stirring');
  const cook = state.actors.find(actor => actor.id === 'friso'), tool = pin(state, cook, 'tool');
  assert.ok(((tool.x - pan.x) / 25) ** 2 + ((tool.y - pan.y) / 9) ** 2 <= 1,
    'The complete stirring pose places the spoon inside the pan opening without moving the planted feet.');
  assert.deepEqual(plain(snapshot(state).protagonists.map(actor => actor.id).sort()), ['enrico', 'nur']);
  speaker(state, 'Friso');
  for (const actor of state.actors.filter(actor => actor.id.startsWith('graduate-'))) {
    assert.equal(actor.expression, 'concentrating'); assert.equal(actor.facing, 'left'); assert.ok(actor.gestureMs > 0);
  }
  cue(state, 'eggs-off-heat'); assert.equal(state.stove, 'off-heat');
  for (let step = 0; step < 20; step++) update(state, .1);
  assert.equal(state.actors.find(actor => actor.id === 'friso').pose, 'idle');
  assert.equal(state.stove, 'off-heat');
  cue(state, 'arrival-bags'); update(state, .1); assert.equal(state.arrivalVisible, true); assert.ok(state.bagsProgress > 0);
  cue(state, 'bags-down'); cue(state, 'section-end'); assert.equal(state.tableSeated, false);
  assert.equal(state.arrivalVisible, false); assert.equal(state.bags, true);
  assert.equal(status(state, 'carbonara').status, 'preserved-gap');
});

test('Arrival uses four complete registered bodies with held bags and a grounded release', () => {
  const phases = [0, .3, .6, 1].map(bagsProgress => arrivalSnapshot({ arrivalVisible: true, bagsProgress }));
  assert.deepEqual(phases.map(pose => pose.frame), [0, 1, 2, 3]);
  for (const pose of phases) {
    assert.deepEqual(plain(pose.feet), { x: 448, y: 837 });
    assert.equal(pose.scale, phases[0].scale, 'one scale for all poses');
    if (!pose.released) assert.deepEqual(plain(pose.bagGrip), plain(pose.hand), 'handle stays on its measured palm');
  }
  assert.ok(phases[0].bagBottom < phases[1].bagBottom && phases[1].bagBottom < phases[2].bagBottom, 'whole-body lowering carries the bags down');
  assert.equal(phases[2].bagBottom, phases[2].floorY);
  assert.equal(phases[3].bagBottom, phases[3].floorY);
  assert.deepEqual(plain(phases[3].bagGrip), plain(phases[2].bagGrip), 'release stays put while body rises');
  const image = { width: 1942, height: 809 }, draws = [], context = {
    save(){},restore(){},translate(){},scale(){},drawImage(...args){draws.push(args);},
  };
  for (const bagsProgress of [0, .3, .6, 1]) assert.equal(drawArrivalCharacter(context, { arrivalEnrico: image }, { arrivalVisible: true, bagsProgress }), true);
  assert.equal(draws.length, 4);assert.ok(draws.every(draw => draw[0] === image && draw.length === 9), 'one complete source region per frame');
  const state=create('turin-apartment');
  assert.equal(status(state,'arrival-bags').status,'enacted');assert.equal(status(state,'bags-down').status,'enacted');
});
test('Turin listeners face the actual speaker without moving their chair or floor contact', () => {
  const state = create('turin-apartment'); cue(state, 'carbonara');
  const contacts = plain(snapshot(state).protagonists.map(({ id, pelvis, floorContact, scale }) => ({ id, pelvis, floorContact, scale })));
  speaker(state, 'Friso'); assert.equal(tableFacing(state, 'nur'), 'left'); assert.equal(tableFacing(state, 'enrico'), 'left');
  speaker(state, 'Enrico'); assert.equal(tableFacing(state, 'nur'), 'right');
  speaker(state, 'Nur'); assert.equal(tableFacing(state, 'enrico'), 'left');
  assert.deepEqual(plain(snapshot(state).protagonists.map(({ id, pelvis, floorContact, scale }) => ({ id, pelvis, floorContact, scale }))), contacts);
  const castle = create('castle-top-rope'), original = snapshot(castle).holds;
  speaker(castle, 'Namrata'); assert.deepEqual(plain(snapshot(castle).holds), plain(original));
});
test('Independent game sessions never share mutable event or character state', () => {
  const first = create('castle-top-rope'), second = create('castle-top-rope');
  cue(first, 'rope-tighten'); update(first, .1); first.actors[0].position.x = -100;
  assert.equal(second.actors[0].position.x, 916); assert.equal(second.ropes[0].tension, .45);
});
test('Diagnostics cannot mutate live contact or rope state', () => {
  const state = create('castle-top-rope'), view = snapshot(state);
  view.actors[0].contact.x = -100; view.ropes[0].anchor.x = -100;
  assert.equal(state.actors[0].position.x, 916); assert.equal(state.ropes[0].anchor.x, topClips.yingruo.x);
});

fs.mkdirSync('tests/results/scripted-events', { recursive: true });
fs.writeFileSync('tests/results/scripted-events/supporting-report.json', JSON.stringify({ total: checks.length,
  passed: checks.filter(check => check.pass).length, checks }, null, 2));
if (checks.some(check => !check.pass)) process.exitCode = 1;
