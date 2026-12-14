"""Identity, distinct clothing and registration checks for the refined cast."""
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw
import numpy as np
import json
import re
import math
import importlib.util

ROOT = Path(__file__).resolve().parents[1]
from runtime_images import runtime_path

def open_art(path):
    return Image.open(runtime_path(path))

spec = importlib.util.spec_from_file_location('cast_compiler', ROOT / 'scripts/build-cast.py')
compiler = importlib.util.module_from_spec(spec)
spec.loader.exec_module(compiler)
checks = []
metadata = json.loads((ROOT / 'public/assets/characters/atlas.json').read_text())
density = metadata.get('density', 1)
width, height = metadata['frameWidth'], metadata['frameHeight']


def check(name, value):
    checks.append({'name': name, 'pass': bool(value)})
    print(('PASS ' if value else 'FAIL ') + name)


def frame(image, index):
    physical = metadata['logicalToPacked'][index]
    return image.crop((physical * width, 0, (physical + 1) * width, height))


def changed_pixels(a, b):
    channels = ImageChops.difference(a, b).split()
    difference = channels[0]
    for channel in channels[1:]:
        difference = ImageChops.lighter(difference, channel)
    return sum(difference.histogram()[1:])


def warm_skin_near(image, point, radius):
    x, y = point
    return any((lambda pixel: pixel[3] > 192 and pixel[0] > pixel[1] > pixel[2])(
        image.getpixel((px, py)))
        for py in range(max(0, y - radius), min(image.height, y + radius + 1))
        for px in range(max(0, x - radius), min(image.width, x + radius + 1)))


def garment_fraction(image, box, predicate):
    """Broad authored cloth region, excluding transparent cells and margins."""
    pixels = np.asarray(image.crop(tuple(round(value * density) for value in box))).astype(float)
    colors = pixels[pixels[:, :, 3] > 192, :3]
    return float(predicate(colors).mean()) if len(colors) else 0


# Tiny approved artwork retouches must never change registered heads, bodies,
# silhouettes or grips. Repeated gait frames inherit the one corrected source.
details = json.loads(compiler.FACE_DETAIL_METADATA.read_text())
for filename, targets in details['targets'].items():
    source = Image.open(compiler.SOURCE / filename).convert('RGBA')
    compiler.apply_beard_trim(source, filename)
    compiler.apply_footwear(source, filename)
    original_detail = np.array(source)
    retouched_detail = np.array(compiler.retouched_source(compiler.SOURCE / filename))
    difference = np.any(original_detail != retouched_detail, axis=2)
    allowed = np.zeros(difference.shape, dtype=bool)
    populated = []
    for x, y, w, h, *_ in targets:
        allowed[y:y + h, x:x + w] = True
        populated.append(np.count_nonzero(difference[y:y + h, x:x + w]) >= 20)
    for repair in details.get('lensRepairs', {}).get(filename, []):
        for offset in repair['shiftX']:
            _, (x, y), mask = compiler.lens_patch(Image.fromarray(original_detail), repair, offset)
            allowed[y:y + mask.height, x:x + mask.width] |= np.asarray(mask) != 0
    check(f'{filename}: every retouched eye stays inside its registered lens',
          all(populated) and not np.any(difference & ~allowed)
          and np.array_equal(original_detail[:, :, 3], retouched_detail[:, :, 3]))
meal_art = compiler.compile_scripted_pose('meal-nur.png')
meal_runtime = open_art(ROOT / 'public/assets/characters/meal-nur.png').convert('RGBA')
meal_source = compiler.retouched_source(compiler.SOURCE / 'meal-nur.png')
meal_crops = compiler.SCRIPTED_CROPS['meal-nur.png']
check('Osaka Nur: only the complete eating and handset drawings ship with their registered eyes',
      meal_runtime.size == meal_art.size == (1124, 724) and meal_art.tobytes() == meal_runtime.tobytes()
      and all(any(left <= x < right for left, _, right, _ in meal_crops)
              and np.count_nonzero(np.all(np.asarray(meal_source.crop((x, y, x + w, y + h)))[:, :, :3]
                                           < [140, 100, 75], axis=2)) >= 20
              for x, y, w, h in details['targets']['meal-nur.png']))
