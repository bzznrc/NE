import { ARRIVAL_ADULT_HEIGHT, contactScale, projectFloor, type FloorStudy, type SceneCalibration, type ContactPlane } from '../systems/SceneScale';

import { sceneDefinitions } from './worlds';

/** One landmark at a known depth and one shared adult at the authored arrival.
 * The other end of the floor is a clipping depth, not a second size override. */
const studies: Record<string, FloorStudy> = {
  'modena-2019': {
    far: { feetY: 670, adultHeight: 165, x: 710, label: 'front of the painted crowd' },
    near: { feetY: 900, x: 705, label: 'foreground paving' },
    reference: 'Painted standing adults are about145-155px tall at feet615-645. A live adult at695 must be larger; foreground cafe chair/table retain the existing comfortable size.',
    planes: { chair: {
      far: { feetY: 600, adultHeight: 205.5 }, near: { feetY: 800, adultHeight: 205.5 },
      reference: 'Fixed pelvis/chair fit at the foreground table, independently of the floor foot coordinate.',
    } },
  },
  'windsor-town': {
    far: { feetY: 680, adultHeight: 140, x: 810, label: 'arcade pavement' },
    near: { feetY: 900, x: 610, label: 'near paving' },
    reference: 'The arcade doors are roughly 185px tall near floor Y720. Their pavement marks the rear reference for the walk toward the foreground.',
  },
  'windsor-long-walk': {
    far: { feetY: 575, adultHeight: 70, x: 830, label: 'rear avenue' },
    near: { feetY: 905, x: 840, label: 'near avenue' },
    reference: 'The left bench has a roughly65px seat-to-floor height at feet790, suggesting a220-235px adult there. The castle silhouette is not a human-size reference.',
  },
  'turin-square': {
    far: { feetY: 715, adultHeight: 127, x: 850, label: 'arcade-side paving' },
    near: { feetY: 905, x: 830, label: 'front paving' },
    reference: 'Near arcade openings are around170px high near floor725; smaller painted visitors are farther behind. This floor already fits those people and the fountain basins.',
  },
  'turin-apartment': {
    far: { feetY: 570, x: 836, label: 'balcony doors' },
    near: { feetY: 905, adultHeight: 335, x: 1050, label: 'front floor' },
    reference: 'The glass table and chairs establish the foreground scale. The pair arrive farther back, on the clear floor between the balcony doors and the table.',
    planes: { counter: {
      far: { feetY: 600, adultHeight: 287 }, near: { feetY: 640, adultHeight: 287 },
      reference: 'The left worktop fixes the depth. The spoon crosses the pan at y443 with both shoes on the parquet at y618.',
    } },
  },
  'wembley-olympic-way': {
    far: { feetY: 715, adultHeight: 55, x: 840, label: 'stadium entrance' },
    near: { feetY: 905, x: 700, label: 'near promenade' },
    reference: 'The lower stadium entrance doors are about 65px high at Y710. The foreground planters rise about 100px above the paving near Y875.',
  },
  'vonder-apartment': {
    far: { feetY: 665, x: 546, label: 'kitchen floor' },
    near: { feetY: 905, adultHeight: 430, x: 535, label: 'front floor' },
    reference: 'The kitchen counter is roughly 170px high near floor 640. The floor projection puts nearby standing actors at about twice that height and seated hips on the blue cushions.',
  },
  'vonder-common': {
    far: { feetY: 650, x: 602, label: 'rear doorway' },
    near: { feetY: 905, adultHeight: 400, x: 800, label: 'front chairs' },
    reference: 'The party enters near the rear doorway. The chair backs rise about 230px on the near floor and set the scale as people approach the camera.',
  },
  'castle-garden': {
    far: { feetY: 655, adultHeight: 148, x: 1130, label: 'entrance approach' },
    near: { feetY: 905, x: 820, label: 'garden paving' },
    reference: 'The garden bench is around120px high in the foreground and the distant entrance door around160px. Current actors fit those local references, not the entire castle facade.',
  },
  'castle-top-rope': {
    far: { feetY: 775, adultHeight: 190, x: 1000, label: 'wall base' },
    near: { feetY: 910, x: 870, label: 'front mats' },
    reference: 'The low bench and storage cubbies establish an adult at the wall base; tall top-rope walls are not room-height doors. Climbing keeps that wall depth, not floor perspective.',
    planes: { wall: {
      far: { feetY: 300, adultHeight: 190 }, near: { feetY: 800, adultHeight: 190 },
      reference: 'One vertical wall depth, matching the190px floor adult at its base. Ascending never shrinks the climber.',
    } },
  },
  'tokyo-night': {
    far: { feetY: 708, adultHeight: 210, x: 1014, label: 'hotel doorway' },
    near: { feetY: 900, x: 1014, label: 'alley paving' },
    reference: 'The hotel entrance establishes scale at the top landing. The seated actors use their own step contact at the shallower doorway depth.',
    planes: { chair: {
      far: { feetY: 756, adultHeight: ARRIVAL_ADULT_HEIGHT }, near: { feetY: 835, adultHeight: ARRIVAL_ADULT_HEIGHT },
      reference: 'The seated pair share the arrival depth. Their hips rest on the top step and their shoes reach the lower tread.',
    } },
  },
  'osaka-sushi': {
    far: { feetY: 700, x: 650, label: 'table-side adult' },
    near: { feetY: 900, adultHeight: 272, x: 1040, label: 'front room adult' },
    reference: 'This is a fixed seated composition: chair/pelvis fit and table occlusion, not floor walking. Matched adult references preserve the two protagonists relative heights.',
    planes: { chair: {
      far: { feetY: 700, adultHeight: ARRIVAL_ADULT_HEIGHT }, near: { feetY: 720, adultHeight: 264 },
      reference: 'Three back stools share the arrival plane. The diagonal end stool sits twenty pixels closer. The cushions and floor are registered to the seated hips and soles.',
    } },
  },
  'toya-lake': {
    far: { feetY: 568, adultHeight: 122, x: 920, label: 'rear waterline' },
    near: { feetY: 835, x: 850, label: 'near waterline' },
    reference: 'The pier posts and waterline establish craft depth. Both occupants remain in one canoe, with its paddles scaled together; no walking body appears on the water.',
  },
  'toya-farm': {
    far: { feetY: 670, adultHeight: 153, x: 935, label: 'cafe-side path' },
    near: { feetY: 905, x: 784, label: 'front park path' },
    reference: 'The cafe doorway is around160px at floor560 and festival adults are around55px at feet525. Existing foreground actors are comfortably larger than the painted crowd.',
  },
  'amsterdam-canal': {
    far: { feetY: 700, adultHeight: 215, x: 550, label: 'nearest painted adult' },
    near: { feetY: 925, x: 550, label: 'front pavement' },
    reference: 'The nearest painted adult spans about213px at feet700. A live actor at800 must exceed that height; foreground bollards and the canal rail constrain the near adult size.',
  },
  'amsterdam-apartment': {
    far: { feetY: 620, x: 1050, label: 'kitchen floor' },
    near: { feetY: 920, adultHeight: 400, x: 1130, label: 'front room' },
    reference: 'The couple arrive in the open passage near the shelves. The foreground cabinet and coffee table establish the adult reference at the front of the room.',
  },
  'tenerife-coast': {
    far: { feetY: 730, adultHeight: 145, x: 600, label: 'rear safe sand' },
    near: { feetY: 925, x: 740, label: 'front sand' },
    reference: 'The nearest painted standing beachgoer is about110px tall at feet680. The live actor at755 already exceeds150px; this sand calibration has a natural depth hierarchy.',
    planes: { board: {
      far: { feetY: 445, adultHeight: 96 }, near: { feetY: 630, adultHeight: 158 },
      reference: 'Upright-equivalent rider height above board contact, separate from the crouched visible body and the sail.',
    } },
  },
};

export const scaleProfiles: Record<string, SceneCalibration> = Object.fromEntries(
  sceneDefinitions.map(({ location, activity }) => {
    const study = studies[location.id];
    if (!study) throw new Error(`Missing floor measurements for ${location.id}`);
    const floor = projectFloor(study, location.spawn.y);
    // The craft's waterline is its floor contact; a second curve would drift.
    if (activity === 'canoe') floor.planes = { boat: { far: floor.far, near: floor.near, reference: floor.reference } };
    return [location.id, floor];
  }),
);

export function activityContactScale(sceneId: string, plane: ContactPlane, y: number): number {
  const calibration = scaleProfiles[sceneId];
  if (!calibration) throw new Error(`Missing scene calibration: ${sceneId}`);
  return contactScale(y, calibration, plane);
}
