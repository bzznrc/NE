"""Compile the illustrated cast from one registered, high-detail source family.

The source sheets are kept intact. Extraction removes only the generation matte
outside each silhouette; each complete drawing keeps its own connected head/body.
Walking pivots intact source legs around their hips. Seating and rear climbing
use dedicated whole-body drawings. No per-frame fitting, head pasting or recolouring.
"""
from pathlib import Path
import json
import hashlib
import shutil
import numpy as np
from PIL import Image, ImageDraw, ImageChops

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'art-source/characters/refined'
OUT = ROOT / 'public/assets/characters'
REVIEW = ROOT / 'tests/results/cast'
W, H, D = 176, 256, 2
PIVOT = (88, 246)
OUTFITS = ['everyday', 'city', 'active', 'water']
HEIGHT = {'nur': 208, 'enrico': 222}



def silhouette(image, crop=True):
    """Keep the connected subject, fill interior colour holes, discard matte.

    Generated alpha contained saturated red fringe and 1/255-opacity speckles.
    This is transparent-edge preparation, not a colour treatment of the art.
    """
    pixels = np.array(image.convert('RGBA'))
    rgb = pixels[:, :, :3].astype(float)
    matte = (rgb[:, :, 0] > 180) & (rgb[:, :, 1] < 65) & (rgb[:, :, 2] < 65) & (rgb[:, :, 0] > rgb[:, :, 1] * 3)
    solid = (pixels[:, :, 3] >= 64) & ~matte
    mask = Image.fromarray((solid * 255).astype('uint8')).copy()
    ys, xs = np.where(solid)
    middle = np.argmin((xs - np.median(xs)) ** 2 + (ys - image.height * .5) ** 2)
    ImageDraw.floodfill(mask, (int(xs[middle]), int(ys[middle])), 128)
    connected = np.array(mask) == 128
    interior = Image.fromarray((connected * 255).astype('uint8')).copy()
    ImageDraw.floodfill(interior, (0, 0), 128)
    keep = np.array(interior) != 128
    pixels[:, :, 3][~keep] = 0
    pixels[:, :, :3][pixels[:, :, 3] == 0] = 0
    result = Image.fromarray(pixels)
    return result.crop(result.getbbox()) if crop else result


def region(image, box):
    return silhouette(image.crop(tuple(round(value) for value in box)))


def mask_polygon(image, points):
    mask = Image.new('L', image.size)
    ImageDraw.Draw(mask).polygon([(round(x * D), round(y * D)) for x, y in points], fill=255)
    result = image.copy()
    result.putalpha(ImageChops.multiply(image.getchannel('A'), mask))
    return result


def move(image, dx=0, dy=0):
    result = Image.new('RGBA', image.size)
    result.alpha_composite(image, (round(dx * D), round(dy * D)))
    return result


def register(image, who, foot_band=8):
    scale = HEIGHT[who] * D / image.height
    sized = image.resize((round(image.width * scale), HEIGHT[who] * D), Image.Resampling.LANCZOS)
    alpha = np.array(sized.getchannel('A'))
    y, x = np.where(alpha[-foot_band:] > 128)
    foot_x = (x.min() + x.max()) / 2
    frame = Image.new('RGBA', (W * D, H * D))
    frame.alpha_composite(sized, (round(PIVOT[0] * D - foot_x), (PIVOT[1] - HEIGHT[who]) * D))
    return frame


def wardrobe():
    """Register complete unobscured drawings without pasting heads or faces."""
    sheet = Image.open(SOURCE / 'walking-source.png').convert('RGBA')
    masters = {}
    for row, who in enumerate(HEIGHT):
        for column, outfit in enumerate(OUTFITS):
            # Drawn hair can cross a nominal sheet column into empty padding.
            # Connected-subject extraction removes neighbouring fragments;
            # cropping at the grid line itself cut Nur's water-outfit bun flat.
            margin = 16
            complete = region(sheet, (max(0, column * sheet.width / 4 - margin), row * sheet.height / 2,
                                     min(sheet.width, (column + 1) * sheet.width / 4 + margin),
                                     (row + 1) * sheet.height / 2))
            # Both shoes define the horizontal contact. Using only the lowest
            # few pixels biased the body toward whichever shoe sat lower.
            masters[who, outfit] = register(complete, who, foot_band=40)
    return masters