book_source = Image.open(compiler.SOURCE / details['bookTarget']).convert('RGBA')
compiler.apply_beard_trim(book_source, details['bookTarget'])
compiler.apply_footwear(book_source, details['bookTarget'])
book_original = np.array(book_source)
book_detail = np.array(compiler.retouched_source(compiler.SOURCE / details['bookTarget']))
book_mask = Image.new('L', (book_original.shape[1], book_original.shape[0]))
for surface in details['bookSurfaces']:
    ImageDraw.Draw(book_mask).polygon([tuple(point) for point in surface['polygon']], fill=255)
book_difference = np.any(book_original != book_detail, axis=2)
check('Reading book: teal front/back covers and ochre spine stay inside the registered book surfaces',
      np.count_nonzero(book_difference) > 500
      and not np.any(book_difference & (np.array(book_mask) == 0))
      and all(book_detail[y, x, 0] + 30 < book_detail[y, x, 1]
              for x, y in ((1530, 342), (1580, 350), (644, 375)))
      and book_detail[350, 1553, 0] > book_detail[350, 1553, 1] + 40
      and np.array_equal(book_original[:, :, 3], book_detail[:, :, 3]))

for filename, patches in compiler.beard_patches().items():
    source = Image.open(compiler.SOURCE / filename).convert('RGBA')
    trimmed = source.copy()
    compiler.apply_beard_trim(trimmed, filename)
    difference = np.any(np.asarray(trimmed) != np.asarray(source), axis=2)
    allowed = np.zeros(difference.shape, dtype=bool)
    changes = []
    for edit in patches:
        x, y = edit['at']
        with Image.open(compiler.BEARD_SOURCE / edit['patch']) as patch:
            area = allowed[y:y + patch.height, x:x + patch.width]
            area |= np.asarray(patch.getchannel('A')) > 0
            changes.append(np.any(difference[y:y + patch.height, x:x + patch.width] & area))
    check(f'{filename}: every cheek edit stays inside its measured patch and keeps the original silhouette',
          all(changes) and not np.any(difference & ~allowed)
          and source.getchannel('A').tobytes() == trimmed.getchannel('A').tobytes())


# Every source pose with visible footwear must ship its wearer's colourway.
expected_pairs = {
    'tennis-shoes.png': {
        'enrico': {'walking-source.png': 2, 'seated.png': 2, 'couch-gaming.png': 1,
                   'couch-high-five.png': 1, 'enrico-reading-pair.png': 2,
                   'icecream-holding-pixel-v2.png': 1, 'enrico-timelapse.png': 6},
        'nur': {'walking-source.png': 2, 'seated.png': 2, 'couch-gaming.png': 1,
                'couch-high-five.png': 1, 'icecream-holding-pixel-v2.png': 1},
    },
    'running-shoes.png': {
        'enrico': {'walking-source.png': 1, 'seated.png': 1},
        'nur': {'walking-source.png': 1, 'seated.png': 1, 'nur-climb-rear.png': 3},
    },
}
footwear = {}
for path in compiler.FOOTWEAR_METADATA:
    recipe = json.loads(path.read_text())
    model = recipe['source']
    for who, sheets in recipe['placements'].items():
        check(f'{who}/{model}: all standing, seated and contextual poses have footwear',
              {name: len(pairs) for name, pairs in sheets.items()} == expected_pairs[model][who])
        for name, pairs in sheets.items():
            footwear.setdefault(name, []).extend((who, model, pair) for pair in pairs)
