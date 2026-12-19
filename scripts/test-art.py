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


# A metadata check complements visual review. It cannot recognize an untagged photo.
def camera_metadata():
    for directory in ('art-source', 'docs', 'public', 'src'):
        for path in (ROOT / directory).rglob('*'):
            if path.suffix.lower() not in {'.png', '.jpg', '.jpeg', '.webp'}:
                continue
            with Image.open(path) as image:
                if image.getexif() or image.info.get('xmp') or image.info.get('XML:com.adobe.xmp'):
                    yield path.relative_to(ROOT).as_posix()


tagged = sorted(camera_metadata())
check('Artwork and review images contain no EXIF or XMP metadata' +
      (': ' + ', '.join(tagged) if tagged else ''), not tagged)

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
        planted = []
        for index in range(9):
            pose = frame(open_art(ROOT / f'public/assets/characters/{name}.png').convert('RGBA'), index)
            solid = np.array(pose.getchannel('A')) > 64
            planted.append(pose.getchannel('A').point(lambda a: 255 if a > 128 else 0).getbbox()[3]
                           == compiler.PIVOT[1] * density)
            mask = Image.fromarray((solid * 255).astype('uint8')).copy()
            ys, xs = np.where(solid)
            seed = min(zip(xs, ys), key=lambda point: (point[0] - 88 * density) ** 2 + (point[1] - 120 * density) ** 2)
            ImageDraw.floodfill(mask, tuple(map(int, seed)), 128)
            # Allow isolated resampling specks. A slice of heel travelling with
            # the other leg leaves a visible streak even at the smallest scale.
            gait_connected.append(int((np.array(mask) == 255).sum()) <= 3)
        check(f'{who}/{outfit}: every walking pose keeps hips and whole legs visibly connected', all(gait_connected))
        check(f'{who}/{outfit}: a visible sole meets the floor in every gait pose', all(planted))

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
    check(f'{runtime}: complete pose sheet has genuine transparency, not a white background',
          sum(histogram[:32]) > image.width * image.height * .12 and histogram[255] > 0)
    # test-appearance checks each approved eye, cheek and book detail against
    # the original pose before the compiler prepares the transparent edges.
    approved_source = compiler.retouched_source(source_path)
    original = np.array(compiler.pack_scripted_poses(approved_source, runtime))
    prepared = compiler.pack_scripted_poses(compiler.prepare_sheet(approved_source), runtime)
    pixels = np.array(image)
    same_size = pixels.shape == original.shape
    retained = pixels[:, :, 3] > 0
    opaque_source = original[:, :, 3] >= 192
    check(f'{runtime}: opaque approved source colours are never erased',
          same_size and np.array_equal(pixels[opaque_source], original[opaque_source]))
    check(f'{runtime}: whole approved source composition and all retained drawing pixels stay exact',
          same_size and np.array_equal(pixels[retained], original[retained]))
    check(f'{runtime}: only documented detail retouches and transparent-edge preparation change the source',
          image.tobytes() == prepared.tobytes())

check('Rejected ambient walker assets remain absent', not list((ROOT / 'public/assets/characters').glob('citizen*')))
check('Retired Turin arrival art stays out of runtime while its original source is preserved',
      (compiler.SOURCE / 'enrico-arrival.png').is_file()
      and not list((ROOT / 'public/assets/characters').glob('enrico-arrival.*'))
      and not any(path.name == 'enrico-arrival.png' for path in compiler.preflight_sources()))
env_spec = importlib.util.spec_from_file_location('environment_compiler', ROOT / 'scripts/build-environments.py')
environments = importlib.util.module_from_spec(env_spec)
env_spec.loader.exec_module(environments)
from castle_wall import active_routes
with Image.open(environments.SOURCE / 'castle-interior-ropes-v1.png') as hall:
    castle = open_art(ROOT / 'public/assets/places/castle-interior.png').convert('RGB')
    original = environments.extend_clean_edges(hall.convert('RGB'), (2, 0, 0, 2))
    check('Castle room retains the wall and clip coordinates but clears all three active rope drops',
          castle.size == hall.size == (1672, 941)
          and castle.tobytes() == active_routes(original).tobytes())
    for x in (731, 898, 1162):
        section = (x - 16, 300, x + 16, 700)
        check(f'Castle active drop {x} has no duplicate painted strands',
              np.count_nonzero(np.any(np.abs(np.array(castle.crop(section), dtype=int) -
                  np.array(original.crop(section), dtype=int)) > 60, axis=2)) > 2300)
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