# Boundaries of the original garments/hand tips, measured in logical cells.
# Each natural hem stays with the body while its own complete source leg moves.
WALKING_HEMS = {
    'nur': {
        'everyday': [(0, 176), (176, 176)],
        'city': [(0, 195), (79, 195), (82, 193), (83, 176),
                 (99, 176), (100, 193), (110, 193), (176, 193)],
        'active': [(0, 176), (68, 176), (70, 173.5), (74, 173.5),
                   (79, 173), (85, 174), (88, 174.5), (94, 173.5),
                   (102, 173), (106, 172), (109, 176), (176, 176)],
        'water': [(0, 185), (64, 185), (66, 183), (70, 184),
                  (79, 185), (85, 185), (90, 184), (100, 184),
                  (104, 181), (108, 176), (176, 176)],
    },
    'enrico': {
        'everyday': [(0, 176), (176, 176)],
        'city': [(0, 176), (176, 176)],
        'active': [(0, 180), (63, 180), (69, 182), (78, 183.5),
                   (84, 183), (88, 182), (98, 182), (105, 180),
                   (108, 175), (176, 175)],
        'water': [(0, 179), (61, 180), (67, 183.5), (77, 185),
                  (83, 185), (88, 183), (99, 183), (105, 181),
                  (109, 176), (176, 176)],
    },
}

# Each line runs through the original gap between the two complete source legs
# and shoes. It never cuts a hidden foot out of an overlapping source pose.
LEG_DIVIDERS = {
    'nur': {
        'everyday': [(86, 170), (86, 184), (84, 195), (82, 205), (83, 219), (87, 230), (87, 256)],
        'city': [(84, 170), (83, 194), (82, 205), (84, 220), (87, 230), (87, 256)],
        'active': [(86, 170), (86, 186), (84, 196), (82, 206), (84, 219), (87, 230), (87, 256)],
        'water': [(86, 170), (86, 189), (84, 200), (82, 210), (85, 224), (87, 230), (87, 256)],
    },
    'enrico': {
        'everyday': [(82, 170), (82, 190), (80, 205), (82, 220), (87, 230), (87, 256)],
        'city': [(83, 170), (83, 180), (82, 195), (81, 205), (83, 220), (87, 230), (87, 256)],
        'active': [(83, 170), (83, 184), (82, 193), (80, 205), (83, 220), (87, 230),
                   (85.5, 234.5), (85.5, 237.5), (88, 240), (88, 256)],
        'water': [(84, 170), (84, 188), (81, 205), (83, 220), (85, 230),
                  (84.5, 234), (84.5, 237.5), (87, 240), (88, 256)],
    },
}


# Complete source limbs pivot around these hidden garment/hip roots. Tiny rigid
# motion preserves anatomy and keeps the attachment fixed; a lateral translation
# would open a rectangular slit between the leg and pelvis.
WALKING_HIPS = {
    'nur': {'everyday': [(76, 176), (96, 176)], 'city': [(74, 176), (94, 176)],
            'active': [(76, 174), (96, 174)], 'water': [(76, 184), (96, 184)]},
    'enrico': {'everyday': [(72, 176), (92, 176)], 'city': [(73, 176), (93, 176)],
               'active': [(73, 182), (93, 182)], 'water': [(74, 184), (94, 184)]},
}
MAX_WALK_ANGLE_DEGREES = 2
# Native cloth underlap hides rotation resampling at this trouser root. The
# original fixed upper layer still ends at its real hem; no skin strip is added.
WALKING_ROOT_UNDERLAP = {('nur', 'everyday'): 2}


def walking_masks(who, outfit):
    """Complementary garment and two whole-leg source masks."""
    lower = Image.new('L', (W * D, H * D))
    boundary = WALKING_HEMS[who][outfit]
    ImageDraw.Draw(lower).polygon([(round(x * D), round(y * D)) for x, y in
                                  [*boundary, (W, H), (0, H)]], fill=255)
    upper = ImageChops.invert(lower)
    overlap = WALKING_ROOT_UNDERLAP.get((who, outfit), 0)
    if overlap:
        underlap = Image.new('L', lower.size)
        underlap.paste(lower, (0, -overlap * D))
        lower = ImageChops.lighter(lower, underlap)
    foreground = Image.new('L', lower.size)
    divider = LEG_DIVIDERS[who][outfit]
    contour = [(0, 140), (divider[0][0], 140), *divider, (0, H)]
    ImageDraw.Draw(foreground).polygon([(round(x * D), round(y * D)) for x, y in contour], fill=255)
    near = ImageChops.multiply(lower, foreground)
    far = ImageChops.multiply(lower, ImageChops.invert(foreground))
    return upper, near, far


