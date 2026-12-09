import type { Point } from '../core/types';

export interface Joint3 extends Point { z: number }
export interface ClimbContact extends Point { z?: number; grip?: number; loose?: number }
export const CLIMB_ANATOMY = {
  upperArm: 40, forearm: 39, thigh: 49, shin: 47,
  shoulderHalf: 20, hipHalf: 13, spine: 54, pelvisDepth: 21,
} as const;
export const CLIMB_PLANE = { x: 586, y: 410, width: 476, height: 356 } as const;
export const climbWallPoint = (p: Point): Point => ({ x: CLIMB_PLANE.x + p.x * CLIMB_PLANE.width,
  y: CLIMB_PLANE.y + p.y * CLIMB_PLANE.height });

export interface ClimbingBody {
  pelvis: Joint3;
  chest: Joint3;
  shoulders: [Joint3, Joint3];
  hips: [Joint3, Joint3];
  elbows: [Joint3, Joint3];
  knees: [Joint3, Joint3];
  wrists: [Joint3, Joint3];
  ankles: [Joint3, Joint3];
  contacts: [Joint3, Joint3, Joint3, Joint3];
  handAngles: [number, number];
  footAngles: [number, number];
  grips: [number, number, number, number];
  looseness: [number, number, number, number];
  scale: number;
}
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));
const vector = (a: Joint3, b: Joint3): Joint3 => ({ x: b.x - a.x, y: b.y - a.y, z: b.z - a.z });
const length = (p: Joint3) => Math.hypot(p.x, p.y, p.z);
const dot = (a: Joint3, b: Joint3) => a.x * b.x + a.y * b.y + a.z * b.z;
const rotated = (origin: Joint3, x: number, y: number, angle: number, scale: number): Joint3 => ({
  x: origin.x + (x * Math.cos(angle) - y * Math.sin(angle)) * scale,
  y: origin.y + (x * Math.sin(angle) + y * Math.cos(angle)) * scale, z: origin.z,
});

/** Fixed bones solve in three dimensions. Knees and elbows can come away from
 * the wall, so a bent leg foreshortens rather than splaying sideways like a frog.
 * z is physical depth, not a scale factor or a body-stretching shortcut. */
function joint(root: Joint3, end: Joint3, upper: number, lower: number, preference: Joint3): Joint3 {
  const delta = vector(root, end), distance = Math.max(.001, length(delta));
  const axis = { x: delta.x / distance, y: delta.y / distance, z: delta.z / distance };
  const reach = clamp(distance, Math.abs(upper - lower) + .001, upper + lower - .001);
  const along = (upper * upper - lower * lower + reach * reach) / (2 * reach);
  const across = Math.sqrt(Math.max(0, upper * upper - along * along));
  const projection = dot(preference, axis);
  const bend = { x: preference.x - axis.x * projection, y: preference.y - axis.y * projection,
    z: preference.z - axis.z * projection };
  if (bend.z < 0) {
    // At a deep fold the sideways preference can otherwise turn a joint
    // back into the wall. Project the camera-facing direction in that case.
    bend.x = -axis.x * axis.z;
    bend.y = -axis.y * axis.z;
    bend.z = 1 - axis.z ** 2;
  }
  // A preferred bend can become parallel to the chain at an extreme pose.
  // Keep a deterministic pole instead of collapsing or flipping the joint.
  if (length(bend) < .04) {
    const pole = Math.abs(axis.z) < .85 ? { x: 0, y: 0, z: 1 } : { x: 0, y: 1, z: 0 };
    const projection = dot(pole, axis);
    bend.x += (pole.x - axis.x * projection) * .04;
    bend.y += (pole.y - axis.y * projection) * .04;
    bend.z += (pole.z - axis.z * projection) * .04;
  }
  const magnitude = Math.max(.000001, length(bend));
  return { x: root.x + axis.x * along + bend.x / magnitude * across,
    y: root.y + axis.y * along + bend.y / magnitude * across,
    z: root.z + axis.z * along + bend.z / magnitude * across };
}

