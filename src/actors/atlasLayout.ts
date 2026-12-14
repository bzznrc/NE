/** Physical packing only. Actor keeps its existing ten logical poses and gait
 * cadence; identical drawings share a cell without changing a single pixel. */
export const ATLAS_CELL_WIDTH = 176;
export const ATLAS_CELL_HEIGHT = 256;
export const ATLAS_PIVOT_X = 88;
export const ATLAS_FOOT_PIVOT_Y = 246;
export const ATLAS_SEAT_PIVOT_Y = 186;
export const ATLAS_DENSITY = 2;
export const ATLAS_COLUMNS = 6;
export const LOGICAL_TO_PACKED = [0, 0, 1, 2, 1, 0, 3, 4, 3, 5] as const;

// Midpoints of the two soles relative to the foot pivot in each complete
// right-facing drawing. City and sports shoes use the same registered stance.
const walkingSoles = [
  [[-17, 0], [20, -2]],
  [[-12, -1], [16, -2]],
  [[-10, -1], [12, -2]],
  [[-21, -1], [24, -4]],
  [[-26, -1], [26, -6]],
] as const;
const seatedSoles = {
  nur: [[39, -5], [56, -9]],
  enrico: [[44, -2], [64, -6]],
} as const;

export function soleContacts(who: 'nur' | 'enrico', logicalFrame: number) {
  const packed = LOGICAL_TO_PACKED[logicalFrame];
  return packed === 5 ? seatedSoles[who] : walkingSoles[packed];
}

export function characterSourceRect(image: { width: number; height: number }, logicalFrame: number) {
  const column = LOGICAL_TO_PACKED[logicalFrame];
  const density = image.height / ATLAS_CELL_HEIGHT;
  if (column === undefined || density <= 0 || image.width !== ATLAS_CELL_WIDTH * ATLAS_COLUMNS * density)
    throw new Error(`Invalid registered character atlas/frame: ${image.width}x${image.height}, logical ${logicalFrame}.`);
  return { x: column * ATLAS_CELL_WIDTH * density, y: 0,
    width: ATLAS_CELL_WIDTH * density, height: ATLAS_CELL_HEIGHT * density };
}
