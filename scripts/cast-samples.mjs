/** Read the same rectangles, scales and cast list that the renderer uses.
 * The pixel test can therefore catch a bad registration as well as a bad drawing. */
import vm from 'node:vm';
import { bundle } from './build-portable.mjs';
import { readMasterScriptSource } from './script-source.mjs';

const load = name => vm.runInNewContext(bundle('src/actors/' + name + '.ts'));
const { supportingArt, enricoBelay, storyPose, supportingArtAssets } = load('supportingArt');
const { supportingCharacters, createSupportingPresentation } = load('SupportingCharacters');
const { mealGuestArt } = load('mealGuestArt');
const { READING_ART } = load('ReadingAppearance');
const { appearanceAssets, CHARACTERS } = load('CharacterAppearance');
const { ICECREAM_ART } = load('IcecreamAppearance');
const { ATLAS_SCALE } = load('castProportions');
const { COUCH_GAMING_ART } = load('CouchAppearance');
const { document } = readMasterScriptSource();
const scenes = document.acts.flatMap(a => a.scenes);
const n = scenes.find(s => s.runtime_id === 'turin-apartment').sections
  .flatMap(s => s.beats).find(b => b.action === 'timelapse').action_options.frames;
const files = { ...supportingArtAssets, ...appearanceAssets, mealYugo: 'meal-yugo',
  mealFamily: 'meal-family', mealFamilySteal: 'meal-family-steal' };
const samples = [];
function add(label, sheet, kind = 'floor') {
  for (const { column, source } of sheet.frames) {
    samples.push([label + (sheet.frames.length > 1 ? ' ' + column : ''),
      files[sheet.asset].split('/').pop().split('.')[0], source, sheet.uprightSourceHeight, kind]);
  }
}
for (const [id, sheet] of Object.entries(supportingArt))
  add(supportingCharacters[id].name, sheet, ['flora', 'yingruo'].includes(id) ? 'wall' : 'floor');
add('Enrico belay', enricoBelay);
for (const [label, id] of [['Nur party','nur'], ['Enrico party','enrico']])
  samples.push([label, id, { x:0, y:0, w:352, h:512 }, CHARACTERS[id].adultHeight * 2, 'floor']);
// Follow the registered cell directly. New guests can occupy later rows
// without shifting the dinner, street and sofa samples into the wrong cells.
const party = new Set(createSupportingPresentation('vonder-common').actors.map(actor => actor.id));
const partyHeights = { 'Nur party': CHARACTERS.nur.adultHeight, 'Enrico party': CHARACTERS.enrico.adultHeight };
const longCostumes = new Set(['sophie', 'jonathan', 'lily', 'mathilde', 'shradha', 'alessia', 'fede']);
for (const person of Object.values(supportingCharacters)) {
  if (person.art?.asset !== 'storyPoses') continue;
  const name = person.id === 'alessia' ? 'Alessia party' : person.name;
  if (party.has(person.id)) partyHeights[name] = person.adultHeight;
  add(name, person.art, longCostumes.has(person.id) ? 'costume' : 'floor');
}
const otherPoses = ['Nur ears','Enrico ears','Friso ears','Ale ears','Enrico canal','Nur phone',
  'Nur interview','Nur rejection','Nur search','Enrico interview','Enrico rejection','Enrico search','Nur waiting'];
otherPoses.forEach((name, i) => add(name, storyPose(12 + i), i >= 6 && i <= 11 ? 'sofa' : 'floor'));
add('Read', READING_ART, 'seat');
add('Yugo', mealGuestArt.yugo, 'seat');
add('Natsumi', mealGuestArt.family, 'family');
add('Sushi', mealGuestArt.steal, 'family');
for (const [name, pose] of Object.entries(ICECREAM_ART.poses))
  samples.push([name+' cone', 'icecream-holding', {x:pose.x, y:0, w:ICECREAM_ART.width, h:ICECREAM_ART.height}, pose.bodyHeight, 'floor']);
for (const [name, pose] of Object.entries(COUCH_GAMING_ART.poses))
  samples.push([name+' TV', 'couch-gaming', pose.source, CHARACTERS[name].adultHeight/(COUCH_GAMING_ART.sourceToLogical*ATLAS_SCALE[name]), 'seat']);
const castHeights = Object.fromEntries(Object.values(supportingCharacters).map(p => [p.name, p.adultHeight]));
castHeights.Nur = CHARACTERS.nur.adultHeight;
castHeights.Enrico = CHARACTERS.enrico.adultHeight;
process.stdout.write(JSON.stringify({ samples, stages:n, partyHeights, castHeights }));