export function climbingBody(pelvis: Point, points: [ClimbContact, ClimbContact, ClimbContact, ClimbContact], scale: number): ClimbingBody {
  const k = scale, a = CLIMB_ANATOMY;
  const contacts = points.map(p => ({ x: p.x, y: p.y, z: p.z ?? 0 })) as ClimbingBody['contacts'];
  const grips = points.map(p => clamp(p.grip ?? 1, 0, 1)) as ClimbingBody['grips'];
  const looseness = points.map(p => clamp(p.loose ?? 0,0,1)) as ClimbingBody['looseness'];
  const p = { ...pelvis, z: a.pelvisDepth * k };
  const lean = clamp(((contacts[0].x + contacts[1].x) / 2 - p.x) * .19, -7 * k, 7 * k);
  const chest = { x: p.x + lean, y: p.y - Math.sqrt((a.spine * k) ** 2 - lean ** 2), z: p.z - 4 * k };
  const roll = clamp((contacts[1].y - contacts[0].y) * .065, -4 * k, 4 * k);
  const shoulderX = Math.sqrt((a.shoulderHalf * k) ** 2 - roll ** 2);
  const shoulders: ClimbingBody['shoulders'] = [{ x: chest.x - shoulderX, y: chest.y - roll, z: chest.z },
    { x: chest.x + shoulderX, y: chest.y + roll, z: chest.z }];
  const hips: ClimbingBody['hips'] = [{ x: p.x - a.hipHalf * k, y: p.y + 3 * k, z: p.z },
    { x: p.x + a.hipHalf * k, y: p.y + 3 * k, z: p.z }];
  const handAngles = contacts.slice(0, 2).map((hand, i) => clamp((hand.x - shoulders[i].x) * .008, -.42, .42) * (1-looseness[i])
    + (i ? -.08 : .08) * looseness[i]) as [number, number];
  const footAngles = contacts.slice(2).map((foot, i) => clamp((foot.x - hips[i].x) * .006, -.3, .3)
    + (i ? .12 : -.12) * (1 - grips[i + 2])) as [number, number];
  const wrists = contacts.slice(0, 2).map((hand, i) => rotated(hand, 0, 7 - 15 * looseness[i], handAngles[i], k)) as ClimbingBody['wrists'];
  const ankles = contacts.slice(2).map((foot, i) => rotated(foot, 0, -8, footAngles[i], k)) as ClimbingBody['ankles'];
  return { pelvis: p, chest, shoulders, hips, contacts, wrists, ankles, handAngles, footAngles, grips, looseness, scale,
    elbows: shoulders.map((root, i) => joint(root, wrists[i], a.upperArm * k, a.forearm * k,
      { x: i ? .3 : -.3, y: .45, z: 1 })) as ClimbingBody['elbows'],
    knees: hips.map((root, i) => joint(root, ankles[i], a.thigh * k, a.shin * k,
      { x: i ? .21 : -.21, y: -.04, z: 1 })) as ClimbingBody['knees'] };
}

/** A candidate and the three planted limbs must all fit the same fixed body. */
export function climbingReachable(body: ClimbingBody, margin = .985): boolean {
  const a = CLIMB_ANATOMY, k = body.scale;
  return body.shoulders.every((p, i) => {
    const distance = length(vector(p, body.wrists[i]));
    return distance <= (a.upperArm + a.forearm) * k * margin && distance >= (a.upperArm - a.forearm) * k + .001;
  }) && body.hips.every((p, i) => {
    const distance = length(vector(p, body.ankles[i]));
    return distance <= (a.thigh + a.shin) * k * margin && distance >= (a.thigh - a.shin) * k + .001;
  });
}

/** Small load shifts keep planted contacts within the same fixed bone lengths.
 * This moves the complete pelvis/spine together; it never stretches a limb. */
