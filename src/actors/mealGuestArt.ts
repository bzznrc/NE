import { uprightFromHead } from './castProportions';
import { definePoseSheet, type RawFrame } from './supportingArt';

// Crown and chin in the complete seated sources. One uniform registration
// covers every gesture, including the coordinated mother/child drawing.
const yugoUpright = uprightFromHead(201 - 13);
const natsumiUpright = uprightFromHead(219 - 30);

function guestFrames(seat: readonly [number, number],
  phone?: readonly [number, number]): RawFrame[] {
  const width = 860;
  return [0, 1, 2].map(column => ({
    crop: [column * width, 0, (column + 1) * width, 800],
    pins: {
      pelvis: [column * width + seat[0], seat[1]],
      ...(phone && column === 1 ? { tool: [column * width + phone[0], phone[1]] as const } : {}),
    },
  }));
}

const familySeat = [125, 486] as const;
export const mealGuestArt = {
  yugo: definePoseSheet('mealYugo', 'right', yugoUpright, guestFrames([150, 494])),
  family: definePoseSheet('mealFamily', 'right', natsumiUpright, guestFrames(familySeat, [182, 270])),
  steal: definePoseSheet('mealFamilySteal', 'right', natsumiUpright, guestFrames(familySeat)),
};
