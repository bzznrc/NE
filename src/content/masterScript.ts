import document, { sourceHash } from './story-script-v4.yaml';
import type { SceneContent, SceneDefinition, ScriptDocument } from '../core/types';
import { ScriptedStory } from './ScriptedStory';

/** Use the V4 beats directly for both the story player and its diagnostics. */
const masterScript = document as ScriptDocument;
const scripts = new Map(masterScript.acts.flatMap(act =>
  act.scenes.map(scene => [scene.runtime_id, scene] as const)));
export const storyFlow = masterScript.story_flow;
export const interludes = masterScript.interludes;

export function attachMasterScript(definition: SceneDefinition): SceneContent {
  const script = scripts.get(definition.location.id);
  if (!script) throw new Error(`Missing master script for ${definition.location.id}`);
  const interactions = new Map(definition.location.interactions.map(action => [action.id, action]));
  const memories = new Set(definition.memories.map(memory => memory.id));
  const spokenSets = new Set<string>();
  for (const section of script.sections) {
    const fingerprint = JSON.stringify(section.beats.filter(beat => beat.type === 'dialogue')
      .map(beat => [beat.speaker, beat.text, beat.delivery]));
    if (fingerprint !== '[]') {
      if (spokenSets.has(fingerprint)) throw new Error(`${script.runtime_id}/${section.id}: repeated dialogue outcome`);
      spokenSets.add(fingerprint);
    }
    for (const id of section.interactions) {
      const action = interactions.get(id);
      if (!action) throw new Error(`${script.runtime_id}/${section.id}: unknown interaction ${id}`);
      if (action.sequence) throw new Error(`${script.runtime_id}/${section.id}: interaction ${id} already owns another section`);
      action.sequence = section.id;
    }
    for (const id of section.memory_ids ?? []) if (!memories.has(id)) throw new Error(`${script.runtime_id}/${section.id}: unknown memory ${id}`);
  }
  for (const action of interactions.values()) {
    if (action.action !== 'activity' && !action.sequence) throw new Error(`${script.runtime_id}: unbound interaction ${action.id}`);
  }
  return {
    ...definition,
    script,
    story: new ScriptedStory(script, sourceHash),
  };
}
