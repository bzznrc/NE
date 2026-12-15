/** Physical model dimensions in logical pixels, before perspective. The floor
 * atlas compiler also reads these constants when it registers the illustrations. */
export const NUR_HEIGHT = 208;
export const ENRICO_HEIGHT = 222;
export const PROTAGONIST_HEIGHT = { nur: NUR_HEIGHT, enrico: ENRICO_HEIGHT } as const;

// Measured between crown and chin in the upright Castle drawings. A shoulder,
// cap rim, long hair or a raised hand does not change the adult measurement.
export const HEAD_TO_HEIGHT = 0.29;

/** Reconstruct standing-equivalent pixels for a seated or bent illustration. */
export function uprightFromHead(crownToChin: number): number {
  return crownToChin / HEAD_TO_HEIGHT;
}
