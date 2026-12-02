import document, { sourceHash } from './story-script-v2.yaml';
import type { SceneContent, SceneDefinition, RuntimeScript, ScriptDocument } from '../core/types';
import { ScriptedStory } from './ScriptedStory';

/** Story text and beat order exist only in story-script-v2.yaml. All derived views
 * below point to those parsed beats; none is a hand-maintained dialogue copy. */
export const masterScript = document as ScriptDocument;
export const masterScriptHash = sourceHash;
export const scriptScenes: RuntimeScript[] = masterScript.acts.flatMap(act => act.scenes);
export const storyFlow = masterScript.story_flow;
export const interludes = masterScript.interludes;

export function attachMasterScript(definition: SceneDefinition): SceneContent {
  const act = masterScript.acts.find(candidate => candidate.scenes.some(scene => scene.runtime_id === definition.location.id));
  const script = act?.scenes.find(scene => scene.runtime_id === definition.location.id);
  if (!act || !script) throw new Error(`Missing master script for ${definition.location.id}`);
  const interactions = new Set(definition.location.interactions.map(interaction => interaction.id));
  const memories = new Set(definition.memories.map(memory => memory.id));
  const bound = new Set<string>(), spokenSets = new Set<string>();
  for (const section of script.sections) {
    if (section.interactions.length !== 1) throw new Error(`${script.runtime_id}/${section.id}: one point must own one source section`);
    const fingerprint = JSON.stringify(section.beats.filter(beat => beat.type === 'dialogue')
      .map(beat => [beat.speaker, beat.text, beat.delivery]));
    if (fingerprint !== '[]') {
      if (spokenSets.has(fingerprint)) throw new Error(`${script.runtime_id}/${section.id}: repeated dialogue outcome`);
      spokenSets.add(fingerprint);
    }
    for (const id of section.interactions) {
      if (bound.has(id)) throw new Error(`${script.runtime_id}/${section.id}: interaction ${id} already owns another section`);
      bound.add(id);
    }
    for (const id of section.interactions) if (!interactions.has(id)) throw new Error(`${script.runtime_id}/${section.id}: unknown interaction ${id}`);
    for (const id of section.memory_ids ?? []) if (!memories.has(id)) throw new Error(`${script.runtime_id}/${section.id}: unknown memory ${id}`);
  }
  for (const interaction of definition.location.interactions) {
    const section = script.sections.find(candidate => candidate.interactions.includes(interaction.id));
    if (section) interaction.sequence = section.id;
    else throw new Error(`${script.runtime_id}: retired or unbound interaction ${interaction.id}`);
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
    story: new ScriptedStory(script, masterScriptHash, storyFlow.filter(step => step.type === 'scene' && step.runtime_id === script.runtime_id)
      .flatMap(step => step.type === 'scene' ? step.sections : [])),
  };
}