export function fitClimbingPelvis(preferred: Point, contacts: Parameters<typeof climbingBody>[1], scale: number): Point {
  const pelvis = { ...preferred }, a = CLIMB_ANATOMY;
  for (let pass = 0; pass < 16; pass++) {
    const body = climbingBody(pelvis, contacts, scale);
    let adjusted = false;
    for (let i = 0; i < 4; i++) {
      const start = i < 2 ? body.shoulders[i] : body.hips[i - 2];
      const end = i < 2 ? body.wrists[i] : body.ankles[i - 2];
      const maximum = (i < 2 ? a.upperArm + a.forearm : a.thigh + a.shin) * scale * .985;
      const dx = end.x - start.x, dy = end.y - start.y, dz = end.z - start.z;
      const planar = Math.max(.001, Math.hypot(dx, dy)), allowed = Math.sqrt(Math.max(1, maximum ** 2 - dz ** 2));
      if (planar > allowed) {
        const fraction = (planar - allowed) / planar;
        pelvis.x += dx * fraction; pelvis.y += dy * fraction; adjusted = true;
      }
    }
    if (!adjusted) break;
  }
  return pelvis;
}

/** Natural unweighted endpoints. They follow the torso when another limb moves,
 * rather than leaving a released fist or shoe pinned to empty wall space. */
export function relaxedClimbingContact(body: ClimbingBody, limb: number): Joint3 {
  const k = body.scale, side = limb % 2 ? 1 : -1;
  const root = limb < 2 ? body.shoulders[limb] : body.hips[limb - 2];
  return { x: root.x + side * (limb < 2 ? 16 : 12) * k,
    y: root.y + (limb < 2 ? 49 : 73) * k, z: (limb < 2 ? 15 : 10) * k };
}

export interface ClimbingPoseState {
  body: Point;
  limbs: readonly (Point & { depth?: number; grip?: number; loose?:number; hold: number | null })[];
  falling: boolean;
  fall: number;
}

/** Slack goes first, then both people feel the same rope catch and recoil. */
export function topRopeCatch(progress: number): { drop: number; sway: number; brace: number; tension: number } {
  const descent = clamp(progress / .43, 0, 1);
  const settling = clamp((progress - .43) / .57, 0, 1);
  const spring = Math.sin(settling * Math.PI * 2) * (1 - settling) ** 2;
  return {
    drop: 35 * descent ** 2 + 7 * spring,
    sway: 3 * descent + 5 * spring,
    brace: descent ** 3 * (1 - .5 * settling),
    tension: .24 + .76 * descent ** 3,
  };
}

/** One renderer contract for support, free reaches and the caught-fall gesture.
 * The controller still owns every contact and its clock. */
export function climbingRenderBody(state: ClimbingPoseState, scale: number): ClimbingBody {
  const center = climbWallPoint(state.body);
  const contacts = state.limbs.map(limb => ({ ...climbWallPoint(limb), z: (limb.depth ?? 0) * scale,
    grip: limb.grip ?? (limb.hold === null ? 0 : 1),loose:limb.loose??0 })) as Parameters<typeof climbingBody>[1];
  if (!state.falling) return climbingBody({ x: center.x, y: center.y + 7 }, contacts, scale);
  const t = clamp(state.fall, 0, 1), { drop, sway } = topRopeCatch(t);
  const pelvis = { x: center.x + sway, y: center.y + 7 + drop };
  const initial = climbingBody(pelvis, contacts.map(p => ({ ...p, y: p.y + drop })) as Parameters<typeof climbingBody>[1], scale);
  const free = contacts.map((contact, limb) => {
    const release = clamp(t / (limb < 2 ? .72 : .56), 0, 1);
    const blend = release * release * (3 - 2 * release);
    const target = relaxedClimbingContact(initial, limb);
    return { x: contact.x + (target.x - contact.x) * blend,
      y: contact.y + drop + (target.y - contact.y - drop) * blend,
      z: (contact.z??0) + (target.z - (contact.z??0)) * blend, grip: (contact.grip??1) * (1 - blend), loose:(contact.loose??0)+(1-(contact.loose??0))*blend };
  }) as Parameters<typeof climbingBody>[1];
  const fitted = fitClimbingPelvis(pelvis, free, scale);
  return climbingBody(fitted, free, scale);
}

