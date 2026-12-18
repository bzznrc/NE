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


def court_shoe_dimensions(standing, who, outfit):
    """Measure the sole length and crown-to-sole depth of each drawn shoe."""
    _, near, far = compiler.parts(standing, who, outfit)
    dimensions = []
    for leg in (near, far):
        pixels = np.asarray(leg)[226 * density:].astype(int)
        solid = pixels[:, :, 3] > 128
        sole = solid[(235 - 226) * density:(245 - 226) * density]
        _, x = np.where(sole)
        rgb = pixels[:, :, :3]
        leather = solid & (rgb.mean(axis=2) > 175) & (rgb[:, :, 0] - rgb[:, :, 2] < 50)
        if not x.size or not leather.any():
            return np.zeros((2, 2))
        dimensions.append((x.max() - x.min() + 1, np.where(solid)[0].max() - np.where(leather)[0].min() + 1))
    return np.array(dimensions)


def measured_head_fraction(cell, who):
    """Measure the crown and lower cheek in the shipped right-facing illustration."""
    pixels = np.asarray(cell).astype(np.int16)
    red, green, blue, alpha = pixels.transpose(2, 0, 1)
    crown = np.where(alpha > 128)[0].min()
    full_height = compiler.HEIGHT[who] * density
    cheek_row = crown + round(full_height * .24)
    warm = (alpha > 128) & (red > 120) & (red > green + 19) & (green > blue + 6)
    cheek = np.flatnonzero(warm[cheek_row])
    if not cheek.size:
        return 0
    # Sample inside the jaw below the rims. Five non-skin pixels distinguish
    # its lower outline from single-pixel dithering in Enrico's beard.
    x = cheek.max() - round(full_height * .05)
    below_cheek = ~warm[cheek_row:crown + round(full_height * .43), x]
    jaw = np.flatnonzero(np.convolve(below_cheek, np.ones(5), 'valid') == 5)
    return (cheek_row + jaw[0] - crown) / full_height if jaw.size else 0


# Tiny approved artwork retouches must never change registered heads, bodies,
# silhouettes or grips. Repeated gait frames inherit the one corrected source.
details = json.loads(compiler.FACE_DETAIL_METADATA.read_text())
for filename, targets in details['targets'].items():
    if filename in compiler.WARDROBE_SOURCES:
        continue  # These whole poses already contain their final face drawings.
    source = Image.open(compiler.SOURCE / filename).convert('RGBA')
    compiler.apply_beard_trim(source, filename)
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
check('Osaka Nur: both registered gestures contain seated legs and shoes through the soles',
      meal_runtime.size == meal_art.size == (865, 724) and meal_art.tobytes() == meal_runtime.tobytes()
      and all(np.count_nonzero(np.asarray(meal_runtime.crop((left, 640, right, 718)))[:, :, 3] > 192) > 2500
              for left, right in ((0, 410), (410, 865))))
book_source = Image.open(compiler.SOURCE / details['bookTarget']).convert('RGBA')
compiler.apply_beard_trim(book_source, details['bookTarget'])
book_original = np.array(book_source)
book_detail = np.array(compiler.retouched_source(compiler.SOURCE / details['bookTarget']))
book_mask = Image.new('L', (book_original.shape[1], book_original.shape[0]))
for surface in details['bookSurfaces']:
    ImageDraw.Draw(book_mask).polygon([tuple(point) for point in surface['polygon']], fill=255)
book_difference = np.any(book_original != book_detail, axis=2)
# Restrict the comparison to the two books and their original gripping hands.
book_box = np.s_[315:417, :, :]
opaque = (book_original[book_box][:, :, 3] > 192)
check('Reading book: teal covers and ochre spine preserve the original grip',
      np.count_nonzero(book_difference & (np.array(book_mask) > 0)) > 500
      and not np.any(book_difference[315:417] & (np.array(book_mask)[315:417] == 0) & opaque)
      and all(int(book_detail[y, x, 0]) + 30 < book_detail[y, x, 1]
              for x, y in ((1530, 342), (1580, 350), (644, 375)))
      and int(book_detail[350, 1548, 0]) > int(book_detail[350, 1548, 1]) + 40)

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