for name, placements in footwear.items():
    original = Image.open(compiler.SOURCE / name).convert('RGBA')
    painted = original.copy()
    compiler.apply_footwear(painted, name)
    before, after = np.asarray(original), np.asarray(painted)
    changed = np.any(before != after, axis=2)
    allowed = np.zeros(changed.shape, dtype=bool)
    for index, (who, model, (x, y, w, h, _)) in enumerate(placements):
        box = np.s_[y:y + h, x:x + w]
        allowed[box] = True
        red, green, blue, alpha = after[box].astype(np.int16).transpose(2, 0, 1)
        opaque = alpha >= 192
        if model == 'tennis-shoes.png':
            white = opaque & (green > 206) & (red >= green) & (red - blue < 34)
            tab = (blue > green + 12) if who == 'enrico' else (green > blue + 7) & (green > red + 9)
            colour_ok = white.sum() > .15 * opaque.sum() and (opaque & tab).sum() >= 3
        else:
            neutral = opaque & (abs(red - blue) < 15)
            light = neutral & (green >= 198)
            dark = neutral & (green < 95)
            colour_ok = (light.sum() > .05 * opaque.sum() if who == 'nur'
                         else not light.any() and dark.sum() > .27 * opaque.sum())
        old_rows = np.flatnonzero((before[box][:, :, 3] >= 192).any(axis=1))
        new_rows = np.flatnonzero(opaque.any(axis=1))
        check(f'{name} {who}/{model} {index + 1}: registered colourway and sole height',
              colour_ok and len(old_rows) and len(new_rows) and abs(old_rows[-1] - new_rows[-1]) <= 2
              and changed[box].sum() > .02 * opaque.sum())
    check(f'{name}: all footwear edits stay inside the fitted ankle and shoe drawings',
          not changed[~allowed].any()
          and all(w < original.width * .25 and h < original.height * .2
                  for _, _, (_, _, w, h, _) in placements))

turin_walk = open_art(ROOT / 'public/assets/characters/enrico-turin-walk.png').convert('RGBA')
turin_head = compiler.turin_master().crop((0,0,width,150*density))
check('Turin: all five gait cells keep the registered final montage head, height and ground contact',
      turin_walk.size == (width*5,height) and all(
          turin_walk.crop((i*width,0,(i+1)*width,150*density)).tobytes() == turin_head.tobytes()
          and abs(turin_walk.crop((i*width,0,(i+1)*width,height)).getbbox()[3] / density - 246) <= 2
          for i in range(5)))

if compiler.SOURCE_FAMILY == 'likeness':
    idle = {(who, outfit): frame(open_art(ROOT / 'public/assets/characters' /
        (f'{who}.png' if outfit == 'everyday' else f'{who}-{outfit}.png')).convert('RGBA'), 0)
        for who in compiler.HEIGHT for outfit in compiler.RUNTIME_OUTFITS}
    source_water = compiler.wardrobe()
    cool = lambda rgb: (rgb[:, 2] >= rgb[:, 0]) & (rgb[:, 1] >= rgb[:, 0])
    neutral = lambda rgb: rgb.max(axis=1) - rgb.min(axis=1) < 35
    muted_cool = lambda rgb: neutral(rgb) & (rgb[:, 2] >= rgb[:, 0] - 8) & (rgb[:, 1] <= rgb[:, 2] + 8)
    brown = lambda rgb: (rgb[:, 0] > rgb[:, 1] + 10) & (rgb[:, 1] > rgb[:, 2] + 5)
    check('Enrico everyday: Oxford cloth is predominantly light blue',
          garment_fraction(idle['enrico', 'everyday'], (65, 120, 100, 155),
              lambda rgb: cool(rgb) & (rgb.mean(axis=1) > 110)) > .75)
    for outfit in ['everyday', 'city']:
        check(f'Enrico/{outfit}: chinos retain the coordinated warm brown cloth',
              garment_fraction(idle['enrico', outfit], (62, 185, 102, 210), brown) > .8)
    for who in compiler.HEIGHT:
        check(f'{who}: city jacket has cool blue-grey/navy cloth rather than the former warm/teal palette',
              garment_fraction(idle[who, 'city'], (62, 125, 78, 158), muted_cool) > .75)
        check(f'{who}: sport top uses broad neutral grey values',
              garment_fraction(idle[who, 'active'], (65, 130, 104, 160), neutral) > .75)
        check(f'{who}: retained water source uses coordinated charcoal and grey cloth',
              garment_fraction(source_water[who, 'water'], (65, 130, 105, 165),
                  lambda rgb: neutral(rgb) & (rgb.max(axis=1) < 110)) > .65)


