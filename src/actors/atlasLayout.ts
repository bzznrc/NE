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
// Intact rear views appended only to Nur's sports atlas after the six common cells.
export const ASCENT_SOURCE_POSES = [0, 1, 2] as const;

// Sole-shadow centers in logical pixels relative to the foot pivot. Each
// packed gait pose uses the middle of the measured soles across the outfits.
const walkingSoles = [
  [[-17.5, 0], [17, -1.5]],
  [[-10, -.5], [9.25, -1.5]],
  [[-5.25, -1.5], [4, -2]],
  [[-25.75, -1.5], [25, -3.5]],
  [[-31.5, -2], [30, -5.5]],
] as const;
const seatedSoles = {
  nur: [[35, -3], [57, -7]],
  enrico: [[40, -5], [61, -9]],
} as const;

export function soleContacts(who: 'nur' | 'enrico', logicalFrame: number) {
  const packed = LOGICAL_TO_PACKED[logicalFrame];
  return packed === 5 ? seatedSoles[who] : walkingSoles[packed];
}

export function characterSourceRect(image: { width: number; height: number }, logicalFrame: number, sequential = false) {
  const density = image.height / ATLAS_CELL_HEIGHT;
  const cellWidth = ATLAS_CELL_WIDTH * density;
  const columns = image.width / cellWidth;
  const extended = columns === ATLAS_COLUMNS + ASCENT_SOURCE_POSES.length;
  const column = sequential ? logicalFrame : logicalFrame < LOGICAL_TO_PACKED.length ? LOGICAL_TO_PACKED[logicalFrame]
    : ATLAS_COLUMNS + logicalFrame - LOGICAL_TO_PACKED.length;
  if (!Number.isInteger(logicalFrame) || column === undefined || column < 0 || column >= columns ||
      density <= 0 || (columns !== ATLAS_COLUMNS && columns !== ATLAS_COLUMNS - 1 && !extended))
    throw new Error(`Invalid registered character atlas/frame: ${image.width}x${image.height}, logical ${logicalFrame}.`);
  return { x: column * ATLAS_CELL_WIDTH * density, y: 0,
    width: ATLAS_CELL_WIDTH * density, height: ATLAS_CELL_HEIGHT * density };
}