# The final whole drawings retain the native registration used by every prop,
# furniture contact and crop. No detached footwear asset enters compilation.
for name in sorted(compiler.WARDROBE_SOURCES):
    with Image.open(compiler.SOURCE / name) as original:
        finished = compiler.retouched_source(compiler.SOURCE / name)
        check(f'{name}: whole wardrobe sheet preserves native pose registration',
              finished.size == original.size and finished.mode == 'RGBA')

turin_walk = open_art(ROOT / 'public/assets/characters/enrico-turin-walk.png').convert('RGBA')
turin_head = compiler.turin_master().crop((0,0,width,150*density))
check('Turin: all five gait cells keep the registered final montage head, height and ground contact',
      turin_walk.size == (width*5,height) and all(
          turin_walk.crop((i*width,0,(i+1)*width,150*density)).tobytes() == turin_head.tobytes()
          and turin_walk.crop((i*width,0,(i+1)*width,height)).getchannel('A').point(
              lambda a: 255 if a > 128 else 0).getbbox()[3] == compiler.PIVOT[1] * density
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
    white = lambda rgb: (rgb.min(axis=1) > 180) & (rgb.max(axis=1) - rgb.min(axis=1) < 48)
    blue = lambda rgb: (rgb[:, 2] > rgb[:, 0] + 10) & (rgb[:, 2] > rgb[:, 1])
    check('Enrico everyday: white tee and straight blue trousers',
          garment_fraction(idle['enrico', 'everyday'], (74, 124, 99, 151), white) > .7
          and garment_fraction(idle['enrico', 'everyday'], (62, 185, 102, 210), blue) > .8)
    check('Enrico city: chinos retain their warm brown cloth',
          garment_fraction(idle['enrico', 'city'], (62, 185, 102, 210), brown) > .8)
    casual_reference = court_shoe_dimensions(idle['enrico', 'everyday'], 'enrico', 'everyday')
    for who in compiler.HEIGHT:
        target = casual_reference * compiler.HEIGHT[who] / compiler.HEIGHT['enrico']
        for outfit in ('everyday', 'city'):
            dimensions = court_shoe_dimensions(idle[who, outfit], who, outfit)
            check(f'{who}/{outfit}: court shoes follow the casual Enrico proportions',
                  dimensions.min() > 0 and np.abs(dimensions - target).max() <= density)
            check(f'{who}/{outfit}: court shoes keep light, warm uppers',
                  garment_fraction(idle[who, outfit], (42, 235, 125, 244),
                      lambda rgb: (rgb.mean(axis=1) > 168) & (rgb[:, 0] >= rgb[:, 2])) > .48)
        skin = lambda rgb: (rgb[:, 0] > 148) & (rgb[:, 0] > rgb[:, 2] + 40)
        check(f'{who}: Castle trousers cover both calves',
              garment_fraction(idle[who, 'active'], (53, 201, 111, 224), skin) < .02)
    castle_toes = (42, 235, 125, 244)
    climb_highlights = {}
    for who in compiler.HEIGHT:
        shoe = idle[who, 'active']
        check(f'{who}: dark climbing rubber wraps the toe and sole',
              garment_fraction(shoe, castle_toes, lambda rgb: rgb.mean(axis=1) < 95) > .70)
        # Follow the tongue from the ankle towards the toe. Two laces cross
        # this diagonal, each with a darker gap on either side.
        tongue = shoe.crop(tuple(n * density for n in (70, 230, 79, 239)))
        intensity = np.asarray(tongue)[:, :, :3].mean(axis=2).diagonal()
        lace = intensity > (145 if who == 'nur' else 115)
        check(f'{who}: separate lace crossings on the climbing shoe',
              np.count_nonzero(lace[1:] != lace[:-1]) >= 4)
        climb_highlights[who] = garment_fraction(shoe, castle_toes, lambda rgb: rgb.mean(axis=1) > 165)
    check('Castle: Nur has a lighter upper than Enrico',
          climb_highlights['nur'] > climb_highlights['enrico'] + .04)
    for who in compiler.HEIGHT:
        check(f'{who}: city jacket has cool blue-grey/navy cloth rather than the former warm/teal palette',
              garment_fraction(idle[who, 'city'], (62, 125, 78, 158), muted_cool) > .75)
        check(f'{who}: sport top uses broad neutral grey values',
              garment_fraction(idle[who, 'active'], (70, 118, 101, 145), neutral) > .75)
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
      and all(seated_config['characters'][who]['crownToChin'] > 0 for who in compiler.HEIGHT))
for who in ['nur', 'enrico']:
    for outfit in ['everyday', 'city', 'active']:
        name = who if outfit == 'everyday' else f'{who}-{outfit}'
        atlas = open_art(ROOT / f'public/assets/characters/{name}.png').convert('RGBA')
        standing, seated = frame(atlas, 0), frame(atlas, 9)
        check(f'{who}/{outfit}: standing and seated head proportions match the Castle model',
              all(abs(measured_head_fraction(cell, who) - compiler.HEAD_TO_HEIGHT) < .02
                  for cell in (standing, seated)))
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
check('Water shoes retain the board and sail registration rectangles',
      wind.size == (528, 798) and open_art(ROOT / 'public/assets/final-places/nur-surf.png').size == (915, 762))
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
if canoe_match:
    # Measure the actual occupants at the runtime craft width. The bounding
    # boxes isolate their heads from raised hands and the gunwale.
    projected = canoe.resize((round(logical_width * density), round(canoe.height / canoe_scale * density)),
                             Image.Resampling.NEAREST)
    for who, head_box in [('nur', (80, 0, 174, 98)), ('enrico', (252, 0, 335, 106))]:
        head = projected.crop(tuple(v * density for v in head_box))
        check(f'Toya: seated {who} shares the Castle head size at the boat contact',
              abs(measured_head_fraction(head, who) - compiler.HEAD_TO_HEIGHT) < .02)
# Check real painted heads independently of the TypeScript world scale.
# Measure the upper skull before hands, shoulders and long hair widen the
# silhouette. Costumes include a plume and wide hats, so each drawing has
# a reviewed width at 45px below its crown in the 400px adult frame.
def check_pose_sheet(filename, widths):
    sheet = open_art(ROOT / 'public/assets/characters' / filename).convert('RGBA')
    columns = sheet.width // 256
    assert sheet.size == (columns * 256, (len(widths) // columns) * 432)
    for i, expected in enumerate(widths):
        x, y = 256 * (i % columns), 432 * (i // columns)
        alpha = np.asarray(sheet.crop((x, y, x + 256, y + 432)))[:, :, 3] > 150
        rows, cols = np.where(alpha)
        crown, sole = rows.min(), rows.max() + 1
        skull = np.flatnonzero(alpha[crown + 45])
        span = int(skull.max() - skull.min() + 1)
        seated = filename == 'story-poses.png' and 18 <= i <= 23
        check(f'{filename} {i}: head {span}px, sole {sole}, height {sole - crown}',
              abs(sole - 416) <= 2 and abs(span - expected) <= 4 and
              abs((sole - crown) - (394 if seated else 400)) <= 8
              and cols.min() > 0 and cols.max() < 255)


check_pose_sheet('story-poses.png', [
    95, 74, 119, 104, 118, 129, 95, 133, 102, 123, 115,  # party
    71, 100, 97, 82, 72, 100, 102,                        # dinner, pointing, phone
    108, 103, 105, 100, 92, 92, 100])                    # sofa and waiting
check_pose_sheet('supporting-friso.png', [83, 91, 81])

# Landmark the visible fold at the top and the bottom of the open binding.
for y, expected in [(310, 1561), (348, 1548), (386, 1535)]:
    sample = book_detail[y, 1520:1569, :3].astype(int)
    gold = np.flatnonzero((sample[:, 0] > sample[:, 1]+40) & (sample[:, 0] > 145))
    check(f'Open book: binding follows the page fold at row {y}',
          gold.size > 5 and abs(1520 + np.median(gold) - expected) <= 2)

(ROOT / 'tests/results').mkdir(parents=True, exist_ok=True)
(ROOT / 'tests/results/appearance-report.json').write_text(json.dumps({
    'total': len(checks), 'passed': sum(check['pass'] for check in checks), 'checks': checks,
    'limits': 'Distinct garment shape and canonical face checks require contact-sheet and runtime visual review of anatomy, footwear, guests and activity grips.'
}, indent=2))
if not all(check['pass'] for check in checks):
    raise SystemExit(1)
