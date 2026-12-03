"""Registered pixel cast checks. Visual likeness still requires inspection."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageChops, ImageFilter
import hashlib
import json
import importlib.util
import tempfile
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
from runtime_images import runtime_path

def open_art(path):
    return Image.open(runtime_path(path))

checks = []
metadata = json.loads((ROOT / 'public/assets/characters/atlas.json').read_text())
density = metadata.get('density', 1)
width, height = metadata['frameWidth'], metadata['frameHeight']
spec = importlib.util.spec_from_file_location('cast_compiler', ROOT / 'scripts/build-cast.py')
compiler = importlib.util.module_from_spec(spec)
spec.loader.exec_module(compiler)


def check(name, value):
    checks.append({'name': name, 'pass': bool(value)})
    print(('PASS ' if value else 'FAIL ') + name)


def frame(image, index):
    physical = metadata['logicalToPacked'][index]
    return image.crop((physical * width, 0, (physical + 1) * width, height))


check('Cast stores real 2x pixels with unchanged logical cell size',
      density == 2 and [width, height] == [352, 512]
      and metadata.get('logicalFrame') == [176, 256])
check('Metadata registers the ground pivot in raster pixels',
      metadata['footPivot'] == [88 * density, 246 * density])
source = open_art(compiler.SOURCE / 'walking-source.png')
check('Eight-pose selected source has full raster coverage for 2x bodies',
      source.width >= 1408 and source.height >= 832)
check('The complete explicitly selected cast source family is present before compilation',
      all(path.is_file() for path in compiler.preflight_sources()))
selected_source = compiler.SOURCE
try:
    with tempfile.TemporaryDirectory(prefix='ne-cast-preflight-') as missing_family:
        compiler.SOURCE = Path(missing_family)
        try:
            compiler.preflight_sources()
            rejected_missing_family = False
        except ValueError as error:
            rejected_missing_family = 'Incomplete selected cast source family:' in str(error)
finally:
    compiler.SOURCE = selected_source
check('An incomplete chosen family fails preflight instead of mixing in previous likenesses', rejected_missing_family)

# A complete source body partitions into its garment/hand layer and two intact
# original legs. Verify native pixels and the recombined idle: a new mask cannot
# hide a seam with a copied thigh, a shifted shin or a static strip of bare skin.
masters = compiler.wardrobe()
for outfit in (['everyday', 'city'] if compiler.SOURCE_FAMILY == 'likeness' else ['everyday']):
    trouser_source = masters['nur', outfit].getchannel('A')
    interior = np.array(trouser_source.filter(ImageFilter.MinFilter(5))) > 245
    root_band = np.zeros_like(interior)
    root_band[174 * density:179 * density, 55 * density:118 * density] = True
    root_pixels = interior & root_band
    asset = 'nur.png' if outfit == 'everyday' else 'nur-city.png'
    nur_gait = open_art(ROOT / 'public/assets/characters' / asset).convert('RGBA')
    check(f'Nur/{outfit}: native hip underlap prevents light alpha seams at both stride extremes',
          np.count_nonzero(root_pixels) > 40 and all(
              np.array(frame(nur_gait, index).getchannel('A'))[root_pixels].min() > 192
              for index in [3, 7]))
check('Waterwear source remains available for coherent whole canoe/board poses', all((compiler.SOURCE / file).is_file() for file in ['walking-source.png', 'water.png', 'canoe.png']))

for who in compiler.HEIGHT:
    head = masters[who, 'everyday'].crop((0, 0, width, compiler.PORTRAIT_BOTTOM[who] * density))
    expected = head.crop(head.getbbox())
    portrait = open_art(ROOT / f'public/assets/ui/{who}-portrait.png').convert('RGBA')
    check(f'{who}: portrait is the complete selected source head and neck, never a pasted face',
          portrait.size == expected.size and portrait.tobytes() == expected.tobytes())


def occupied_runs(alpha, y):
    active = False
    runs = 0
    for x in range(alpha.width):
        occupied = alpha.getpixel((x, y)) > 128
        if occupied and not active:
            runs += 1
        active = occupied
    return runs


def opaque_view(image):
    background = Image.new('RGBA', image.size, '#d5cbbb')
    background.alpha_composite(image)
    return background.convert('RGB')


for who in compiler.HEIGHT:
    for outfit in compiler.RUNTIME_OUTFITS:
        master = masters[who, outfit]
        upper, near, far = compiler.parts(master, who, outfit)
        source_pixels = np.array(master)
        for label, leg in [('near', near), ('far', far)]:
            pixels = np.array(leg)
            present = pixels[:, :, 3] > 0
            check(f'{who}/{outfit}: {label} leg keeps intact source pixels, without thigh/shin splicing',
                  np.array_equal(pixels[present], source_pixels[present]))
            check(f'{who}/{outfit}: {label} leg has one continuous ankle and one shoe',
                  all(occupied_runs(leg.getchannel('A'), row * density) == 1
                      for row in range(220, 228))
                  and leg.getchannel('A').getbbox()[3] >= 242 * density)
        # Source cloth can underlap a joint by a couple of pixels to prevent
        # alpha cracks during rotation. Its union must still cover exactly the
        # original body, without invented pixels or missing source anatomy.
        union = np.maximum.reduce([np.array(layer.getchannel('A')) for layer in [far, near, upper]])
        check(f'{who}/{outfit}: source layers cover exactly the complete original body',
              np.array_equal(union, source_pixels[:, :, 3]))
        name = who if outfit == 'everyday' else f'{who}-{outfit}'
        atlas_idle = frame(open_art(ROOT / f'public/assets/characters/{name}.png').convert('RGBA'), 0)
        check(f'{who}/{outfit}: compiled idle matches the intact registered body',
              not ImageChops.difference(opaque_view(atlas_idle), opaque_view(master)).getbbox())
        check(f'{who}/{outfit}: fixed garment and hands end at their own measured boundary',
              upper.getchannel('A').getbbox()[3] <= max(y for x, y in compiler.WALKING_HEMS[who][outfit]) * density + 1)
        gait_connected = []
        for index in range(9):
            pose = frame(open_art(ROOT / f'public/assets/characters/{name}.png').convert('RGBA'), index)
            solid = np.array(pose.getchannel('A')) > 64
            mask = Image.fromarray((solid * 255).astype('uint8')).copy()
            ys, xs = np.where(solid)
            seed = min(zip(xs, ys), key=lambda point: (point[0] - 88 * density) ** 2 + (point[1] - 120 * density) ** 2)
            ImageDraw.floodfill(mask, tuple(map(int, seed)), 128)
            # Ignore individual antialias specks; a detached thigh/foot has many
            # pixels and fails this root-continuity check.
            gait_connected.append(int((np.array(mask) == 255).sum()) < 20)
        check(f'{who}/{outfit}: every walking pose keeps hips and whole legs visibly connected', all(gait_connected))

for who, adult_height in [('nur', 208), ('enrico', 222)]:
    image = open_art(ROOT / f'public/assets/characters/{who}.png').convert('RGBA')
    frames = [frame(image, index) for index in range(10)]
    bounds = [pose.getchannel('A').getbbox() for pose in frames]
    check(f'{who}: ten logical poses share six exact registered drawings', image.size == (width * metadata['columns'], height) and len(metadata['logicalToPacked']) == 10)
    check(f'{who}: every pose is visible with transparent margins', all(
        box and box[0] > 0 and box[1] > 0 and box[2] < width and box[3] < height
        for box in bounds))
    check(f'{who}: standing feet retain the logical ground anchor', all(
        box and abs(box[3] / density - 246) <= 2 for box in bounds[:9]))
    check(f'{who}: standing head height is constant through the gait',
          len({box[1] for box in bounds[:9]}) == 1
          and abs((bounds[0][3] - bounds[0][1]) / density - adult_height) <= 3)
    # Head, torso and hands are a single registered layer. Only the legs move.
    upper = frames[0].crop((0, 0, width, 155 * density)).tobytes()
    check(f'{who}: torso and hands are unchanged throughout walking', all(
        pose.crop((0, 0, width, 155 * density)).tobytes() == upper for pose in frames[1:9]))
    rig = metadata['rig'][who]
    check(f'{who}: two independent original legs retain their dimensions throughout the gait',
          rig['independentLegs'] == 2 and not rig['perFrameScale']
          and rig['wholeLegHipPivot'] and 10 <= rig['maxAngleDegrees'] <= 15
          and rig['rigHeight'] == adult_height)
    # Nearest-neighbour enlargement of the old atlas would make nearly every
    # occupied 2x2 block identical. The replacement contains actual sub-cell detail.
    pixels = frames[0].load()
    detailed_blocks = 0
    for y in range(0, height - 1, density):
        for x in range(0, width - 1, density):
            block = [pixels[x + dx, y + dy] for dy in range(2) for dx in range(2)]
            if min(pixel[3] for pixel in block) > 128 and len(set(block)) > 1:
                detailed_blocks += 1
    check(f'{who}: fine pixels are illustrated detail rather than duplicated 2x blocks', detailed_blocks > 1000)

for name, path in [
    ('Yugo', 'characters/meal-yugo.png'),
    ('Natsumi and Naru', 'characters/meal-family.png'),
    ('Nur surfing', 'final-places/nur-surf.png'),
    ('Enrico windsurfing', 'final-places/enrico-windsurf.png'),
]:
    image = open_art(ROOT / 'public/assets' / path).convert('RGBA')
    histogram = image.getchannel('A').histogram()
    check(f'{name}: replacement contains high-detail native raster pixels',
          image.width >= 500 and image.height >= 650)
    check(f'{name}: subject is isolated against transparent pixels',
          sum(histogram[:32]) > image.width * image.height * .12 and histogram[255] > 0)

for runtime, source in compiler.SCRIPTED_SOURCES.items():
    image_path = ROOT / 'public/assets/characters' / runtime
    source_path = compiler.CHARACTER_SOURCE / source
    image = open_art(image_path).convert('RGBA')
    histogram = image.getchannel('A').histogram()
    # This built-in generated source encodes its solid interior as alpha254.
    # Require a substantial solid subject, while preserving the original pixels.
    solid_subject = sum(histogram[250:]) > image.width * image.height * .15 if runtime == 'enrico-belay.png' else histogram[255] > 0
    check(f'{runtime}: complete pose sheet has genuine transparency, not a white background',
          sum(histogram[:32]) > image.width * image.height * .12 and solid_subject)
    # Approved tiny lens retouches are part of the selected source recipe.
    # test-appearance separately proves they cannot change any body/alpha pixel
    # outside those exact lens regions, or any book pixel outside its spine.
    approved_source = compiler.retouched_source(source_path)
    original = np.array(approved_source)
    prepared = compiler.prepare_sheet(approved_source)
    if runtime == 'couch-gaming.png':
        original = np.concatenate((original[:, 200:800], original[:, 980:1570]), axis=1)
        prepared = Image.fromarray(np.concatenate((np.array(prepared)[:, 200:800], np.array(prepared)[:, 980:1570]), axis=1))
    pixels = np.array(image)
    retained = pixels[:, :, 3] > 0
    opaque_source = original[:, :, 3] >= 192
    check(f'{runtime}: opaque approved source colours are never erased',
          np.array_equal(pixels[opaque_source], original[opaque_source]))
    check(f'{runtime}: whole approved source composition and all retained drawing pixels stay exact',
          image.size == (original.shape[1], original.shape[0])
          and np.array_equal(pixels[retained], original[retained]))
    check(f'{runtime}: only documented lens retouch and transparent-edge preparation change the source',
          image.tobytes() == prepared.tobytes())
    if runtime == 'enrico-belay.png':
        bounds = image.getbbox()
        check('Enrico belay: registered whole-body crop contains the entire visible source with margins',
              image.size == (1024, 1536) and 250 < bounds[0] and 95 < bounds[1]
              and bounds[2] < 760 and bounds[3] < 1475)
        check('Enrico belay: guide hand, brake hand and belay device pins land on real source artwork',
              all(image.getpixel(point)[3] >= 250 for point in [(661, 515), (401, 875), (554, 785)]))
        check('Enrico belay: both complete shoes remain above the registered floor contact',
              image.crop((270, 1400, 480, 1465)).getbbox() is not None
              and image.crop((525, 1400, 740, 1465)).getbbox() is not None)
    if runtime == 'canoe-capsize.png':
        check('Canoe capsize: one complete registered source keeps the common waterline and both swimmers',
              image.size == (2172, 724) and image.crop((350, 80, 850, 710)).getbbox() is not None
              and image.crop((1080, 75, 1590, 710)).getbbox() is not None)
        check('Canoe capsize: solid overturned hull spans above the swimmer waterline',
              all(image.getpixel(point)[3] >= 250 for point in [(400, 140), (1000, 140), (1720, 140)]))

check('Rejected ambient walker assets remain absent', not list((ROOT / 'public/assets/characters').glob('citizen*')))
check('Retired Turin arrival art stays out of runtime while its original source is preserved',
      (compiler.SOURCE / 'enrico-arrival.png').is_file()
      and not list((ROOT / 'public/assets/characters').glob('enrico-arrival.*'))
      and not any(path.name == 'enrico-arrival.png' for path in compiler.preflight_sources()))
env_spec = importlib.util.spec_from_file_location('environment_compiler', ROOT / 'scripts/build-environments.py')
environments = importlib.util.module_from_spec(env_spec)
env_spec.loader.exec_module(environments)
check('Modena environment matches the repaired plate compiled with its new paving',
      open_art(ROOT / 'public/assets/modena/pomposa-backdrop.png').convert('RGBA').tobytes()
      == environments.modena_plate().convert('RGBA').tobytes())
(ROOT / 'tests/results').mkdir(parents=True, exist_ok=True)
(ROOT / 'tests/results/art-report.json').write_text(json.dumps({
    'total': len(checks), 'passed': sum(check['pass'] for check in checks),
    'checks': checks, 'limits': 'Registration and source-detail checks do not certify likeness, clean hands or aesthetic consistency. Inspect the current cast contact sheet and runtime recordings.'
}, indent=2))
if not all(check['pass'] for check in checks):
    raise SystemExit(1)
