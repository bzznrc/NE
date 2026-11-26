/** The one build-time YAML boundary shared by Vite, portable export and checks.
 * No parser or generated second dialogue file is shipped to the browser.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { parseDocument } from 'yaml';
import { GAME_SLUG, SCRIPT_SCHEMA } from '../src/core/identity.ts';

export const MASTER_SCRIPT_PATH = fileURLToPath(new URL('../src/content/story-script.yaml', import.meta.url));
export const scriptSourceHash = source => createHash('sha256').update(source, 'utf8').digest('hex');

function requireValue(condition, where, message) {
  if (!condition) throw new Error(`${where}: ${message}`);
}
const text = value => typeof value === 'string' && value.length > 0;
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);

export function parseMasterScript(source, filename = 'story-script.yaml', { requireBindings = true } = {}) {
  const document = parseDocument(source, { uniqueKeys: true, strict: true, prettyErrors: true });
  if (document.errors.length) throw new Error(`${filename}: ${document.errors.map(error => error.message).join('\n')}`);
  const data = document.toJS({ maxAliasCount: 0 });
  requireValue(object(data), filename, 'expected a document mapping');
  const legacyImport = !requireBindings && data.schema === 'no-expiration-date/dialogue-script/v1';
  requireValue(data.schema === SCRIPT_SCHEMA || legacyImport, filename, 'unsupported script schema');
  for (const key of ['title', 'script', 'description', 'source_note']) requireValue(text(data[key]), filename, `missing ${key}`);
  requireValue(Array.isArray(data.acts) && data.acts.length > 0, filename, 'expected acts');
  const sceneIds = new Set(), runtimeIds = new Set();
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
      if (requireBindings) {
        requireValue(text(scene.runtime_id) && !runtimeIds.has(scene.runtime_id), scenePath, 'missing or duplicate runtime_id');
        runtimeIds.add(scene.runtime_id);
      }
      requireValue(Array.isArray(scene.sections) && scene.sections.length > 0, scenePath, 'expected sections');
      const sectionIds = new Set();
      for (const section of scene.sections) {
        const sectionPath = `${scenePath} / ${section?.id ?? section?.title ?? 'section'}`;
        requireValue(object(section) && text(section.title) && typeof section.optional === 'boolean', sectionPath, 'invalid section');
        if (requireBindings) {
          requireValue(text(section.id) && !sectionIds.has(section.id), sectionPath, 'missing or duplicate section ID');
          sectionIds.add(section.id);
          requireValue(Array.isArray(section.interactions) && section.interactions.length > 0 && section.interactions.every(text), sectionPath, 'expected interaction IDs');
          requireValue(Array.isArray(section.memory_ids) && section.memory_ids.every(text), sectionPath, 'expected memory IDs (or an empty array)');
        }
        requireValue(Array.isArray(section.beats) && section.beats.length > 0, sectionPath, 'expected ordered beats');
        for (const [index, beat] of section.beats.entries()) {
          const beatPath = `${sectionPath} / beat ${index + 1}`;
          requireValue(object(beat) && ['dialogue', 'direction'].includes(beat.type) && text(beat.text), beatPath, 'invalid beat');
          if (beat.type === 'dialogue') requireValue(text(beat.speaker), beatPath, 'dialogue needs its exact speaker');
          if (beat.delivery !== undefined) requireValue(text(beat.delivery), beatPath, 'invalid delivery note');
          if (beat.optional !== undefined) requireValue(typeof beat.optional === 'boolean', beatPath, 'invalid optional flag');
          if (beat.action !== undefined) requireValue(beat.type === 'direction' && text(beat.action), beatPath, 'action must be a direction action ID');
          if (beat.action_options !== undefined) requireValue(beat.type === 'direction' && object(beat.action_options), beatPath, 'invalid action options');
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
