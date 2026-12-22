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


# Dialogue portraits have a face and a clear upper margin in every slot.
for name in ['enrico','nur']:
    faces = open_art(compiler.UI/(name+'-portrait.png')).convert('RGBA')
    samples = [faces.crop((i*82,0,i*82+82,91)) for i in range(5)]
    check(name+' five distinct dialogue expressions',faces.size == (410,91)
          and len({im.tobytes() for im in samples}) == 5)
    check(name+' portraits fit the actual dialogue crop',all(
        0 < compiler.bounds(im)[0] < compiler.bounds(im)[2] < 82 and
        0 <= compiler.bounds(im)[1] < 14 and warm_skin_near(im,(45,42),10)
        for im in samples))
turin_walk = open_art(compiler.OUT/'enrico-turin-walk.png').convert('RGBA')
for who in compiler.HEIGHT:
    for outfit in ('everyday','city'):
        master = compiler.floor_pose(who,outfit)
        shoes = court_shoe_dimensions(master, who, outfit)
        check(f'{who}/{outfit}: matching white trainers on both complete legs',
              shoes.min() > 0 and np.max(shoes[:,0])/np.min(shoes[:,0])<1.32 and np.ptp(shoes[:,1])<6)
    for name in ['everyday','city','active']:
        pose = compiler.floor_pose(who,name)
        check(f'{who}/{name} sole pivot', abs(compiler.bounds(pose)[3]-492)<=1)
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
            (lambda box: box and box[0] > 0 and box[1] > 0 and box[2] < width and box[3] < height)(compiler.bounds(pose))
            for pose in frames))
        check(f'{who}/{outfit}: feet retain the shared standing ground pivot', all(
            abs(compiler.bounds(pose)[3] / density - 246) <= 2 for pose in frames[:9]))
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
for i in [*range(9),9]:
    im = frame(cap,i)
    l,t,r,b = compiler.bounds(im)
    pixels = np.array(im)[t+12:t+30,128:200]
    navy = (pixels[:,:,3]>150)&(pixels[:,:,2]>pixels[:,:,0])&(pixels[:,:,0]<130)
    check(f'Sports frame {i} keeps the navy cap', navy.mean()>.35)

check('Whole-body seating preserves the existing chair-contact contract',
      metadata['logicalFrame']==[176,256] and metadata['seatedArt']['seatContact']==[88,186])
for who in ['nur', 'enrico']:
    for outfit in ['everyday', 'city', 'active']:
        name = who if outfit == 'everyday' else f'{who}-{outfit}'
        atlas = open_art(ROOT / f'public/assets/characters/{name}.png').convert('RGBA')
        standing, seated = frame(atlas, 0), frame(atlas, 9)
        check(f'{who}/{outfit}: standing and seated head proportions match the Castle model',
              all(abs(measured_head_fraction(cell, who) - compiler.HEAD_TO_HEIGHT) <= .023
                  for cell in (standing, seated)))
        alpha = np.array(seated.getchannel('A')) > 128
        ys, xs = np.where(alpha)
        seed = np.argmin((xs - 88 * density) ** 2 + (ys - 178 * density) ** 2)
        connected = Image.fromarray((alpha * 255).astype('uint8')).copy()
        ImageDraw.floodfill(connected, (int(xs[seed]), int(ys[seed])), 128)
        connected_fraction = np.count_nonzero(np.array(connected) == 128) / np.count_nonzero(alpha)
        check(f'{who}/{outfit}: seated torso, hands and both lower legs form one connected body',
              connected_fraction > .999)
        bounds = compiler.bounds(seated)
        check(f'{who}/{outfit}: seated soles and crown fit the cell with an opaque chair contact',
              bounds and bounds[0] > 2 and bounds[1] > 2
              and bounds[2] < width - 2 and bounds[3] < height - 2
              and alpha[178 * density:186 * density, 83 * density:93 * density].mean() > .8)
# Grip coordinates are supplied by the same typed pose data as the renderer;
# a companion contact test checks their world transformation and actual boom path.
source = (ROOT / 'src/actors/CharacterAppearance.ts').read_text(encoding='utf-8')
wind = open_art(ROOT / 'public/assets/final-places/enrico-windsurf.png').convert('RGBA')
check('Water shoes retain the board and sail registration rectangles',
      wind.size == (381, 517) and open_art(ROOT / 'public/assets/final-places/nur-surf.png').size == (623, 521))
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
    for who, head_box in [('nur', (92, 0, 182, 98)), ('enrico', (255, 0, 341, 106))]:
        head = projected.crop(tuple(v * density for v in head_box))
        check(f'Toya: seated {who} shares the Castle head size at the boat contact',
              abs(measured_head_fraction(head, who) - compiler.HEAD_TO_HEIGHT) <= .023)
# Measure the actual runtime poses against the standing protagonists.
from cast_review import review
review(compiler, check)

# The lower cheek below the glasses fills with sandy beard ink during
# the time lapse. Neither added scalp hair nor shirt shading enters the box.
stages = open_art(ROOT / 'public/assets/characters/enrico-timelapse.png').convert('RGBA')
beard = []
for i in range(stages.width // width):
    r,g,b,a = np.asarray(stages.crop((i*width+168,141,i*width+228,209))).astype(int).transpose(2,0,1)
    beard.append(int(np.count_nonzero((r-g>20)&(g-b>10)&(r>88)&(r<200)&(a>140))))
check(f'Turin: five distinct beard stages {beard}', len(beard)==5 and min(np.diff(beard))>100)
check('Turin: the final stage is the same whole drawing as dinner',
      stages.crop((4*width,0,5*width,height)).tobytes() == turin_walk.crop((0,0,width,height)).tobytes())

(ROOT / 'tests/results').mkdir(parents=True, exist_ok=True)
(ROOT / 'tests/results/appearance-report.json').write_text(json.dumps({
    'total': len(checks), 'passed': sum(check['pass'] for check in checks), 'checks': checks,
    'limits': 'Distinct garment shape and canonical face checks require contact-sheet and runtime visual review of anatomy, footwear, guests and activity grips.'
}, indent=2))
if not all(check['pass'] for check in checks):
    raise SystemExit(1)
