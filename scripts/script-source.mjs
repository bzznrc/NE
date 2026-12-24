/** The one build-time YAML boundary shared by Vite, portable export and checks.
 * No parser or generated second dialogue file is shipped to the browser.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { parseDocument } from 'yaml';
import { GAME_SLUG, SCRIPT_SCHEMA } from '../src/core/identity.ts';
import { photoGroups } from '../src/content/storyPhotos.ts';

export const MASTER_SCRIPT_PATH = fileURLToPath(new URL('../src/content/story-script-v4.yaml', import.meta.url));
export const scriptSourceHash = source => createHash('sha256').update(source, 'utf8').digest('hex');

function requireValue(condition, where, message) {
  if (!condition) throw new Error(`${where}: ${message}`);
}
const text = value => typeof value === 'string' && value.length > 0;
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);

export function parseMasterScript(source, filename = path.basename(MASTER_SCRIPT_PATH)) {
  const document = parseDocument(source, { uniqueKeys: true, strict: true, prettyErrors: true });
  if (document.errors.length) throw new Error(`${filename}: ${document.errors.map(error => error.message).join('\n')}`);
  const data = document.toJS({ maxAliasCount: 0 });
  requireValue(object(data), filename, 'expected a document mapping');
  requireValue(data.schema === SCRIPT_SCHEMA, filename, 'unsupported script schema');
  for (const key of ['title', 'script', 'description', 'source_note']) requireValue(text(data[key]), filename, `missing ${key}`);
  requireValue(Array.isArray(data.acts) && data.acts.length > 0, filename, 'expected acts');
  const sceneIds = new Set(), runtimeIds = new Set();
  const unboundPhotos = new Set(Object.keys(photoGroups));
  let sceneCount = 0;
  for (const act of data.acts) {
    const actPath = `${filename} / ${act?.id ?? 'act'}`;
    requireValue(object(act) && text(act.id) && text(act.title), actPath, 'invalid act');
    requireValue(Array.isArray(act.scenes) && act.scenes.length > 0, actPath, 'expected scenes');
    for (const scene of act.scenes) {
      const scenePath = `${actPath} / ${scene?.id ?? 'scene'}`;
      requireValue(object(scene) && text(scene.id) && text(scene.title) && Number.isInteger(scene.number), scenePath, 'invalid scene');
      requireValue(!sceneIds.has(scene.id), scenePath, 'duplicate semantic scene ID');
      sceneIds.add(scene.id); sceneCount++;
      requireValue(text(scene.runtime_id) && !runtimeIds.has(scene.runtime_id), scenePath, 'missing or duplicate runtime_id');
      runtimeIds.add(scene.runtime_id);
      if (scene.activity_completion !== undefined) {
        const ending = scene.activity_completion;
        requireValue(object(ending) && (ending.kind === 'platformer' && scene.runtime_id === 'vonder-apartment'
          || ending.kind === 'climb' && scene.runtime_id === 'castle-top-rope'), scenePath, 'invalid activity completion');
        if (ending.dialogue !== undefined) requireValue(object(ending.dialogue) && text(ending.dialogue.speaker)
          && text(ending.dialogue.text), scenePath, 'invalid activity completion dialogue');
      }
      requireValue(Array.isArray(scene.sections), scenePath, 'expected sections');
      const sectionIds = new Set();
      for (const section of scene.sections) {
        const sectionPath = `${scenePath} / ${section?.id ?? section?.title ?? 'section'}`;
        requireValue(object(section) && text(section.title) && typeof section.optional === 'boolean', sectionPath, 'invalid section');
        requireValue(['approved', 'provisional', 'wip', 'tbd'].includes(section.review_status), sectionPath, 'invalid review_status');
        if (section.gameplay !== undefined) requireValue(object(section.gameplay)
          && ['approved', 'provisional', 'wip', 'tbd'].includes(section.gameplay.status) && text(section.gameplay.kind), sectionPath, 'invalid gameplay brief');
        requireValue(text(section.id) && !sectionIds.has(section.id), sectionPath, 'missing or duplicate section ID');
        sectionIds.add(section.id);
        requireValue(['entry', 'action', 'exit'].includes(section.trigger) && section.onward === undefined,
          sectionPath, 'expected an entry, action or exit trigger');
        requireValue(!section.optional || section.trigger === 'action', sectionPath, 'optional sections need a player action');
        requireValue(Array.isArray(section.beats) && section.beats.length > 0, sectionPath, 'expected ordered beats');
        const replayable = section.trigger === 'entry' && section.beats.some(beat => beat.entry_only);
        requireValue(Array.isArray(section.interactions) && section.interactions.every(text)
          && section.interactions.length === (section.trigger === 'action' || replayable ? 1 : 0),
          sectionPath, 'only player actions and replayable entries have a button');
        requireValue(Array.isArray(section.memory_ids) && section.memory_ids.length === 0, sectionPath, 'picture collection rewards are retired; expected an empty memory_ids array');
        if (['wip', 'tbd'].includes(section.review_status)) requireValue(section.beats.every(beat => beat.type === 'direction'), sectionPath, 'WIP/TBD sections cannot supply unapproved speech');
        for (const [index, beat] of section.beats.entries()) {
          const beatPath = `${sectionPath} / beat ${index + 1}`;
          requireValue(object(beat) && ['dialogue', 'direction'].includes(beat.type) && text(beat.text), beatPath, 'invalid beat');
          if (beat.type === 'dialogue') requireValue(text(beat.speaker), beatPath, 'dialogue needs its exact speaker');
          if (beat.entry_only !== undefined) requireValue(beat.entry_only === true && beat.type === 'dialogue'
            && section.trigger === 'entry' && section.interactions.length === 1, beatPath, 'entry-only dialogue needs a replayable entry section');
          if (beat.delivery !== undefined) requireValue(text(beat.delivery), beatPath, 'invalid delivery note');
          if (beat.optional !== undefined) requireValue(typeof beat.optional === 'boolean', beatPath, 'invalid optional flag');
          if (beat.action !== undefined) requireValue(beat.type === 'direction' && text(beat.action), beatPath, 'action must be a direction action ID');
          if (beat.action_options !== undefined) requireValue(beat.type === 'direction' && object(beat.action_options), beatPath, 'invalid action options');
          if (beat.action_options?.cue === 'ending') requireValue(beat.action === 'pause' && text(beat.action_options.display)
            && scene.runtime_id === 'amsterdam-apartment' && index === section.beats.length - 1,
            beatPath, 'the closing title must end the Amsterdam apartment sequence');
          if (beat.action === 'bench-read') requireValue(Number.isFinite(beat.action_options?.duration_ms)
            && beat.action_options.duration_ms > 0, beatPath, 'reading needs a positive duration');
          if (beat.action === 'memory-photo') {
            const { cue, captions } = beat.action_options ?? {};
            requireValue(unboundPhotos.delete(cue), beatPath, 'unknown or repeated illustration group');
            requireValue(section.trigger !== 'action' && index === section.beats.length - 1
              && beat.action_options.on_exit === undefined, beatPath, 'illustrations close an entry or exit section');
            requireValue(cue === 'osaka' ? Array.isArray(captions) && captions.length === photoGroups.osaka.length
              && captions.every((year, i) => text(year) && photoGroups.osaka[i] === 'osaka-' + year) : captions === undefined,
              beatPath, 'only Osaka has year captions, in chronological order');
          }
          if (beat.stage !== undefined) {
            requireValue(beat.type === 'dialogue' && object(beat.stage), beatPath, 'staging metadata must belong to dialogue');
            requireValue(text(beat.stage.cue) || text(beat.stage.meal), beatPath, 'staging needs a cue or meal phase');
            if (beat.stage.actor !== undefined) requireValue(text(beat.stage.actor), beatPath, 'invalid stage actor');
            if (beat.stage.meal !== undefined) requireValue(['idle','phone-pass','phone-use','care','eat','drink','look'].includes(beat.stage.meal), beatPath, 'invalid meal phase');
            if (beat.stage.duration_ms !== undefined) requireValue(Number.isFinite(beat.stage.duration_ms) && beat.stage.duration_ms > 0, beatPath, 'invalid stage duration_ms');
          }
        }
      }
    }
  }
  requireValue(sceneCount === 17, filename, `expected all 17 existing settings, found ${sceneCount}`);
  requireValue(!unboundPhotos.size, filename, `missing illustration groups: ${[...unboundPhotos].join(', ')}`);
  requireValue(data.revision === 'v4', filename, 'expected V4 revision');
  requireValue(Array.isArray(data.interludes) && data.interludes.length === 3, filename, 'expected three non-explorable interludes');
  const interludeIds = new Set();
  for (const interlude of data.interludes) {
    requireValue(object(interlude) && text(interlude.id) && text(interlude.title)
      && interlude.kind === 'non_explorable' && Array.isArray(interlude.beats) && interlude.beats.length > 0,
      filename, 'invalid interlude');
    requireValue(!interludeIds.has(interlude.id), filename, 'duplicate interlude ID');
    interludeIds.add(interlude.id);
    for (const beat of interlude.beats) requireValue(object(beat) && ['dialogue','direction'].includes(beat.type)
      && text(beat.text) && (beat.type !== 'dialogue' || text(beat.speaker)), filename, 'invalid interlude beat');
  }
  requireValue(Array.isArray(data.story_flow) && data.story_flow.length > 0, filename, 'missing story_flow');
  const scenes = data.acts.flatMap(act => act.scenes), covered = new Set();
  const assigned = new Set(), visits = new Set();
  for (const [index, step] of data.story_flow.entries()) {
    requireValue(object(step) && ['scene', 'interlude'].includes(step.type), filename, 'invalid story_flow step');
    if (step.type === 'interlude') {
      requireValue(interludeIds.has(step.id), filename, 'unknown story_flow interlude');
      interludeIds.delete(step.id);
      const end = data.interludes.find(item => item.id === step.id).beats.at(-1);
      const next = data.story_flow[index + 1];
      requireValue(data.story_flow[index - 1]?.type === 'scene' && next?.type === 'scene'
        && end.action === 'transition' && end.action_options?.runtime_id === next.runtime_id,
        filename, 'interlude must connect consecutive visits');
      continue;
    }
    const scene = scenes.find(scene => scene.runtime_id === step.runtime_id);
    requireValue(!!scene && Array.isArray(step.sections) && (step.sections.length > 0 || scene.sections.length === 0), filename, 'unknown story_flow setting or missing sections');
    const key = step.runtime_id + '/' + (step.visit ?? '');
    requireValue(!visits.has(key), filename, 'duplicate visit ' + key);
    visits.add(key);
    covered.add(step.runtime_id);
    let phase = 'entry';
    for (const id of step.sections) {
      const identity = step.runtime_id + '/' + id;
      requireValue(!assigned.has(identity), filename, 'duplicate flow binding ' + identity);
      const section = scene.sections.find(item => item.id === id);
      requireValue(section, filename, 'unknown story_flow section ' + identity);
      requireValue(phase !== 'exit' && (phase === 'entry' || section.trigger !== 'entry'),
        filename, 'visits must run entries, then actions, then one exit at most');
      phase = section.trigger;
      assigned.add(identity);
    }
  }
  requireValue(covered.size === 17, filename, 'story_flow must cover all 17 existing settings');
  requireValue(!interludeIds.size && visits.size === 18
    && scenes.every(scene => scene.sections.every(section => assigned.has(scene.runtime_id + '/' + section.id))),
    filename, 'story_flow must bind all visits, interludes and sections exactly once');
  return data;
}

export function readMasterScriptSource(file = MASTER_SCRIPT_PATH) {
  const source = new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(file));
  return { source, document: parseMasterScript(source, file), sourceHash: scriptSourceHash(source) };
}
export function readMasterScript(file = MASTER_SCRIPT_PATH) {
  return readMasterScriptSource(file).document;
}
export function yamlModuleCode(source, filename = MASTER_SCRIPT_PATH) {
  return `export const sourceHash=${JSON.stringify(scriptSourceHash(source))};\nexport default ${JSON.stringify(parseMasterScript(source, filename))};\n`;
}
export function masterScriptPlugin() {
  return {
    name: `${GAME_SLUG}-master-script`,
    enforce: 'pre',
    transform(source, id) {
      if (path.resolve(id.split('?')[0]) !== MASTER_SCRIPT_PATH) return null;
      return { code: yamlModuleCode(source, id), map: null };
    },
  };
}
