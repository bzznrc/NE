/** A temporary review itinerary, authored independently from the asset registry.
 * Japan reunions are composite scenes; this is not a claim about final trip dates.
 * Tenerife stays an optional branch and never blocks the Amsterdam home.
 */
export interface JourneyStop {
  sceneId: string;
  place: string;
  previous?: string;
  next?: string;
  optional?: boolean;
}

export const journeyStops: readonly JourneyStop[] = [
  { sceneId: 'modena-2019', place: 'Modena', next: 'windsor-town' },
  { sceneId: 'windsor-town', place: 'Windsor', previous: 'modena-2019', next: 'windsor-long-walk' },
  { sceneId: 'windsor-long-walk', place: 'Windsor', previous: 'windsor-town', next: 'turin-square' },
  { sceneId: 'turin-square', place: 'Turin', previous: 'windsor-long-walk', next: 'turin-apartment' },
  { sceneId: 'turin-apartment', place: 'Turin', previous: 'turin-square', next: 'wembley-olympic-way' },
  { sceneId: 'wembley-olympic-way', place: 'London', previous: 'turin-apartment', next: 'vonder-apartment' },
  { sceneId: 'vonder-apartment', place: 'London', previous: 'wembley-olympic-way', next: 'vonder-common' },
  { sceneId: 'vonder-common', place: 'London', previous: 'vonder-apartment', next: 'castle-garden' },
  { sceneId: 'castle-garden', place: 'London', previous: 'vonder-common', next: 'castle-top-rope' },
  { sceneId: 'castle-top-rope', place: 'London', previous: 'castle-garden', next: 'tokyo-night' },
  { sceneId: 'tokyo-night', place: 'Japan · Tokyo', previous: 'castle-top-rope', next: 'osaka-sushi' },
  { sceneId: 'osaka-sushi', place: 'Japan · Osaka', previous: 'tokyo-night', next: 'toya-lake' },
  { sceneId: 'toya-lake', place: 'Japan · Toya', previous: 'osaka-sushi', next: 'toya-farm' },
  { sceneId: 'toya-farm', place: 'Japan · Toya', previous: 'toya-lake', next: 'amsterdam-canal' },
  { sceneId: 'amsterdam-canal', place: 'Amsterdam', previous: 'toya-farm', next: 'amsterdam-apartment' },
  { sceneId: 'amsterdam-apartment', place: 'Amsterdam', previous: 'amsterdam-canal' },
  { sceneId: 'tenerife-coast', place: 'Tenerife · optional', previous: 'amsterdam-canal', optional: true },
];

export function journeyStop(sceneId: string): JourneyStop | undefined {
  return journeyStops.find(stop => stop.sceneId === sceneId);
}

/** Visited is roster history, including development tours. Ordinary access uses
 * earned memories: the stop's own completed memory permits a revisit, while a
 * new stop requires its predecessor. Activity performance is absent here.
 */
export function journeyUnlocked(
  sceneId: string,
  progress: { visited: readonly string[]; scenes: Record<string, { completedConversation: boolean }> },
  reviewMode: boolean,
): boolean {
  const stop = journeyStop(sceneId);
  if (!stop) return false;
  if (reviewMode || !stop.previous || progress.scenes[sceneId]?.completedConversation === true) return true;
  return progress.scenes[stop.previous]?.completedConversation === true;
}
