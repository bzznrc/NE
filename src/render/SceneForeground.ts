export type CutoutOutline = readonly (readonly [number, number])[];

const width = 1672, height = 941;

function traceOutline(c: CanvasRenderingContext2D, outline: CutoutOutline): void {
  c.moveTo(...outline[0]);
  for (let index = 1; index < outline.length; index++) c.lineTo(...outline[index]);
  c.closePath();
}

/** Repaint exact scenery pixels where a painted prop sits in front of live art. */
export function drawBackdropCutout(c: CanvasRenderingContext2D, image: CanvasImageSource,
  outlines: readonly CutoutOutline[], clearances: readonly CutoutOutline[] = []): void {
  c.save();
  c.beginPath();
  for (const outline of outlines) traceOutline(c, outline);
  c.clip();
  for (const clearance of clearances) {
    c.beginPath();
    c.rect(0, 0, width, height);
    traceOutline(c, clearance);
    c.clip('evenodd');
  }
  c.drawImage(image, 0, 0, width, height);
  c.restore();
}

type ForegroundCutout = {
  depth: number;
  outlines: readonly CutoutOutline[];
  clearances?: readonly CutoutOutline[];
};

// Fede stands between the left chairs. The back, seat and thin legs of
// the near chair cover her silhouette, with the floor visible between them.
const partyChair: ForegroundCutout = {
  depth: 920,
  outlines: [
    [[23, 663], [27, 655], [36, 650], [79, 651], [121, 656], [139, 664], [146, 678],
      [154, 708], [152, 730], [144, 744], [131, 750], [95, 749], [51, 741], [36, 731]],
    [[49, 784], [58, 778], [153, 754], [168, 754], [239, 764], [254, 773], [254, 780],
      [152, 810], [130, 810], [57, 797], [49, 792]],
    [[45, 737], [53, 739], [31, 926], [20, 926]],
    [[113, 741], [122, 742], [134, 792], [120, 941], [109, 941], [124, 795]],
    [[146, 804], [155, 804], [159, 896], [149, 896]],
    [[243, 776], [253, 776], [270, 928], [259, 928]],
  ],
};

const foreground: Readonly<Record<string, ForegroundCutout>> = {
  'vonder-common': {
    depth: 707,
    // Original room pixels in front of the guests behind each table.
    outlines: [
      // Back table, central pedestal, plant and the inside edge of each chair.
      [[702, 587], [761, 582], [786, 582], [848, 587], [848, 596], [787, 602],
        [787, 704], [776, 704], [776, 602], [707, 597]],
      [[749, 549], [756, 541], [768, 546], [762, 532], [770, 528], [777, 539],
        [788, 535], [799, 543], [799, 559], [786, 565], [786, 589], [764, 589], [764, 563]],
      [[688, 563], [731, 556], [746, 561], [752, 580], [746, 620], [777, 621],
        [779, 630], [724, 636], [716, 655], [691, 648]],
      [[798, 625], [830, 618], [874, 621], [880, 641], [804, 630],
        [798, 688], [794, 688]],
      [[823, 631], [830, 631], [830, 691], [824, 691]],
      // The ochre ottoman and chairs at the left table hide the far shoes.
      [[394, 640], [440, 634], [485, 636], [496, 644], [496, 698], [484, 709], [410, 708]],
      [[143, 635], [153, 620], [214, 612], [248, 619], [258, 647], [252, 693], [149, 705]],
      [[24, 663], [40, 647], [98, 650], [147, 662], [160, 687], [160, 742], [24, 753]],
      [[159, 665], [198, 651], [268, 642], [363, 643], [409, 656], [421, 668],
        [421, 686], [336, 706], [180, 699], [159, 688]],
      [[278, 631], [319, 608], [343, 611], [366, 627], [430, 633], [430, 690], [314, 690]],
      [[273, 620], [279, 609], [291, 609], [302, 626], [311, 607], [313, 637],
        [305, 644], [303, 663], [284, 663], [283, 642]],
    ],
  },
  'windsor-long-walk': {
    depth: 800,
    // The curling near armrest crosses the reader's hip. Its open ironwork
    // reveals the cushion, coat, or background that is actually behind it.
    outlines: [[[202, 691], [212, 695], [226, 696], [248, 693], [257, 695], [263, 701],
      [266, 707], [267, 714], [262, 719], [258, 724], [269, 729], [273, 737], [272, 740], [251, 740],
      [226, 733], [209, 728], [204, 709]]],
    clearances: [[[214, 704], [243, 702], [252, 700], [258, 704], [260, 711],
      [256, 720], [248, 724], [228, 722], [216, 717]]],
  },
  'amsterdam-canal': {
    depth: 905,
    // The two near bollards frame the playable strip. Their collars should
    // pass in front of a walker whose shoes are farther up the promenade.
    outlines: [
      [[389, 901], [395, 881], [398, 770], [394, 762], [397, 748], [405, 739], [416, 734],
        [427, 740], [436, 751], [440, 764], [437, 773], [441, 887], [448, 901],
        [439, 906], [399, 906]],
      [[793, 899], [800, 880], [804, 774], [800, 767], [800, 754], [808, 741], [818, 735],
        [828, 737], [838, 748], [842, 761], [839, 773], [841, 884], [846, 899],
        [838, 906], [805, 905]],
    ],
  },
  'amsterdam-apartment': {
    depth: 941,
    // The close dining table and pale chair interrupt the far-left floor
    // approach. Paint their existing contours back over the live cast.
    outlines: [
      // The near arm and throw sit in front of the seated pair.
      [[156, 620], [189, 612], [233, 603], [271, 600], [288, 607], [311, 607],
        [333, 612], [341, 622], [341, 712], [303, 754], [184, 754]],
      [[484, 768], [567, 770], [648, 777], [703, 778], [713, 783], [713, 805],
        [686, 822], [658, 841], [640, 902], [620, 941], [545, 941], [548, 881]],
      [[769, 941], [728, 941], [642, 941], [652, 883], [665, 832], [670, 821],
        [694, 811], [721, 799], [737, 785], [745, 768], [749, 764], [759, 765],
        [765, 768], [772, 775], [772, 786], [767, 811], [762, 839], [756, 869],
        [752, 895], [741, 941], [749, 941], [764, 941]],
    ],
  },
};

export function foregroundLayers(c: CanvasRenderingContext2D, image: CanvasImageSource | undefined,
  sceneId: string): { depth: number; draw: () => void }[] {
  const cutout = foreground[sceneId];
  if (!image || !cutout) return [];
  const layers = sceneId === 'vonder-common' ? [cutout, partyChair] : [cutout];
  return layers.map(layer => ({ depth: layer.depth,
    draw: () => drawBackdropCutout(c, image, layer.outlines, layer.clearances) }));
}
