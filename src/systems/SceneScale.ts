import { NUR_HEIGHT } from '../actors/castProportions';

/** Authored adult-height references, in the illustration's pixel coordinates.
 * One clamped interpolation sizes floor actors and every elevated contact plane.
 */
export interface ScaleAnchor {
  feetY: number;
  adultHeight: number;
  x?: number;
  label?: string;
}
export type ContactPlane = 'floor' | 'chair' | 'boat' | 'board' | 'wall';
export interface ContactCalibration {
  far: ScaleAnchor;
  near: ScaleAnchor;
  reference: string;
}
export interface SceneCalibration extends ContactCalibration {
  planes?: Partial<Record<Exclude<ContactPlane, 'floor'>, ContactCalibration>>;
}
export const REFERENCE_BODY_HEIGHT = NUR_HEIGHT;
/** Upright-equivalent height at the Castle hall arrival, on a 1672 × 941 plate. */
export const ARRIVAL_ADULT_HEIGHT = 256;

type FloorMark = Omit<ScaleAnchor, 'adultHeight'>;
type MeasuredDepths = { far: ScaleAnchor; near: FloorMark } | { far: FloorMark; near: ScaleAnchor };
export type FloorStudy = MeasuredDepths & Pick<SceneCalibration, 'reference' | 'planes'>;

/** Project one measured landmark and the arrival through a single straight
 * perspective line. Both ends are clamped to the painted playable floor. */
export function projectFloor(study: FloorStudy, arrivalY: number): SceneCalibration {
  const { far, near } = study;
  const measured = 'adultHeight' in far ? far : near as ScaleAnchor;
  if (arrivalY <= far.feetY || arrivalY >= near.feetY) {
    throw new Error('The arrival depth must be inside the calibrated floor.');
  }
  const slope = (measured.adultHeight - ARRIVAL_ADULT_HEIGHT) / (measured.feetY - arrivalY);
  const anchor = (mark: FloorMark): ScaleAnchor => ({
    ...mark, adultHeight: ARRIVAL_ADULT_HEIGHT + slope * (mark.feetY - arrivalY),
  });
  const result = { ...study, far: anchor(far), near: anchor(near) };
  validateCalibration(result);
  return result;
}

export function validateCalibration(calibration: ContactCalibration): void {
  const { far, near } = calibration;
  if (![far.feetY, near.feetY, far.adultHeight, near.adultHeight].every(Number.isFinite)
    || near.feetY <= far.feetY || far.adultHeight <= 0 || near.adultHeight < far.adultHeight) {
    throw new Error('Scale references need ordered depths and positive, nondecreasing adult heights.');
  }
}

export function calibrationHeight(y: number, { far, near }: ContactCalibration): number {
  const depth = Math.max(0, Math.min(1, (y - far.feetY) / (near.feetY - far.feetY)));
  return far.adultHeight + (near.adultHeight - far.adultHeight) * depth;
}

export function contactScale(y: number, calibration: SceneCalibration, plane: ContactPlane = 'floor'): number {
  const reference = plane === 'floor' ? calibration : calibration.planes?.[plane];
  if (!reference) throw new Error(`Missing ${plane} contact-plane calibration.`);
  return calibrationHeight(y, reference) / REFERENCE_BODY_HEIGHT;
}