def parts(master, who, outfit):
    """Preserve the two intact source limbs and the complete garment/hand layer.

    The former code joined one front thigh to a translated back shin at Y180,
    then retained a fixed strip of both thighs above it. Source masks now form
    complementary regions, so no limb splice or floating skin selection exists.
    """
    images = []
    for mask in walking_masks(who, outfit):
        image = master.copy()
        image.putalpha(ImageChops.multiply(master.getchannel('A'), mask))
        images.append(image)
    return tuple(images)


def compile_atlas(master, who, outfit):
    upper, near, far = parts(master, who, outfit)
    walking_upper = upper
    # One registered torso and two intact limbs, with a small hip hinge.
    # The actor still selects these eight poses from distance travelled.
    frames = []
    steps = [0, 0, 1.5, 2.5, 1.5, 0, -1.5, -2.5, -1.5]
    for step in steps:
        if step == 0:
            # A rest pose is the intact source. Even a zero-degree Pillow
            # rotation can resample semi-transparent edge pixels unnecessarily.
            frames.append(master.copy())
            continue
        frame = Image.new('RGBA', master.size)
        near_hip, far_hip = WALKING_HIPS[who][outfit]
        angle = step / 2.5 * MAX_WALK_ANGLE_DEGREES
        frame.alpha_composite(far.rotate(-angle, Image.Resampling.BICUBIC,
                                         center=tuple(value * D for value in far_hip)))
        frame.alpha_composite(near.rotate(angle, Image.Resampling.BICUBIC,
                                          center=tuple(value * D for value in near_hip)))
        frame.alpha_composite(walking_upper)
        frames.append(frame)
    # Dedicated complete seated drawings use the same atlas cell contract.
    frames.append(compile_seated(who, outfit))
    atlas = Image.new('RGBA', (W * D * 10, H * D))
    for index, frame in enumerate(frames):
        atlas.alpha_composite(frame, (index * W * D, 0))
    return atlas


def compile_seated(who, outfit):
    """Register one complete seated illustration at the existing chair contact.

    All outfits share a uniform person scale. Source pins translate the complete
    pose; knees, hands, head and shoes are never cut apart or refitted.
    """
    configuration = json.loads((SOURCE / 'seated.json').read_text())
    character = configuration['characters'][who]
    source = Image.open(SOURCE / configuration['source']).convert('RGBA')
    column = OUTFITS.index(outfit)
    top, bottom = character['sourceRows']
    box = (round(column * source.width / 4), top,
           round((column + 1) * source.width / 4), bottom)
    complete = silhouette(source.crop(box), crop=False)
    scale = configuration['baseSourceScale'] * HEIGHT[who] / configuration['referenceAdultHeight']
    sized = complete.resize(tuple(round(value * scale) for value in complete.size),
                            Image.Resampling.LANCZOS)
    offset = tuple(round(target * D - origin * scale)
                   for target, origin in zip(configuration['seatContact'], character['seatPins'][outfit]))
    pose = Image.new('RGBA', (W * D, H * D))
    pose.alpha_composite(sized, offset)
    bounds = pose.getchannel('A').getbbox()
    if not bounds or min(bounds[:2]) <= 2 or bounds[2] >= W * D - 2 or bounds[3] >= H * D - 2:
        raise ValueError(f'{who}/{outfit} complete seated pose clips its cell: {bounds}')
    return pose


