import type { Point, SaveData, SceneProgress, StorageLike } from '../core/types';
import { SAVE_KEY } from '../core/identity';

export { SAVE_KEY };
const LEGACY_SCHEMA6_KEY = 'no-expiration-date.v06';
const LEGACY_SCHEMA4_KEY = 'no-expiration-date.v04';
type RecordValue = Record<string, unknown>;

function isRecord(value: unknown): value is RecordValue {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function stringList(value: unknown): string[] | null {
  if (!Array.isArray(value) || !value.every(item => typeof item === 'string')) return null;
  return [...new Set(value as string[])];
}

function position(value: unknown): Point | undefined {
  if (!isRecord(value)) return undefined;
  if (typeof value.x !== 'number' || typeof value.y !== 'number') return undefined;
  return Number.isFinite(value.x) && Number.isFinite(value.y) ? { x: value.x, y: value.y } : undefined;
}

/** Schema stays at 6. Unknown stable IDs survive content revisions. */
export function decodeSave(value: unknown): SaveData | null {
  if (!isRecord(value) || value.version !== 6 || typeof value.sceneId !== 'string') return null;
  const visited = stringList(value.visited);
  const memories = stringList(value.memories);
  if (!visited || !memories || !isRecord(value.scenes)) return null;
  const scenes: Record<string, SceneProgress> = Object.create(null);
  for (const [id, entry] of Object.entries(value.scenes)) {
    if (!isRecord(entry) || typeof entry.completedConversation !== 'boolean') continue;
    const observations = stringList(entry.observations);
    if (!observations) continue;
    scenes[id] = { completedConversation: entry.completedConversation, observations, player: position(entry.player) };
    // Optional additive field: malformed script data never invalidates an old
    // scene, its memories, visits, observations or completed progression.
    const scriptSections = stringList(entry.scriptSections);
    if (scriptSections) scenes[id].scriptSections = scriptSections;
  }
  const result: SaveData = { version: 6, sceneId: value.sceneId, visited, memories, scenes };
  if (typeof value.storyFlowIndex === 'number' && Number.isSafeInteger(value.storyFlowIndex)
    && value.storyFlowIndex >= 0 && value.storyFlowIndex < 1000) result.storyFlowIndex = value.storyFlowIndex;
  const completedInterludes = stringList(value.completedInterludes);
  if (completedInterludes) result.completedInterludes = completedInterludes;
  // Additive schema6 data: no migration/wipe is required for absent old records.
  // Malformed/unknown score fields cannot discard memories or story visits.
  if (isRecord(value.activityBests)) {
    const bests: NonNullable<SaveData['activityBests']> = {};
    for (const kind of ['climb', 'canoe', 'surf', 'windsurf', 'platformer'] as const) {
      if (!Object.hasOwn(value.activityBests, kind)) continue;
      const score = value.activityBests[kind];
      if (typeof score === 'number' && Number.isSafeInteger(score) && score >= 0 && score <= 1_000_000)
        bests[kind] = score;
    }
    if (Object.keys(bests).length) result.activityBests = bests;
  }
  return result;
}

/** Explicit migration from the original single-scene save. */
export function migrateLegacySave(value: unknown): SaveData | null {
  if (!isRecord(value) || value.version !== 4 || value.sceneId !== 'modena-2019'
    || typeof value.completedConversation !== 'boolean') return null;
  return {
    version: 6, sceneId: 'modena-2019', visited: ['modena-2019'],
    memories: value.completedConversation ? ['modena-evenings'] : [],
    scenes: { 'modena-2019': {
      completedConversation: value.completedConversation,
      observations: stringList(value.observations) ?? [], player: position(value.player),
    } },
  };
}

function parse(raw: string | null | undefined): unknown {
  try { return raw ? JSON.parse(raw) : null; } catch { return null; }
}

/** Undefined means inaccessible; missing/corrupt content returns null instead. */
function read(storage: StorageLike, key: string): unknown {
  try { return parse(storage.getItem(key)); } catch { return undefined; }
}

export class SaveStore {
  constructor(readonly storage?: StorageLike) {}
  load(): SaveData | null {
    if (!this.storage) return null;
    const canonical = read(this.storage, SAVE_KEY);
    const current = decodeSave(canonical);
    if (current) return current;

    // Renaming the game does not change schema 6 or any stable content IDs.
    // The original keys remain read-only recovery copies, even after migration.
    const recovered = decodeSave(read(this.storage, LEGACY_SCHEMA6_KEY))
      ?? migrateLegacySave(read(this.storage, LEGACY_SCHEMA4_KEY));
    if (recovered && canonical !== undefined) this.save(recovered);
    // A blocked read must not overwrite an unseen, potentially newer save.
    // Quota/restriction failures still allow the recovered in-memory session.
    return recovered;
  }
  save(data: SaveData): boolean {
    try { this.storage?.setItem(SAVE_KEY, JSON.stringify(data)); return !!this.storage; }
    catch { return false; }
  }
}
