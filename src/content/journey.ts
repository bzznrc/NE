import type { SaveData } from '../core/types';
import { storyFlow } from './masterScript';

/** Places and revisits derive from the authored flow, never a second route. */
export interface JourneyStop {
  sceneId: string;
  flowIndex: number;
  place: string;
  visit?: string;
  previous?: string;
  next?: string;
}
const places: Record<string, string> = {
  'modena-2019': 'Modena', 'windsor-town': 'Windsor', 'windsor-long-walk': 'Windsor',
  'turin-square': 'Turin', 'turin-apartment': 'Turin', 'wembley-olympic-way': 'London',
  'vonder-apartment': 'London', 'vonder-common': 'London', 'castle-garden': 'London · The Castle',
  'castle-top-rope': 'London · The Castle', 'tokyo-night': 'Vietnam · Hanoi', 'osaka-sushi': 'Japan · Osaka',
  'toya-lake': 'Japan · Toya', 'toya-farm': 'Japan · Toya', 'tenerife-coast': 'Tenerife',
  'amsterdam-canal': 'Amsterdam', 'amsterdam-apartment': 'Amsterdam',
};
const stops = storyFlow.flatMap((step, flowIndex): JourneyStop[] => step.type === 'scene'
  ? [{ sceneId: step.runtime_id, flowIndex, place: places[step.runtime_id], visit: step.visit }] : []);
export const journeyStops: readonly JourneyStop[] = stops.map((stop, index) => ({ ...stop,
  previous: stops[index - 1]?.sceneId, next: stops[index + 1]?.sceneId,
}));
export function journeyStop(sceneId: string, flowIndex?: number): JourneyStop | undefined {
  return journeyStops.find(stop => stop.sceneId === sceneId && (flowIndex === undefined || stop.flowIndex === flowIndex));
}
/** Existing saves and the session Test toggle never gate known destinations. */
export function journeyUnlocked(sceneId: string, _progress?: unknown, _reviewMode?: boolean): boolean {
  return !!journeyStop(sceneId);
}

/** Pre-V3 bookmarks used positional indices. These two need more than a
 * setting lookup because one is a revisit and the other is a phone call. */
export function restoreFlow(progress: SaveData | null): SaveData | null {
  if (!progress) return null;
  const {sceneId, storyFlowIndex: index} = progress;
  if (sceneId === 'vonder-apartment' && index === 14)
    progress.storyFlowIndex = journeyStops.find(stop => stop.sceneId === sceneId && stop.visit === 'later-revisit')!.flowIndex;
  else if (sceneId === 'tenerife-coast' && index === 16)
    progress.storyFlowIndex = storyFlow.findIndex(step => step.type === 'interlude' && step.id === 'uniqlo-call');
  return progress;
}