const mix = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const normal = (a: Point, b: Point): Point => {
  const d = Math.max(.001, Math.hypot(b.x - a.x, b.y - a.y)); return { x: -(b.y - a.y) / d, y: (b.x - a.x) / d };
};

/** Projected upper/lower surfaces share the same physical joint. Their union
 * remains a connected silhouette when a bent elbow or knee overlaps its own
 * wrist/ankle in projection; an outline through that overlap would cut the limb. */
function limbSurface(root: Point, hinge: Point, end: Point, widths: number[], k: number): Point[][] {
  const overall = normal(root, end);
  const stableNormal = (a: Point, b: Point) => {
    const n = normal(a, b), distance = Math.hypot(b.x - a.x, b.y - a.y);
    const blend = clamp(distance / (4 * k), 0, 1);
    const x = n.x * blend + overall.x * (1 - blend), y = n.y * blend + overall.y * (1 - blend);
    const magnitude = Math.max(.00001, Math.hypot(x, y)); return { x: x / magnitude, y: y / magnitude };
  };
  const upper = stableNormal(root, hinge), lower = stableNormal(hinge, end);
  const tapered = (a: Point, middle: Point, b: Point, n: Point, radii: number[]) => {
    const side = (sign: number) => [a,middle,b].map((p,i) => ({
      x:p.x+n.x*radii[i]*k*sign,y:p.y+n.y*radii[i]*k*sign,
    }));
    return [...side(1),...side(-1).reverse()];
  };
  // Match winding across all three surfaces so Canvas's nonzero fill is their
  // union, including at a fully foreshortened joint. The joint is a small bony
  // cross-section, never a stretched ellipse or a rounded-line limb.
  const surfaces = [
    tapered(root,mix(root,hinge,.46),hinge,upper,widths.slice(0,3)),
    tapered(hinge,mix(hinge,end,.3),end,lower,widths.slice(2)),
    Array.from({length:8},(_,i) => ({x:hinge.x+Math.cos(i*Math.PI/4)*widths[2]*k,
      y:hinge.y+Math.sin(i*Math.PI/4)*widths[2]*k})),
  ];
  return surfaces.map(points => {
    const area=points.reduce((sum,p,i) => {const next=points[(i+1)%points.length];return sum+p.x*next.y-next.x*p.y;},0);
    return area<0?points.reverse():points;
  });
}

export function climbingLimbSurfaces(body: ClimbingBody): Point[][][] {
  return [0,1,2,3].map(limb => limb < 2
    ? limbSurface(body.shoulders[limb],body.elbows[limb],body.wrists[limb],[7.6,8,5.7,6.7,3.8],body.scale)
    : limbSurface(body.hips[limb-2],body.knees[limb-2],body.ankles[limb-2],[10.5,11,7.7,8.5,4.3],body.scale));
}

/** A single connected Nur figure, freshly painted in the cast's sports palette.
 * All contours share one fixed-density surface: no ellipse limbs, body fitting,
 * walking cutouts, pasted head or per-part raster transformations. */
