/** A sparse, irregular central route. Both room views and gameplay use these
 * exact contacts on ContactClimber's calibrated wall plane. IDs stay indices. */
const positions = [
  [.425, .918], [.574, .882],
  [.472, .767], [.555, .803],
  [.435, .688], [.604, .652],
  [.460, .537], [.565, .573],
  [.421, .458], [.605, .422],
  [.466, .307], [.558, .343],
  [.405, .228], [.603, .192],
  [.450, .077], [.573, .119],
] as const;
export const CLIMB_HOLDS: readonly Readonly<{ id: number; x: number; y: number }>[] = Object.freeze(
  positions.map(([x, y], id) => Object.freeze({ id, x, y })),
);
export const CLIMB_START_HOLDS = [8, 9, 0, 1] as const;
export const CLIMB_FINISH_HOLDS = [14, 15] as const;
/** Logical world pixels, measured from the exact visible rock contact. */
export const CLIMB_HOLD_HIT_RADIUS = 11;
