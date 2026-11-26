import document, { sourceHash } from './story-script.yaml';
import type { SceneContent, SceneDefinition, RuntimeScript, ScriptDocument } from '../core/types';
import { ScriptedStory } from './ScriptedStory';

/** Story text and beat order exist only in story-script.yaml. All derived views
 * below point to those parsed beats; none is a hand-maintained dialogue copy. */
export const masterScript = document as ScriptDocument;
export const masterScriptHash = sourceHash;
export const scriptScenes: RuntimeScript[] = masterScript.acts.flatMap(act => act.scenes);

export function attachMasterScript(definition: SceneDefinition): SceneContent {
  const act = masterScript.acts.find(candidate => candidate.scenes.some(scene => scene.runtime_id === definition.location.id));
  const script = act?.scenes.find(scene => scene.runtime_id === definition.location.id);
  if (!act || !script) throw new Error(`Missing master script for ${definition.location.id}`);
  const interactions = new Set(definition.location.interactions.map(interaction => interaction.id));
  const memories = new Set(definition.memories.map(memory => memory.id));
  for (const section of script.sections) {
    for (const id of section.interactions) if (!interactions.has(id)) throw new Error(`${script.runtime_id}/${section.id}: unknown interaction ${id}`);
    for (const id of section.memory_ids ?? []) if (!memories.has(id)) throw new Error(`${script.runtime_id}/${section.id}: unknown memory ${id}`);
  }
  for (const interaction of definition.location.interactions) {
    const section = script.sections.find(candidate => candidate.interactions.includes(interaction.id));
    if (section) interaction.sequence = section.id;
    else delete interaction.sequence;
  }
  return {
    ...definition,
    script,
    introduction: script.title,
    objective: script.sections.find(section => !section.optional)?.title ?? script.title,
    phase: act.title,
    dialogues: Object.fromEntries(script.sections.map(section => [section.id, {
      id: section.id, title: section.title, optional: section.optional, beats: section.beats,
      lines: section.beats.filter(beat => beat.type === 'dialogue'),
    }])),
    story: new ScriptedStory(script, masterScriptHash),
  };
}