export function paintContactClimber(c: CanvasRenderingContext2D, b: ClimbingBody): void {
  const { pelvis: p, chest, scale: k } = b;
  const surfaces = climbingLimbSurfaces(b);
  const outline = '#3b302e', skin = '#e9b482', shade = '#d5a071', light = '#f1bf8d';
  c.save(); c.lineJoin = 'round'; c.lineCap = 'butt';
  const path = (points: Point[]) => { c.beginPath(); points.forEach((v, i) => i ? c.lineTo(v.x, v.y) : c.moveTo(v.x, v.y)); c.closePath(); };
  const polygon = (points: Point[], fill: string, border = true) => {
    path(points); c.fillStyle = fill; c.fill(); if (border) { c.strokeStyle = outline; c.lineWidth = 2.2 * k; c.stroke(); }
  };
  const plane = (points: Point[], fill: string) => polygon(points, fill, false);
  const limb = (parts: Point[][]) => {
    const pathSurface = () => { c.beginPath(); for(const points of parts){
      points.forEach((v,i)=>i?c.lineTo(v.x,v.y):c.moveTo(v.x,v.y));c.closePath();
    }};
    pathSurface();c.strokeStyle=outline;c.lineWidth=2.2*k;c.stroke();c.fillStyle=skin;c.fill();
    // Fill after stroke removes every internal seam. Shade is clipped to the
    // same union, so a wrist crossing an upper arm cannot expose a dark wedge.
    c.save();pathSurface();c.clip();
    for(const points of parts.slice(0,2))plane([points[0],points[1],points[2],
      mix(points[2],points[3],.28),mix(points[1],points[4],.28),mix(points[0],points[5],.28)],shade);
    c.restore();
  };
  const crease = (points: Point[], color = shade, width = 1.4) => {
    c.beginPath(); points.forEach((v, i) => i ? c.lineTo(v.x, v.y) : c.moveTo(v.x, v.y));
    c.strokeStyle = color; c.lineWidth = width * k; c.stroke();
  };
  const local = (x: number, y: number): Point => ({ x: p.x + x * k, y: p.y + y * k });
  const cluster = (center: Point, offsets: number[][], color: string) => plane(offsets.map(([x, y]) => ({ x: center.x + x * k, y: center.y + y * k })), color);
  // Legs: wide upper thigh, bony knee, shaped calf and narrow ankle. Their
  // projected lengths naturally shorten when the knee comes toward the viewer.
  for (let side = 0; side < 2; side++) {
    const root = b.hips[side], knee = b.knees[side], ankle = b.ankles[side];
    limb(surfaces[side + 2]);
    const n = normal(root, knee);
    crease([{ x: knee.x - n.x * 4.5 * k, y: knee.y - n.y * 4.5 * k },
      { x: knee.x + n.x * 3 * k, y: knee.y + n.y * 3 * k }], '#d49a6d', 1.5);
    const calf = mix(knee, ankle, .3), shine = mix(calf, ankle, .45);
    crease([{ x: calf.x - 1.5 * k, y: calf.y + 1 * k }, shine], light, 2);
    const thigh = mix(root, knee, .46);
    cluster(thigh, [[-3,-5],[-1,-6],[0,2],[-2,5],[-3,2]], '#efbd8b');
    cluster(knee, [[-4,-2],[-1,-3],[3,-1],[3,1],[0,2],[-3,1]], '#dda777');
    crease([{ x: knee.x - 3 * k, y: knee.y + 2 * k }, { x: knee.x + 2 * k, y: knee.y + 3 * k }], '#c18b62', 1);
  }
  // Arms are closed shoulder-to-wrist contours; the sleeve covers the upper
  // shoulder naturally. Elbow creases and forearm facets replace oval tubes.
  for (let side = 0; side < 2; side++) {
    const root = b.shoulders[side], elbow = b.elbows[side], wrist = b.wrists[side];
    limb(surfaces[side]);
    const n = normal(elbow, wrist);
    crease([{ x: elbow.x - n.x * 3.8 * k, y: elbow.y - n.y * 3.8 * k },
      { x: elbow.x + n.x * 2.8 * k, y: elbow.y + n.y * 2.8 * k }], '#bf8863');
    const forearm = mix(elbow, wrist, .35), forearmLight = mix(elbow, wrist, .62);
    const forearmNormal = normal(elbow, wrist);
    crease([{ x: forearm.x - forearmNormal.x * 2 * k, y: forearm.y - forearmNormal.y * 2 * k },
      { x: forearmLight.x - forearmNormal.x * 1.4 * k, y: forearmLight.y - forearmNormal.y * 1.4 * k }], '#f2c08c', 1.6);
    cluster(elbow, [[-2,-2],[1,-3],[3,-1],[2,2],[-1,2]], '#dca477');
    const wristStart = mix(elbow, wrist, .91);
    crease([{ x: wristStart.x - forearmNormal.x * 2.8 * k, y: wristStart.y - forearmNormal.y * 2.8 * k },
      { x: wristStart.x + forearmNormal.x * 1.8 * k, y: wristStart.y + forearmNormal.y * 1.8 * k }], '#cb9468', 1);
    const sleeveEnd = mix(root, elbow, .48), sleeveN = normal(root, elbow);
    polygon([{ x: root.x + sleeveN.x * 8.5 * k, y: root.y + sleeveN.y * 8.5 * k },
      { x: sleeveEnd.x + sleeveN.x * 8.4 * k, y: sleeveEnd.y + sleeveN.y * 8.4 * k },
      { x: sleeveEnd.x - sleeveN.x * 8.4 * k, y: sleeveEnd.y - sleeveN.y * 8.4 * k },
      { x: root.x - sleeveN.x * 8.5 * k, y: root.y - sleeveN.y * 8.5 * k }], '#777174');
    crease([{ x: sleeveEnd.x + sleeveN.x * 7 * k, y: sleeveEnd.y + sleeveN.y * 7 * k },
      { x: sleeveEnd.x - sleeveN.x * 7 * k, y: sleeveEnd.y - sleeveN.y * 7 * k }], '#a19894');
  }
  // Hands curve over the hold; the wrist is below the knuckles and the thumb
  // meets the side. Shoes have a narrow ankle, heel counter and one grippy sole.
  for (let side = 0; side < 2; side++) {
    const hand = b.contacts[side], angle = b.handAngles[side];
    const mirror = side ? -1 : 1;
    const hp = (x: number, y: number) => rotated(hand, x * mirror, y, angle, k);
    const grip = b.grips[side];
    const closed = [[-3,12],[-5,7],[-5,1],[-4,-2],[-2,-3],[-1,-2],[0,-3],[2,-2],[3,-3],[5,-1],[5,3],[7,5],[6,8],[3,9],[3,12]];
    const loose=b.looseness[side];
    const open = [[-3,-8],[-5,-2],[-5,7],[-4,13],[-2,14],[-1,12],[0,15],[2,14],[3,12],[4,7],[6,4],[7,0],[5,-1],[3,2],[3,-8]]
      .map(([x,y])=>[x,(7-y)*(1-loose)+y*loose]);
    polygon(open.map(([x,y],i)=>hp(x+(closed[i][0]-x)*grip,y+(closed[i][1]-y)*grip)),skin);
    if(grip>.5){
      plane([hp(-5,2),hp(-3,4),hp(-3,9),hp(-1,12),hp(-3,12),hp(-5,7)], '#cf976a');
      plane([hp(4,3),hp(6,5),hp(5,7),hp(3,6)], '#efbd8a');
      crease([hp(3,4),hp(3,7),hp(1,8)], '#bf885f', 1.1);
      for (const x of [-3,-1,1,3]) crease([hp(x,-.5),hp(x,2)], '#c08b62', .8);
      crease([hp(-3,-1.7),hp(1,-1.7)], '#f6c89a', 1.2);
      crease([hp(-2,9),hp(2,9)], '#d8a172', .8);
    }else{
      const op=(x:number,y:number)=>hp(x,(7-y)*(1-loose)+y*loose);
      plane([op(-5,-1),op(-2,0),op(-2,8),op(-4,11),op(-5,7)],'#cf976a');
      crease([op(-2,2),op(2,3),op(3,5)],'#c08b62',.9);
      for(const x of [-2,0,2])crease([op(x,8),op(x,12)],'#c08b62',.8);
      crease([op(3,1),op(5,2),op(5,4)],'#efbd8a',1);
    }
    const foot = b.contacts[side + 2], footAngle = b.footAngles[side];
    const fp = (x: number, y: number) => rotated(foot, x, y, footAngle, k);
    polygon([fp(-4,-13),fp(4,-13),fp(6,-8),fp(9,-5),fp(10,-1),fp(8,2),fp(-8,2),fp(-10,-1),fp(-7,-6)], '#565b66');
    plane([fp(0,-11),fp(4,-10),fp(6,-6),fp(7,-3),fp(5,-1),fp(1,-2)], '#797e89');
    plane([fp(-6,-7),fp(-2,-8),fp(-3,-4),fp(-6,-2),fp(-8,-2)], '#676c76');
    crease([fp(-8,.5),fp(0,1.2),fp(8,.5)], '#252c34', 2.3);
    crease([fp(-8,-1),fp(0,0),fp(8,-1)], '#d6cbb7', 1.7);
    crease([fp(-3,-8),fp(3,-8)], '#b3b4af', 1.3);
    crease([fp(-3,-6),fp(3,-6)], '#777b84', 1);
  }
  // These opaque shapes sit closest to the rear camera and occlude the wall-side limbs.
  // The sewn shorts and both hems sit over the connected hip/thigh roots.
  polygon([local(-20, -9), local(20, -9), local(24, 15), local(7, 20), local(0, 13),
    local(-7, 20), local(-24, 15)], '#41414b');
  plane([local(1, -6), local(16, -7), local(20, 12), local(9, 15), local(2, 8)], '#54515a');
  crease([local(-22, 14), local(-8, 17)], '#b3aaa0', 2);
  crease([local(22, 14), local(8, 17)], '#b3aaa0', 2);
  // One tapered back/shoulder shape follows the spine without changing height.
  const left = b.shoulders[0], right = b.shoulders[1];
  polygon([{ x: left.x - 3 * k, y: left.y }, { x: chest.x - 6 * k, y: chest.y - 5 * k },
    { x: chest.x + 7 * k, y: chest.y - 5 * k }, { x: right.x + 3 * k, y: right.y },
    { x: right.x + 4 * k, y: right.y + 15 * k }, local(16, -17), local(19, -5), local(2, -1),
    local(-18, -5), local(-16, -18), { x: left.x - 4 * k, y: left.y + 15 * k }], '#777174');
  plane([{ x: left.x - 1 * k, y: left.y + 13 * k }, { x: chest.x - 5 * k, y: chest.y + 19 * k },
    local(-10, -12), local(-16, -10)], '#6b666b');
  crease([{ x: chest.x + 10 * k, y: chest.y + 24 * k }, local(8, -15), local(-5, -12)], '#92898a', 1.8);
  crease([local(-12,-9),local(-5,-7),local(4,-8)], '#5e5b61', 1.2);
  cluster(local(8,-18), [[-2,-1],[3,-3],[5,-2],[1,1],[-3,2]], '#827c7f');
  cluster(local(-12,-26), [[-2,-4],[0,-3],[2,3],[0,7],[-2,3]], '#716b70');
  // Harness band and leg loops are seated on the pelvis, with a central tie-in.
  crease([local(-19, -3), local(0, -1), local(19, -3)], '#30323a', 5);
  crease([local(-19, -3), local(0, -1), local(19, -3)], '#aba393', 2);
  crease([local(-16, 0), local(-20, 12), local(-10, 16)], '#b1a99c', 2.4);
  crease([local(16, 0), local(20, 12), local(10, 16)], '#b1a99c', 2.4);
  polygon([local(-3, -5), local(3, -5), local(4, 3), local(-3, 3)], '#bcb29c');
  // Whole rear head/neck in Nur's existing warm, shoulder-length hair silhouette.
  // Broad waves are material clusters, never thin strands or a pasted face.
  const hx = chest.x, hy = chest.y - 4 * k;
  const h = (x: number, y: number): Point => ({ x: hx + x * k, y: hy + y * k });
  polygon([h(-7, -13), h(8, -13), h(9, 8), h(-9, 8)], shade);
  c.beginPath(); c.moveTo(hx - 26 * k, hy - 27 * k);
  c.bezierCurveTo(hx - 26 * k, hy - 49 * k, hx - 10 * k, hy - 60 * k, hx + 7 * k, hy - 57 * k);
  c.bezierCurveTo(hx + 25 * k, hy - 56 * k, hx + 30 * k, hy - 38 * k, hx + 26 * k, hy - 21 * k);
  c.lineTo(hx + 24 * k, hy - 12 * k); c.lineTo(hx + 28 * k, hy - 1 * k);
  c.lineTo(hx + 22 * k, hy + 5 * k); c.lineTo(hx + 12 * k, hy + 7 * k);
  c.lineTo(hx + 4 * k, hy + 3 * k); c.lineTo(hx - 4 * k, hy + 8 * k);
  c.lineTo(hx - 17 * k, hy + 6 * k); c.lineTo(hx - 27 * k, hy + 1 * k);
  c.lineTo(hx - 23 * k, hy - 8 * k); c.lineTo(hx - 26 * k, hy - 18 * k); c.closePath();
  c.fillStyle = '#4d3931'; c.fill(); c.strokeStyle = outline; c.lineWidth = 2.4 * k; c.stroke();
  c.beginPath(); c.moveTo(hx - 6 * k, hy - 51 * k);
  c.bezierCurveTo(hx - 24 * k, hy - 42 * k, hx - 11 * k, hy - 31 * k, hx - 17 * k, hy - 20 * k);
  c.bezierCurveTo(hx - 23 * k, hy - 9 * k, hx - 12 * k, hy - 5 * k, hx - 18 * k, hy + 2 * k);
  c.lineTo(hx - 23 * k, hy - 1 * k); c.bezierCurveTo(hx - 17 * k, hy - 12 * k, hx - 25 * k, hy - 20 * k, hx - 20 * k, hy - 32 * k);
  c.quadraticCurveTo(hx - 18 * k, hy - 47 * k, hx - 6 * k, hy - 51 * k); c.closePath(); c.fillStyle = '#64483a'; c.fill();
  c.beginPath(); c.moveTo(hx + 5 * k, hy - 51 * k);
  c.bezierCurveTo(hx + 24 * k, hy - 42 * k, hx + 11 * k, hy - 30 * k, hx + 17 * k, hy - 18 * k);
  c.quadraticCurveTo(hx + 24 * k, hy - 3 * k, hx + 14 * k, hy + 3 * k);
  c.lineTo(hx + 17 * k, hy - 7 * k); c.bezierCurveTo(hx + 18 * k, hy - 21 * k, hx + 6 * k, hy - 29 * k, hx + 11 * k, hy - 39 * k);
  c.closePath(); c.fillStyle = '#604437'; c.fill();
  plane([h(-5, -23), h(0, -31), h(2, -16), h(-2, -5), h(0, 2), h(-6, 5), h(-9, -1), h(-5, -10)], '#44322c');
  plane([h(-9,-47),h(-4,-50),h(2,-50),h(-3,-48),h(-7,-44),h(-11,-37),h(-12,-40)], '#70503f');
  plane([h(17,-39),h(20,-35),h(20,-28),h(18,-23),h(18,-31),h(16,-35)], '#6a4b3b');
  plane([h(-19,-18),h(-17,-14),h(-17,-9),h(-15,-4),h(-19,-7),h(-21,-13)], '#594034');
  c.restore();
}