for who in ['nur', 'enrico']:
    original = open_art(ROOT / f'public/assets/characters/{who}.png').convert('RGBA')
    original_idle = frame(original, 0)
    head_end = 100 if who == 'nur' else 87
    for outfit in ['city', 'active']:
        image = open_art(ROOT / f'public/assets/characters/{who}-{outfit}.png').convert('RGBA')
        frames = [frame(image, index) for index in range(10)]
        extra = metadata['nurActiveAscent']['poses'] if (who, outfit) == ('nur', 'active') else []
        check(f'{who}/{outfit}: common cell size and registered pose count',
              image.size == (width * (metadata['columns'] + len(extra)), height))
        if extra:
            for index, name in enumerate(extra, metadata['nurActiveAscent']['firstColumn']):
                cell = image.crop((index * width, 0, (index + 1) * width, height))
                left, top, right, bottom = cell.getchannel('A').getbbox()
                check(f'Nur sports: whole {name} drawing fits inside its cell', 0 < left < right < width and 0 < top < bottom < height)
        check(f'{who}/{outfit}: all poses keep transparent cell margins', all(
            (lambda box: box and box[0] > 0 and box[1] > 0 and box[2] < width and box[3] < height)(pose.getchannel('A').getbbox())
            for pose in frames))
        check(f'{who}/{outfit}: feet retain the shared standing ground pivot', all(
            abs(pose.getchannel('A').getbbox()[3] / density - 246) <= 2 for pose in frames[:9]))
        # Each head belongs to its complete source drawing. Pasting an old face
        # or neck onto a different body introduced visible horizontal seams.
        # Stable pixels within the gait are testable; likeness across outfits
        # is reviewed on the native contact sheet, not certified by this check.
        head_box = (0, 0, width, head_end * density)
        own_head = frames[0].crop(head_box)
        check(f'{who}/{outfit}: complete source face and glasses stay stable throughout walking', all(
            pose.crop(head_box).tobytes() == own_head.tobytes() for pose in frames[1:9]))
        check(f'{who}/{outfit}: independently illustrated garments change substantial pixels',
              changed_pixels(frames[0], original_idle) > width * height * .025)
        check(f'{who}/{outfit}: clothing has a distinct silhouette, not a whole-image tint',
              changed_pixels(frames[0].getchannel('A').convert('RGBA'), original_idle.getchannel('A').convert('RGBA'))
              > width * height * .005)

cap = open_art(ROOT / 'public/assets/characters/enrico-active.png').convert('RGBA')
check('Enrico walking cap: navy rear edge stays intact with clear space behind it, without uncapped curls', all(
    all((lambda pixel: pixel[3] > 192 and max(pixel[:3]) < 130 and pixel[2] >= pixel[0])(
        frame(cap, index).getpixel((x * density, y * density)))
        for x, y in [(55, 50), (58, 45), (70, 35)])
    and all(frame(cap, index).getpixel((x * density, y * density))[3] == 0
            for x, y in [(40, 60), (40, 65)])
    for index in range(9)))

# Seated cells are finished whole-body illustrations. A disconnected lower leg
# or a floating skin chip cannot pass just because a table hides it in one scene.
seated_config = json.loads((compiler.SOURCE / 'seated.json').read_text())
check('Whole-body seating preserves the existing chair-contact contract',
      seated_config['logicalFrame'] == [176, 256]
      and seated_config['seatContact'] == [88, 186]
      and seated_config['referenceAdultHeight'] == 208)
