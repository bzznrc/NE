import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { bundle } from './build-portable.mjs';

const { supportingCharacters: cast, createSupportingPresentation: create, updateSupportingPresentation: update,
  cueSupporting: cue, setSupportingSpeaker: speaker, supportingSnapshot: snapshot,
  supportingFrame: frame, supportingActorScale: scale, supportingMirror: mirror, supportingPin: pin,
  supportingCueStatus: status, TURIN_PAN: pan,
  CASTLE_TOP_CLIPS: topClips } = vm.runInNewContext(bundle('src/actors/SupportingCharacters.ts'));
const { mealGuestArt } = vm.runInNewContext(bundle('src/actors/mealGuestArt.ts'));
const checks = [];
function test(name, run) {
  try { run(); checks.push({ name, pass: true }); console.log('PASS', name); }
  catch (error) { checks.push({ name, pass: false, error: String(error) }); console.error('FAIL', name, error); }
}
const plain = value => JSON.parse(JSON.stringify(value));

test('Supporting identities are stable and never alias either protagonist', () => {
  assert.equal(new Set(Object.values(cast).map(character => character.id)).size, Object.keys(cast).length);
  for (const [id, character] of Object.entries(cast)) {
    assert.equal(id, character.id); assert.ok(character.name);
    assert.ok(!['nur', 'enrico'].includes(id));
    assert.ok(!['nur', 'enrico'].includes(character.art?.asset));
  }
});
test('Turin references and pending cast remain explicit', () => {
  assert.equal(cast.yingruo.referenceStatus, 'provided'); assert.equal(cast.namrata.referenceStatus, 'provided');
  for (const id of ['friso','ale']) {
    assert.equal(cast[id].referenceStatus, 'provided'); assert.equal(cast[id].artStatus, 'reference-draft');
  }
  assert.equal(cast.flora.referenceStatus, 'provided');
  assert.equal(cast['yingruo-belayer'].name, 'Alessia');
  assert.equal(cast['yingruo-belayer'].referenceStatus, 'provided');
  assert.equal(cast['yingruo-belayer'].artStatus, 'reference-draft');
  for (const id of ['yugo', 'natsumi', 'naru']) {
    assert.equal(cast[id].referenceStatus, 'existing-approved-art');
    assert.equal(cast[id].artStatus, 'reference-draft', 'New meal drawings do not inherit approval from their older art references');
    assert.ok(cast[id].visualSpecification);
  }
});
test('Osaka guest gestures share the Castle head proportions and a stable seated reach to the floor', () => {
  // Crown, chin and near sole in the finished source drawings (native pixels).
  for (const [sheet, crown, chin, sole] of [
    [mealGuestArt.yugo, 13, 201, 702], [mealGuestArt.family, 30, 219, 687],
    [mealGuestArt.steal, 30, 219, 687],
  ]) {
    for (const frame of sheet.frames) {
      const sourceToLogical = frame.height / frame.source.h;
      const head = (chin - crown) * sourceToLogical;
      assert.ok(head >= 58 && head <= 63, sheet.asset + ' head at the reference adult scale');
      const seatToSole = sole * sourceToLogical - frame.pins.pelvis.y;
      assert.ok(seatToSole >= 62 && seatToSole <= 69, sheet.asset + ' seated leg reach');
    }
  }
});
test('Alessia belays Yingruo from a registered complete stance', () => {
  const castle = create('castle-top-rope'); cue(castle, 'flora-squat');
  const alessia = snapshot(castle).actors.find(actor => actor.id === 'yingruo-belayer');
  assert.equal(alessia.name, 'Alessia');
  assert.equal(alessia.provisionalPins, false);
  assert.equal(alessia.pose, 'belaying'); assert.equal(alessia.visible, true);
  assert.equal(status(castle, 'rope-tighten').status, 'enacted');
  cue(castle, 'react', 'flora'); assert.equal(castle.actors.find(actor => actor.id === 'flora').pose, 'squatting');
  assert.equal(status(castle, 'react').status, cast.flora.art ? 'enacted' : 'preserved-gap');
  assert.equal(status(castle, 'misspelled-cue').status, 'preserved-gap');
});
test('Same-plane relative heights are applied exactly once', () => {
  const castle = create('castle-top-rope'), ying = castle.actors.find(actor => actor.id === 'yingruo');
  const namrata = { ...ying, id: 'namrata' };
  assert.ok(Math.abs(scale(castle, ying) / scale(castle, namrata) - 232 / 208) < 1e-12);
  assert.ok(Math.abs(snapshot(castle).actors.find(actor => actor.id === 'yingruo').uprightEquivalentHeight - 190 * 232 / 208) < 1e-9);
});
test('Every registered pose preserves source aspect ratio and contact origin', () => {
  for (const character of Object.values(cast).filter(character => character.art)) {
    if (character.art.asset === 'storyPoses' || character.id === 'yingruo-belayer') assert.equal(character.art.frames.length, 1);
    else assert.ok(character.art.frames.length >= 3);
    for (const source of character.art.frames) {
      assert.ok(source.source.w > 0 && source.source.h > 0 && source.width > 0 && source.height > 0);
      assert.ok(Math.abs(source.width / source.source.w - source.height / source.source.h) < .001);
      assert.ok(source.pins.feet);
      if (character.id === 'yingruo') assert.ok(source.pins.harness);
      if (character.id === 'namrata' || character.id === 'yingruo-belayer') {
        assert.ok(source.pins.harness && source.pins.brakeHand && (source.pins.guideHand || source.pins.gestureHand));
        assert.ok(source.pins.brakeHand.y > source.pins.harness.y, 'The brake hand remains below the device in every pose.');
      }
    }
  }
  for (const scene of ['castle-top-rope', 'turin-apartment', 'vonder-common']) {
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
      assert.equal(rope.artPending, false);
      assert.equal(rope.tail.y, belayer.position.y + 2);
      assert.ok(rope.brakeHand.y > rope.device.y);
      assert.ok(rope.guideHand === null || rope.guideHand.y < rope.device.y);
      const segments = rope.segments.filter(segment => segment.rendered);
      assert.deepEqual(plain(segments[0].from), plain(rope.harness));
      for (let i = 0; i < segments.length - 1; i++) {
        assert.deepEqual(plain(segments[i].to), plain(segments[i + 1].from));
      }
      assert.deepEqual(plain(segments.at(-1).to), plain(rope.tail));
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

test('Live ropes share the registered top clips and leave space around each belayer', () => {
  const state=create('castle-top-rope');
  assert.deepEqual(plain(state.ropes.map(rope=>rope.anchor)),[{x:898,y:206},{x:1162,y:226}]);
  assert.deepEqual(plain(state.ropes[0].anchor),plain(topClips.yingruo));
  assert.deepEqual(plain(state.ropes[1].anchor),plain(topClips.flora));
  const actors=plain(state.actors.map(actor=>({id:actor.id,position:actor.position})));
  assert.deepEqual(actors,[{id:'yingruo',position:{x:900,y:418}},{id:'flora',position:{x:1162,y:492}},
    {id:'namrata',position:{x:1268,y:820}},{id:'yingruo-belayer',position:{x:1056,y:802}}]);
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
test('Friso stirs from his fixed position and reacts without seating the couple', () => {
  const state = create('turin-apartment');
  cue(state, 'carbonara');
  assert.equal(state.stove, 'stirring');
  const cook = state.actors.find(actor => actor.id === 'friso');
  const tool = pin(state, cook, 'tool'), feet = plain(pin(state, cook, 'feet'));
  assert.ok(((tool.x - pan.x) / 24) ** 2 + ((tool.y - pan.y) / 5) ** 2 <= 1,'spoon enters the sauce');
  assert.ok(pan.x+24<=246 && pan.y+13>=452 && pan.y+13<=456,'base rests on the painted counter');
  const position=plain(snapshot(state).pan);
  cue(state, 'eggs-off-heat');
  assert.equal(state.stove, 'off-heat');
  assert.deepEqual(plain(snapshot(state).pan),position,'switching off the heat leaves the pan in place');
  assert.deepEqual(plain(pin(state, cook, 'feet')), feet);
  for (let step = 0; step < 20; step++) update(state, .1);
  assert.equal(cook.pose, 'idle');
  assert.equal(status(state, 'carbonara').status, 'enacted');
});
test('Friso keeps both soles on the parquet across all three kitchen poses', () => {
  const state = create('turin-apartment'), cook = state.actors.find(actor => actor.id === 'friso');
  // Left toe and right sole measured in the three full-size source drawings.
  const soles = [
    { pose: 'idle', facing: 'left', left: 100, right: 148 },
    { pose: 'cooking', facing: 'left', left: 385, right: 433 },
    { pose: 'gesturing', facing: 'right', left: 612, right: 660 },
  ];
  const baseline = [];
  for (const { pose, facing, left, right } of soles) {
    cook.pose = pose;
    cook.facing = facing;
    const drawing = frame(cook);
    const sourceScale = drawing.width / drawing.source.w;
    const worldScale = scale(state, cook);
    for (const [index, [x, y]] of [[left, 411], [right, 414]].entries()) {
      const localX = (x - drawing.source.x) * sourceScale - drawing.pins.feet.x;
      const localY = (y - drawing.source.y) * sourceScale - drawing.pins.feet.y;
      const worldX = cook.position.x + localX * worldScale * mirror(cook);
      const worldY = cook.position.y + localY * worldScale;
      // The bookcase toe kick meets the parquet at (250,598) and (330,562).
      const floorEdgeY = 598 - (worldX - 250) * 36 / 80;
      assert.ok(worldX >= 250 && worldY > floorEdgeY + 24, pose + ' shoe clears the painted cabinet');
      const sole = baseline[index] ??= { x: worldX, y: worldY };
      assert.ok(Math.hypot(worldX - sole.x, worldY - sole.y) < 1, pose + ' keeps the planted shoe in place');
    }
  }
});
test('Speaking changes expression without moving protected Castle wall contacts', () => {
  const castle = create('castle-top-rope'), original = snapshot(castle).holds;
  speaker(castle, 'Namrata'); assert.deepEqual(plain(snapshot(castle).holds), plain(original));
});
test('Independent game sessions never share mutable event or character state', () => {
  const first = create('castle-top-rope'), second = create('castle-top-rope');
  cue(first, 'rope-tighten'); update(first, .1); first.actors[0].position.x = -100;
  assert.equal(second.actors[0].position.x, 900); assert.equal(second.ropes[0].tension, .45);
});
test('Diagnostics cannot mutate live contact or rope state', () => {
  const state = create('castle-top-rope'), view = snapshot(state);
  view.actors[0].contact.x = -100; view.ropes[0].anchor.x = -100;
  assert.equal(state.actors[0].position.x, 900); assert.equal(state.ropes[0].anchor.x, topClips.yingruo.x);
});

fs.mkdirSync('tests/results/scripted-events', { recursive: true });
fs.writeFileSync('tests/results/scripted-events/supporting-report.json', JSON.stringify({ total: checks.length,
  passed: checks.filter(check => check.pass).length, checks }, null, 2));
if (checks.some(check => !check.pass)) process.exitCode = 1;
