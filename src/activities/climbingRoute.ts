import { CLIMB_ATLAS } from '../actors/ClimbingRig';
import { activitySettings } from './settings';

/** A successful cue advances one complete illustrated reach/step. The session's
 * finite presentation progress supplies the in-between beat; misses and pauses
 * cannot advance a separate animation clock. No authored hold route is drawn. */
export function climbingRoutePose(contact: { progress: number }) {
  const progress = Number.isFinite(contact.progress) ? Math.max(0, Math.min(1, contact.progress)) : 0;
  const phase = progress * activitySettings.climb.cues.length;
  const frame = Math.floor(phase * 2 + 1e-7) % CLIMB_ATLAS.frames;
  return { phase, frame };
}
