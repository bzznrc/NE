/** Read the same rectangles, scales and cast list that the renderer uses.
 * The pixel test can therefore catch a bad registration as well as a bad drawing. */
import vm from 'node:vm';
import { bundle } from './build-portable.mjs';
import { readMasterScriptSource } from './script-source.mjs';

const load = name => vm.runInNewContext(bundle('src/actors/' + name + '.ts'));
const { supportingArt, enricoBelay, storyPose, supportingArtAssets } = load('supportingArt');
const { supportingCharacters } = load('SupportingCharacters');
const { mealGuestArt } = load('mealGuestArt');
const { READING_ART } = load('ReadingAppearance');
const { appearanceAssets, CHARACTERS } = load('CharacterAppearance');
const { ICECREAM_ART } = load('IcecreamAppearance');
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
const names = Object.values(supportingCharacters).filter(c => c.art?.asset === 'storyPoses')
  .sort((a,b) => a.art.frames[0].source.y - b.art.frames[0].source.y ||
                 a.art.frames[0].source.x - b.art.frames[0].source.x).map(c => c.name);
names.push('Nur ears','Enrico ears','Friso ears','Ale ears','Enrico canal','Nur phone',
  'Nur interview','Nur rejection','Nur search','Enrico interview','Enrico rejection','Enrico search','Nur waiting');
names.forEach((name, i) => add(name, storyPose(i), i >= 18 && i <= 23 ? 'sofa' :
  [1,3,4,7].includes(i) ? 'costume' : 'floor'));
add('Read', READING_ART, 'seat');
add('Yugo', mealGuestArt.yugo, 'seat');
add('Natsumi', mealGuestArt.family, 'family');
add('Sushi', mealGuestArt.steal, 'family');
for (const [name, pose] of Object.entries(ICECREAM_ART.poses))
  samples.push([name+' cone', 'icecream-holding', {x:pose.x, y:0, w:ICECREAM_ART.width, h:ICECREAM_ART.height}, pose.bodyHeight, 'floor']);
for (const [name, pose] of Object.entries(COUCH_GAMING_ART.poses))
  samples.push([name+' TV', 'couch-gaming', pose.source, CHARACTERS[name].adultHeight/COUCH_GAMING_ART.sourceToLogical, 'seat']);
process.stdout.write(JSON.stringify({ samples, stages:n }));
