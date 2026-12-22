/** Native heights in the floor atlases. These also calibrate the compiler and
 * the scene depth guides, independently of any character's physical height. */
export const NUR_ATLAS_HEIGHT = 196;
export const ENRICO_ATLAS_HEIGHT = 222;
export const PROTAGONIST_HEIGHT = { nur: NUR_ATLAS_HEIGHT, enrico: ENRICO_ATLAS_HEIGHT } as const;

// Apply only to poses drawn in atlas units. Measured whole illustrations
// already project directly from their own upright height to PROTAGONIST_HEIGHT.
export const ATLAS_SCALE = {
  nur: PROTAGONIST_HEIGHT.nur / NUR_ATLAS_HEIGHT,
  enrico: PROTAGONIST_HEIGHT.enrico / ENRICO_ATLAS_HEIGHT,
} as const;

// Measured between crown and chin in the upright Castle drawings. A shoulder,
// cap rim, long hair or a raised hand does not change the adult measurement.
export const HEAD_TO_HEIGHT = 0.29;

/** Reconstruct standing-equivalent pixels for a seated or bent illustration. */
export function uprightFromHead(crownToChin: number): number {
  return crownToChin / HEAD_TO_HEIGHT;
}