def compile_rear_climb(who):
    """Register complete rear-view drawings with one uniform source scale.

    Per-pose pins correct only sheet placement. No limb masks, rotations, face
    replacement, per-frame fitting or blended ghost poses enter these assets.
    """
    configuration = json.loads((SOURCE / 'climbing.json').read_text())
    character = configuration['characters'][who]
    source = Image.open(SOURCE / character['file']).convert('RGBA')
    scale = configuration['adultReference'] * D / configuration['standingEquivalentSourceHeight']
    atlas = Image.new('RGBA', (W * D * 4, H * D * 2))
    pins = character['pelvisPins']
    for index, pin in enumerate(pins):
        column, row = index % 4, index // 4
        box = tuple(round(value) for value in (
            column * source.width / 4, row * source.height / 2,
            (column + 1) * source.width / 4, (row + 1) * source.height / 2))
        complete_pose = silhouette(source.crop(box), crop=False)
        sized = complete_pose.resize(tuple(round(value * scale) for value in complete_pose.size),
                                     Image.Resampling.LANCZOS)
        pose = Image.new('RGBA', (W * D, H * D))
        offset = tuple(round(target * D - origin * scale)
                       for target, origin in zip(configuration['pelvis'], pin))
        pose.alpha_composite(sized, offset)
        bounds = pose.getchannel('A').getbbox()
        if not bounds or min(bounds[:2]) <= 0 or bounds[2] >= W * D or bounds[3] >= H * D:
            raise ValueError(f'{who} rear climb frame {index} clips the cell: {bounds}')
        atlas.alpha_composite(pose, (column * W * D, row * H * D))
    return atlas


def rear_climb_assets():
    configuration = json.loads((SOURCE / 'climbing.json').read_text())
    review = ROOT / 'tests/results/climbing-rear/art'
    review.mkdir(parents=True, exist_ok=True)
    contact = Image.new('RGB', (W * D * 4, (H * D + 28) * 4), '#ddd6c9')
    draw = ImageDraw.Draw(contact)
    for person, who in enumerate(HEIGHT):
        atlas = compile_rear_climb(who)
        atlas.save(OUT / f'{who}-climb-rear.png', optimize=True)
        for index in range(8):
            column, row = index % 4, index // 4
            pose = atlas.crop((column * W * D, row * H * D,
                               (column + 1) * W * D, (row + 1) * H * D))
            x, y = column * W * D, (person * 2 + row) * (H * D + 28)
            contact.paste(pose, (x, y + 28), pose)
            draw.text((x + 12, y + 8), f'{who} / complete rear pose {index + 1}', fill='#34322e')
    contact.save(review / 'whole-body-contact.png')
    configuration['frameWidth'], configuration['frameHeight'] = W * D, H * D
    configuration['sourceScale'] = configuration['adultReference'] * D / configuration['standingEquivalentSourceHeight']
    (OUT / 'climbing.json').write_text(json.dumps(configuration, indent=2) + '\n')


def contact_sheet(masters):
    sheet = Image.new('RGB', (1600, 1120), '#eee7db')
    draw = ImageDraw.Draw(sheet)
    for row, who in enumerate(HEIGHT):
        for col, outfit in enumerate(OUTFITS):
            image = masters[who, outfit]
            x, y = col * 400 + 24, row * 550 + 20
            sheet.paste(image, (x, y), image)
            draw.text((x + 50, y + 516), f'{who} / {outfit}', fill='#443c39')
    sheet.save(REVIEW / 'wardrobe-contact.png')


def supporting_cast():
    guests = Image.open(SOURCE / 'guests.png').convert('RGBA')
    yugo = region(guests, (0, 0, guests.width * .46, guests.height))
    family = region(guests, (guests.width * .48, 0, guests.width, guests.height))
    yugo.save(ROOT / 'public/assets/japan/yugo-seated.png', optimize=True)
    family.save(ROOT / 'public/assets/japan/natsumi-naru.png', optimize=True)
    for who, image, box in [
        ('yugo', yugo, (yugo.width * .15, 0, yugo.width * .72, yugo.height * .57)),
        ('natsumi', family, (0, 0, family.width * .58, family.height * .64)),
        ('naru', family, (family.width * .52, family.height * .34, family.width, family.height * .88)),
    ]:
        image.crop(tuple(round(n) for n in box)).save(ROOT / f'public/assets/japan/{who}-portrait.png', optimize=True)
    water = Image.open(SOURCE / 'water.png').convert('RGBA')
    # Source layout is authored, not inferred anew from visible pose bounds.
    surf = region(water, (60, 20, 1080, water.height))
    wind = region(water, (1200, 0, 1800, water.height))
    surf.save(ROOT / 'public/assets/final-places/nur-surf.png', optimize=True)
    wind.save(ROOT / 'public/assets/final-places/enrico-windsurf.png', optimize=True)
    canoe = silhouette(Image.open(SOURCE / 'canoe.png').convert('RGBA'))
    canoe.save(ROOT / 'public/assets/japan/canoe.png', optimize=True)
    print(f'Water raster sizes: surf {surf.size}, wind {wind.size}')
    print(f'Canoe raster size: {canoe.size}')