for who in ['nur', 'enrico']:
    for outfit in ['everyday', 'city', 'active']:
        name = who if outfit == 'everyday' else f'{who}-{outfit}'
        seated = frame(open_art(ROOT / f'public/assets/characters/{name}.png').convert('RGBA'), 9)
        alpha = np.array(seated.getchannel('A')) > 128
        ys, xs = np.where(alpha)
        seed = np.argmin((xs - 88 * density) ** 2 + (ys - 178 * density) ** 2)
        connected = Image.fromarray((alpha * 255).astype('uint8')).copy()
        ImageDraw.floodfill(connected, (int(xs[seed]), int(ys[seed])), 128)
        connected_fraction = np.count_nonzero(np.array(connected) == 128) / np.count_nonzero(alpha)
        check(f'{who}/{outfit}: seated torso, hands and both lower legs form one connected body',
              connected_fraction > .999)
        bounds = seated.getchannel('A').getbbox()
        check(f'{who}/{outfit}: seated soles and crown fit the cell with an opaque chair contact',
              bounds and bounds[0] > 2 and bounds[1] > 2
              and bounds[2] < width - 2 and bounds[3] < height - 2
              and alpha[178 * density:186 * density, 83 * density:93 * density].mean() > .8)
seated_cap = frame(cap, 9)
cap_pixel = seated_cap.getpixel((80 * density, 47 * density))
check('Enrico seated sports: complete head retains its own opaque navy cap crown',
      cap_pixel[3] > 192 and max(cap_pixel[:3]) < 140 and cap_pixel[2] >= cap_pixel[0])

# Grip coordinates are supplied by the same typed pose data as the renderer;
# a companion contact test checks their world transformation and actual boom path.
source = (ROOT / 'src/actors/CharacterAppearance.ts').read_text(encoding='utf-8')
wind = open_art(ROOT / 'public/assets/final-places/enrico-windsurf.png').convert('RGBA')
pose_match = re.search(r'enricoWind\s*:\s*\{.*?width\s*:\s*([\d.]+)\s*,\s*height\s*:\s*([\d.]+)', source, re.DOTALL)
logical_width, logical_height = map(float, pose_match.groups()) if pose_match else (wind.width, wind.height)
pixel_scale = (wind.width / logical_width, wind.height / logical_height)
radius = math.ceil(2 * max(pixel_scale))
grips = []
for name in ['frontGrip', 'rearGrip']:
    match = re.search(rf'{name}\s*:\s*\{{\s*x\s*:\s*([\d.]+)\s*,\s*y\s*:\s*([\d.]+)', source)
    if match:
        grips.append(tuple(round(float(value) * scale) for value, scale in zip(match.groups(), pixel_scale)))
check('Windsurf declares both measured hand contacts inside its source artwork',
      len(grips) == 2 and all(0 <= x < wind.width and 0 <= y < wind.height for x, y in grips))
check('Windsurf hand contacts meet visible warm skin pixels', len(grips) == 2 and all(
    warm_skin_near(wind, point, radius) for point in grips))

canoe = open_art(ROOT / 'public/assets/japan/canoe.png').convert('RGBA')
canoe_match = re.search(r'CANOE_POSE\s*=\s*\{\s*width\s*:\s*([\d.]+)\s*,\s*pivotX\s*:\s*([\d.]+)\s*,\s*pivotY\s*:\s*([\d.]+)\s*,\s*grips\s*:\s*\[([^\]]+)', source)
canoe_grips = []
if canoe_match:
    logical_width, pivot_x, pivot_y = map(float, canoe_match.groups()[:3])
    canoe_scale = canoe.width / logical_width
    canoe_grips = [tuple(round((float(value) + pivot) * canoe_scale)
                        for value, pivot in zip(match, [pivot_x, pivot_y]))
                   for match in re.findall(r'\{x:([\d.-]+),y:([\d.-]+)\}', canoe_match.group(4))]
check('Canoe replacement has detailed art for both occupants and craft',
      canoe.width >= 1000 and canoe.height >= 400)
check('Both canoe paddle pivots register with the occupants upper hands',
      len(canoe_grips) == 2 and all(warm_skin_near(canoe, point, math.ceil(2 * canoe_scale)) for point in canoe_grips))
(ROOT / 'tests/results').mkdir(parents=True, exist_ok=True)
(ROOT / 'tests/results/appearance-report.json').write_text(json.dumps({
    'total': len(checks), 'passed': sum(check['pass'] for check in checks), 'checks': checks,
    'limits': 'Distinct garment shape and canonical face checks require contact-sheet and runtime visual review of anatomy, footwear, guests and activity grips.'
}, indent=2))
if not all(check['pass'] for check in checks):
    raise SystemExit(1)
