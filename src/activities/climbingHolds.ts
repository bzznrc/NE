/** The visible Castle route is the playable route in both camera views.
 * Coordinates are normalized on ContactClimber's unchanged wall plane. */
export const CLIMB_HOLDS: readonly Readonly<{ id: number; x: number; y: number }>[] = Object.freeze(
  Array.from({ length: 36 }, (_, id) => Object.freeze({ id,
    x: [.36, .45, .55, .64][id % 4] + (Math.floor(id / 4) % 2 ? .015 : 0),
    y: .9 - Math.floor(id / 4) * .1,
  })),
);