def scripted_character_assets():
    """Copy complete reference-based pose sheets; registration stays in typed pins.

    No heads, hands or other body fragments are cut, stretched or recoloured.
    Source photographs are references only and never copied into public assets.
    """
    source = ROOT / 'art-source/characters/supporting'
    for origin, destination in [
        ('yingruo-v3.png', 'supporting-yingruo.png'),
        ('namrata-v2.png', 'supporting-namrata.png'),
        ('friso-placeholder-v3.png', 'supporting-friso.png'),
        ('flora.png', 'supporting-flora.png'),
        ('meal-nur.png', 'meal-nur.png'),
        ('meal-enrico.png', 'meal-enrico.png'),
        ('meal-yugo.png', 'meal-yugo.png'),
        ('meal-family.png', 'meal-family.png'),
        ('placement.png', 'placement.png'),
    ]:
        shutil.copyfile(source / origin, OUT / destination)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    REVIEW.mkdir(parents=True, exist_ok=True)
    masters = wardrobe()
    for (who, outfit), master in masters.items():
        name = who if outfit == 'everyday' else f'{who}-{outfit}'
        compile_atlas(master, who, outfit).save(OUT / f'{name}.png', optimize=True)
        if outfit == 'everyday':
            head = master.crop((0, 0, W * D, (100 if who == 'nur' else 87) * D))
            head.crop(head.getbbox()).save(ROOT / f'public/assets/ui/{who}-portrait.png')
    contact_sheet(masters)
    rear_climb_assets()
    supporting_cast()
    scripted_character_assets()
    metadata = {'frameWidth': W * D, 'frameHeight': H * D, 'columns': 10, 'rows': 1,
                'logicalFrame': [W, H], 'density': D, 'footPivot': [88 * D, 246 * D],
                'idle': 0, 'walk': list(range(1, 9)), 'seated': 9,
                'seatedArt': {'method': 'complete-body illustration', 'seatContact': [88, 186]},
                'sourceFacing': 'right', 'leftFacing': 'render-time mirror',
                'walkDistancePerFrame': 3, 'characters': list(HEIGHT), 'ambientActors': 0,
                'rig': {who: {'independentLegs': 2, 'perFrameScale': False,
                             'wholeLegHipPivot': True, 'maxAngleDegrees': MAX_WALK_ANGLE_DEGREES,
                             'rigHeight': height,
                             'footPivot': [88, 246]} for who, height in HEIGHT.items()}}
    (OUT / 'atlas.json').write_text(json.dumps(metadata, indent=2))
    (OUT / 'outfits.json').write_text(json.dumps({'presets': OUTFITS, 'density': D,
        'method': 'complete source heads/bodies; intact walking legs; whole-body seated illustrations',
        'frameWidth': W * D, 'frameHeight': H * D, 'logicalFrame': [W, H],
        'pivot': [88, 246], 'activityArtStatus': 'refined unified illustrated cast'}, indent=2))
    (ROOT / 'docs/ASSET_MANIFEST.json').write_text(json.dumps({
        'version': '0.9.0', 'pass': 'registered-cast-and-scripted-events', 'personal_photographs_bundled': False,
        'character_raster_density': D,
        'assets': [{'file': path.relative_to(ROOT).as_posix(), 'bytes': path.stat().st_size,
                    'sha256': hashlib.sha256(path.read_bytes()).hexdigest()}
                   for path in sorted((ROOT / 'public/assets').rglob('*')) if path.is_file()],
    }, indent=2))
    print('Built eight 2x walking atlases, two whole-body rear climbing atlases, portraits and contact sheets.')


if __name__ == '__main__':
    main()
