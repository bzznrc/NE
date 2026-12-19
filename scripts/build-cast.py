"""Compile the restrained pixel cast from one registered source family.

The source sheets are kept intact. Extraction removes only the generation matte
outside each silhouette; each complete drawing keeps its own connected head/body.
Walking pivots intact source legs around their hips. Seating and contextual
poses use dedicated whole-body drawings. The compiler avoids per-frame body
fitting, head replacements and outfit recolouring.
"""
from pathlib import Path
import json
import hashlib
import re
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageChops
sys.path.insert(0, str(Path(__file__).resolve().parent))
from runtime_images import save_runtime_image, runtime_path

ROOT = Path(__file__).resolve().parents[1]
CHARACTER_SOURCE = ROOT / 'art-source/characters'
# An explicit selection, changed only after the complete chosen family is ready.
# Never fall back silently to a previous face/outfit for one missing pose.
SOURCE_FAMILY = 'likeness'
SOURCE = CHARACTER_SOURCE / SOURCE_FAMILY
GUEST_SOURCE = CHARACTER_SOURCE / 'pixel/guests.png'
READING_METADATA = SOURCE / 'reading-pair.json'
NARRATIVE = ROOT / 'art-source/narrative'
ICECREAM_METADATA = NARRATIVE / 'cones5.json'
FACE_DETAIL_METADATA = SOURCE / 'face-detail-retouches.json'
WARDROBE = CHARACTER_SOURCE / 'wardrobe'
WARDROBE_METADATA = WARDROBE / 'production.json'
WARDROBE_SOURCES = frozenset(json.loads(WARDROBE_METADATA.read_text(encoding='utf-8'))['sources'])
BEARD_SOURCE = CHARACTER_SOURCE / 'beard-trim'
BEARD_RECIPES = tuple(BEARD_SOURCE / f'{group}-patches.json'
                      for group in ('floor', 'context'))
SCRIPTED_SOURCES = {
    'couch-gaming.png': 'likeness/couch-gaming.png',
    'couch-high-five.png': 'likeness/couch-high-five.png',
    'supporting-yingruo.png': 'likeness/supporting-yingruo.png',
    'supporting-namrata.png': 'likeness/supporting-namrata.png',
    'supporting-flora.png': 'likeness/supporting-flora.png',
    'meal-nur.png': 'osaka/seated-gestures.webp',
    'meal-enrico.png': 'osaka/seated-gestures.webp',
    'meal-yugo.png': 'osaka/meal-yugo.webp',
    'meal-family.png': 'osaka/meal-family.webp',
    'meal-family-steal.png': 'osaka/meal-family-steal.webp',
}
# Keep only complete gestures that need their own artwork; ordinary seated
# bodies are already in the floor atlases. These crops keep source resolution.
SCRIPTED_CROPS = {
    'couch-gaming.png': [(200, 0, 800, 887), (980, 0, 1570, 887)],
    'couch-high-five.png': [(377, 12, 871, 884), (888, 12, 1369, 884)],
    'meal-nur.png': [(250, 0, 660, 724), (870, 0, 1325, 724)],
    'meal-enrico.png': [(1540, 0, 1960, 724)],
}
OUT = ROOT / 'public/assets/characters'
REVIEW = ROOT / 'tests/results/cast'
ATLAS_LAYOUT = (ROOT / 'src/actors/atlasLayout.ts').read_text(encoding='utf-8')
def layout_number(name):
    return int(re.search(r'export const ' + name + r' = (\d+);', ATLAS_LAYOUT)[1])
W, H, D = (layout_number(name) for name in ['ATLAS_CELL_WIDTH', 'ATLAS_CELL_HEIGHT', 'ATLAS_DENSITY'])
PACKED_COLUMNS = layout_number('ATLAS_COLUMNS')
LOGICAL_TO_PACKED = json.loads(re.search(r'export const LOGICAL_TO_PACKED = (\[[^\]]+\])', ATLAS_LAYOUT)[1])
PIVOT = (layout_number('ATLAS_PIVOT_X'), layout_number('ATLAS_FOOT_PIVOT_Y'))
SEAT = (PIVOT[0], layout_number('ATLAS_SEAT_PIVOT_Y'))
OUTFITS = ['everyday', 'city', 'active', 'water']
RUNTIME_OUTFITS = ['everyday', 'city', 'active']
MODEL = (ROOT / 'src/actors/castProportions.ts').read_text(encoding='utf-8')
HEIGHT = {who: int(re.search(rf'export const {who.upper()}_HEIGHT = (\d+);', MODEL)[1])
          for who in ('nur', 'enrico')}
HEAD_TO_HEIGHT = float(re.search(r'export const HEAD_TO_HEIGHT = ([\d.]+);', MODEL)[1])
PORTRAIT_BOTTOM = {'nur': 124, 'enrico': 102} if SOURCE_FAMILY == 'likeness' else {'nur': 100, 'enrico': 87}


def preflight_sources():
    """Resolve every selected source before the compiler writes any output."""
    required = [NARRATIVE / name for name in (
        'party.json', 'party-back.png', 'party-front.png', 'party-roles.png', 'party-tailoring.png',
        'broadcast3.png', 'calls4.png', 'spine4.png', 'registration.json',
        'expressions5.png', 'growth5.png', 'waiting5.png', 'expressions.json',
        'turin5.png', 'ears5.png', 'reaction5.png', 'stir5.png', 'dinner.json', 'sofa4.png', 'canal4.png', 'polish.json', 'production.json')]
    required += [SOURCE / name for name in [
        'walking-source.png', 'seated.json', 'water.png',
        'supporting-alessia.png', 'enrico-belay-v5.png', 'supporting-alessia-production.json',
        'enrico-belay-v5-production.json',
        'canoe.png', 'nur-facepalm.png', 'climbing.json', 'nur-climb-rear.png',
    ]]
    required += [GUEST_SOURCE, READING_METADATA, ICECREAM_METADATA, FACE_DETAIL_METADATA,
                 CHARACTER_SOURCE / 'osaka/guests-production.json',
                 CHARACTER_SOURCE / 'osaka/seated-gestures-production.json',
                 *(CHARACTER_SOURCE / path for path in SCRIPTED_SOURCES.values())]
    if SOURCE_FAMILY == 'likeness':
        required += [*BEARD_RECIPES, WARDROBE_METADATA]
    missing = [path for path in required if not path.is_file()]
    if missing:
        raise ValueError('Incomplete selected cast source family: ' + ', '.join(str(path) for path in missing))
    seated = json.loads((SOURCE / 'seated.json').read_text())
    required += [SOURCE / seated['source']]
    reading = json.loads(READING_METADATA.read_text())
    required += [SOURCE / reading['source']]
    icecream = json.loads(ICECREAM_METADATA.read_text())
    required += [ICECREAM_METADATA.parent / icecream['source']]
    detail = json.loads(FACE_DETAIL_METADATA.read_text())
    required += [SOURCE / detail['eyeReference']]
    if SOURCE_FAMILY == 'likeness':
        required.extend(WARDROBE / Path(name).with_suffix('.webp') for name in sorted(WARDROBE_SOURCES))
        for filename, patches in beard_patches().items():
            if filename in WARDROBE_SOURCES:
                continue  # These finished drawings already contain their final faces.
            if SOURCE / filename not in required:
                raise ValueError(f'Unregistered Enrico cheek source: {filename}')
            required += [BEARD_SOURCE / patch['patch'] for patch in patches]
    missing = [path for path in required if not path.is_file()]
    if missing:
        raise ValueError('Incomplete selected cast pose sources: ' + ', '.join(str(path) for path in missing))
    selected = tuple(dict.fromkeys(required))
    for path in selected:
        if path.suffix in ('.png', '.webp'):
            with Image.open(path) as image:
                image.verify()
    return selected


def lens_patch(source, repair, offset):
    points = [(x + offset, y) for x, y in repair['polygon']]
    left = min(x for x, _ in points)
    top = min(y for _, y in points)
    width = max(x for x, _ in points) - left + 1
    height = max(y for _, y in points) - top + 1
    mask = Image.new('L', (width, height))
    ImageDraw.Draw(mask).polygon([(x - left, y - top) for x, y in points], fill=255)
    x, y = repair['sample']
    color = source.getpixel((x + offset, y))
    return Image.new('RGBA', mask.size, color), (left, top), mask


def beard_patches():
    if SOURCE_FAMILY != 'likeness':
        return {}
    return {name: patches for recipe in BEARD_RECIPES
            for name, patches in json.loads(recipe.read_text(encoding='utf-8')).items()
            if name != 'icecream-holding-pixel-v2.png'}


def apply_beard_trim(image, filename):
    """Lay the pose's registered cheek paint into its original source pixels."""
    edits = beard_patches().get(filename, [])
    if not edits:
        return
    alpha = image.getchannel('A')
    for edit in edits:
        x, y = edit['at']
        with Image.open(BEARD_SOURCE / edit['patch']) as source:
            patch = source.convert('RGBA')
        right, bottom = x + patch.width, y + patch.height
        if x < 0 or y < 0 or right > image.width or bottom > image.height:
            raise ValueError(f'Enrico cheek patch leaves its source drawing: {edit}')
        opacity = alpha.crop((x, y, right, bottom)).point(lambda value: 255 if value >= 192 else 0)
        image.paste(patch, (x, y), ImageChops.multiply(patch.getchannel('A'), opacity))
    image.putalpha(alpha)


def paint_feature(image, source, x, y, size, u, v, width, height, reverse=False):
    # Register only the ink and the small area inside the lips or eyelids.
    # Feather the edge inside the lens. Preserve the pose's own silhouette.
    k = size / 160
    w, h = round(width * k), round(height * k)
    box = (x + round(u * k - w/2), y + round(v * k - h/2))
    ink = source.resize((w, h), Image.Resampling.LANCZOS)
    if reverse:
        ink = ink.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    yy, xx = np.mgrid[:h, :w]
    edge = np.minimum.reduce([xx + 1, w - xx, yy + 1, h - yy])
    alpha = image.getchannel('A').crop((*box, box[0] + w, box[1] + h))
    mask = Image.fromarray((np.clip(edge/(2*k), 0, 1) * 255).astype('uint8'))
    image.paste(ink, box, ImageChops.multiply(alpha, mask))


def register_details(image, name):
    """Apply the portrait palette and details at each source drawing's own
    landmarks, before the usual transparent-edge and whole-pose registration.
    The glasses, cap, jaw, neck, grips, clothing and stance remain native.
    """
    profiles = json.loads((NARRATIVE / 'registration.json').read_text())['sheets']
    if name not in profiles:
        return image
    with Image.open(NARRATIVE / 'expressions5.png') as reference:
        mouth = reference.crop((1282, 575, 1444, 616))
        eyes = [reference.crop(box) for box in [(437, 387, 575, 462), (658, 384, 722, 458)]]
    for i, (x, y, size, rim, chin, *variant) in enumerate(profiles[name]['enrico']):
        patch = np.array(image.crop((x, y, x + size, y + size)))
        yy, xx = np.mgrid[:size, :size] * (160 / size)
        if 'left' in variant:
            xx = 160 - xx
        r, g, b = patch[:, :, :3].astype(float).transpose(2, 0, 1)
        # Match the sandy midtones and highlights of the new phone portrait.
        # Exclude dark outlines, the navy cap, skin and the eyeglass rims.
        warm = (r > g + 16) & (g > b + 6) & (patch[:, :, 3] > 170)
        top = (yy < rim - 9) | ((xx < 48) & (yy < chin - 14))
        if 'cap' in variant:
            top &= xx < 60
        hair = warm & top & (r > 71) & (r < 183)
        beard = warm & (yy > rim + 18) & (yy < chin) & (xx >= 48) & (r > 104) & (r < 204)
        strength = np.clip((r - 74) / 82, 0, 1)
        tint = strength * hair + strength * beard * .34
        patch[:, :, :3] = np.clip(patch[:, :, :3] + tint[:, :, None] * [53, 47, 21], 0, 255)
        # Keep the contour and neck. Reduce contrast at the angular lower
        # cheek with a graduated sandy stubble, leaving the outline intact.
        jaw = beard & (xx < 120) & (yy > chin - 31)
        patch[jaw, :3] = patch[jaw, :3] * .64 + np.array([233, 178, 131]) * .36
        image.paste(Image.fromarray(patch), (x, y))
        mx, my = profiles[name]['mouth'][i]
        if 'left' in variant:
            mx = 160 - mx
        paint_feature(image, mouth, x, y, size, mx, my, 28, 8, 'left' in variant)
    for i, (x, y, size, near, v, end, left, right) in enumerate(profiles[name]['nur']):
        detail = image.crop((x, y, x + size, y + size))
        k = size / 160
        # Trim only the loose ends behind each shoulder. The inner edge
        # of the cut follows the shoulder rather than the bounding box.
        pixels = np.array(detail)
        yy, xx = np.mgrid[:size, :size] / k
        edge = end - .010 * np.minimum(0, xx - left + 12)**2 - .012 * np.maximum(0, xx - right - 9)**2
        slope = np.maximum(0, yy - end)
        hair = (xx < left - np.minimum(.66 * slope, 13 + .21 * slope)) | (xx > right + slope)
        # Round off the corners of the bob and keep its existing ink.
        edge -= np.maximum(0, 13 - xx) * .85 + np.maximum(0, xx - 134) * .75
        ends = hair & (yy >= edge - 3) & (yy > end - 32) & (pixels[:, :, 0] < 102)
        pixels[ends, :3] = [40, 29, 28]
        pixels[ends & (yy >= edge)] = 0
        detail = Image.fromarray(pixels)
        image.paste(detail, (x, y))
        if near:
            paint_feature(image, eyes[0], x, y, size, near, v, 21, 12)
            u, w = profiles[name]['farEye'][i]
            paint_feature(image, eyes[1], x, y, size, u, w, 10, 11)
    if name == 'enrico-reading-pair':
        # The crease joins the page block at (1563,304) and the cover at
        # (1532,394). Project the generated cloth inside the existing grip.
        with Image.open(NARRATIVE / 'spine4.png') as cloth:
            art = cloth.transform((110, 97), Image.Transform.AFFINE,
                                  (5, 1.26, 372, 0, 5.1, 359), Image.Resampling.BICUBIC)
        mask = Image.new('L', image.size)
        surfaces = json.loads(FACE_DETAIL_METADATA.read_text())['bookSurfaces']
        for face in surfaces[3:]:
            ImageDraw.Draw(mask).polygon([tuple(p) for p in face['polygon']], fill=255)
        box = (1490, 299, 1600, 396)
        binding = Image.new('L', art.size)
        ImageDraw.Draw(binding).polygon([(57, 0), (98, 0), (63, 96), (25, 96)], fill=255)
        image.paste(art, box, ImageChops.multiply(mask.crop(box), binding))
    return image


def retouched_source(path):
    """Prefer finished whole drawings. Earlier sources use local retouches.

    The generative reference proposes a rounded eye with a tiny highlight.
    Measured lens masks remove painted stripes using local colour samples.
    Only the reference eye enters the cleaned lens interior. No head, rim,
    outline, body or registration is substituted.
    Enrico's cheek art is masked to each pose at native source resolution.
    """
    path = Path(path).resolve()
    if SOURCE_FAMILY == 'likeness' and path.parent == SOURCE and path.name in WARDROBE_SOURCES:
        body = Image.open(WARDROBE / path.with_suffix('.webp').name).convert('RGBA')
        return register_details(body, path.stem)
    image = Image.open(path).convert('RGBA')
    if path.name == 'seated-gestures.webp':
        return register_details(image, path.stem)
    if path.parent != SOURCE:
        return image
    recipe = json.loads(FACE_DETAIL_METADATA.read_text())
    original_alpha = image.getchannel('A')
    repairs = recipe.get('lensRepairs', {}).get(path.name, [])
    if repairs:
        source = image.copy()
        for repair in repairs:
            for offset in repair['shiftX']:
                image.paste(*lens_patch(source, repair, offset))
        image.putalpha(original_alpha)
    targets = recipe['targets'].get(path.name, [])
    if targets:
        reference = Image.open(SOURCE / recipe['eyeReference']).convert('RGBA')
        pupil = reference.crop(tuple(recipe['pupilCrop']))
        pixels = np.array(pupil)
        dark = np.all(pixels[:, :, :3] < np.array(recipe['pupilDarkLimit']), axis=2)
        # Retain the tiny cream highlight enclosed by the generated round iris,
        # while discarding all surrounding source skin. No eye is drawn by code.
        outside = Image.fromarray((dark * 255).astype('uint8'))
        ImageDraw.floodfill(outside, (0, 0), 128)
        eye = np.array(outside) != 128
        pixels[:, :, 3][~eye] = 0
        pupil = Image.fromarray(pixels)
        original = np.array(image)
        for target in targets:
            x, y, width, height, *options = target
            detail = pupil.resize((width, height), Image.Resampling.LANCZOS)
            angle = options[0] if options else 0
            if len(options) > 1 and options[1]:
                detail = detail.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            if angle:
                detail = detail.rotate(angle, resample=Image.Resampling.NEAREST)
            # The original lens interior is skin-coloured. Never overwrite an
            # existing dark rim or draw beyond the original opaque silhouette.
            base = original[y:y + height, x:x + width]
            interior = ((base[:, :, 0] > 170) & (base[:, :, 1] > 112)
                        & (base[:, :, 2] > 65) & (base[:, :, 3] >= 240))
            pixels = np.array(detail)
            pixels[:, :, 3][~interior] = 0
            image.alpha_composite(Image.fromarray(pixels), (x, y))
    apply_beard_trim(image, path.name)
    image.putalpha(original_alpha)
    return image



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
    # The original hole-fill could retain generation matte inside an enclosed
    # leg/arm gap even though the matte was excluded from its connectivity mask.
    pixels[:, :, 3][matte] = 0
    pixels[:, :, :3][pixels[:, :, 3] == 0] = 0
    result = Image.fromarray(pixels)
    return result.crop(result.getbbox()) if crop else result


def prepare_sheet(image):
    """Clean transparent-edge matte without changing retained artwork pixels.

    Unlike silhouette(), this keeps every complete pose on a multi-figure sheet.
    It never extracts body fragments or changes an opaque subject's colours.
    """
    pixels = np.array(image.convert('RGBA'))
    rgb = pixels[:, :, :3].astype(float)
    matte = ((rgb[:, :, 0] > 180) & (rgb[:, :, 1] < 65)
             & (rgb[:, :, 2] < 65) & (rgb[:, :, 0] > rgb[:, :, 1] * 3))
    # Saturated red can be real helmet/clothing colour. Only transparent
    # fringe may be removed by colour; every opaque source pixel stays exact.
    discard = (pixels[:, :, 3] < 64) | (matte & (pixels[:, :, 3] < 192))
    pixels[discard] = 0
    return Image.fromarray(pixels)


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
    sheet = retouched_source(SOURCE / 'walking-source.png')
    masters = {}
    for row, who in enumerate(HEIGHT):
        for column, outfit in enumerate(OUTFITS):
            # Drawn hair can cross a nominal sheet column into empty padding.
            # Connected-subject extraction removes neighbouring fragments;
            # cropping at the grid line itself cut Nur's water-outfit bun flat.
            margin = 24 if SOURCE_FAMILY == 'likeness' else 16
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
        # The trouser pelvis stays over the two hip roots. A straight cut at
        # Y176 opened a tiny transparent crotch slit when the legs separated.
        'everyday': [(0, 176), (80, 176), (83, 188), (87, 189), (92, 176), (176, 176)],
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
        'everyday': [(86,170),(86,190),(85.5,193),(84,200),(82,213),(82,230),
                     (84,234),(87,238),(87.5,241),(89,244),(89,256)],
        'city': [(85,170),(84,192),(83.5,194),(82.5,197),(82,213),(82,230),
                 (83.5,234),(87,238),(87.5,241),(89,244),(89,256)],
        'active': [(88,170),(88,182),(87,190),(86,197),(85,203),(85,207),
                   (84,213),(84,228),(85,233),(87,237),(89,240),(90,256)],
        'water': [(86, 170), (86, 190), (85, 195), (83, 200), (82, 225), (83, 230), (86, 235), (87, 240), (87, 256)],
    },
    'enrico': {
        'everyday': [(85,170),(84,196),(82.5,205),(82,225),(84.5,232),
                     (86.5,235),(86.75,242),(88,244),(88,256)],
        'city': [(85,170),(84.5,198),(83,203),(82,225),(82,228),
                 (85.5,234),(87,237),(87.5,241),(89,244),(89,256)],
        'active': [(87.5,170),(87.5,182),(86,189),(85,195),(84,201),(83.5,204),
                   (84,206),(83.5,213),(84,226),(85,233),(87.5,237),(90,242),(90,256)],
        'water': [(83, 170), (83, 185), (82, 190), (81.5, 195), (79, 200), (78.5, 205), (80, 225), (81, 230), (84.25, 235), (85.25, 240), (85.25, 256)],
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
MAX_WALK_ANGLE_DEGREES = 12
# The final Turin drawing has a narrower trouser seam and overlapping soles.
WALKING_HEMS['enrico']['turin'] = [(0, 172), (72, 172), (83, 180), (87, 172), (176, 172)]
WALKING_HIPS['enrico']['turin'] = [(66, 172), (90, 172)]
LEG_DIVIDERS['enrico']['turin'] = [(86,170),(85,195),(82.75,202),(83,225),
                                  (85.5,232.5),(87,235.5),(87,242),(88,244),(88,256)]
# Native cloth underlap hides rotation resampling at this trouser root. The
# original fixed upper layer still ends at its real hem; no skin strip is added.
WALKING_ROOT_UNDERLAP = {('nur', 'everyday'): 9, ('nur', 'active'): 2,
                         ('enrico', 'active'): 5, ('enrico','turin'): 5}

if SOURCE_FAMILY == 'likeness':
    # Measured on the newly registered whole drawings. The short blazer ends
    # above the crotch; the former Y195 cardigan cut would freeze thigh fabric.
    WALKING_HEMS['nur']['city'] = [(0, 176), (80, 176), (83, 191),
                                   (87, 191), (92, 176), (176, 176)]
    WALKING_ROOT_UNDERLAP.update({('nur', 'city'): 9,
        ('enrico', 'everyday'): 7, ('enrico', 'city'): 7})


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


def castle_poses():
    """Whole source drawings share one physical scale and their registered pelvis."""
    config = json.loads((SOURCE / 'climbing.json').read_text())
    nur = config['characters']['nur']
    image = prepare_sheet(retouched_source(SOURCE / nur['file']))
    columns, rows = config['columns'], config['rows']
    scale = D * HEIGHT['nur'] / config['standingEquivalentSourceHeight']
    selected = json.loads(re.search(r'export const ASCENT_SOURCE_POSES = (\[[^\]]+\])', ATLAS_LAYOUT)[1])
    cells = []
    for index in selected:
        col, row = index % columns, index // columns
        source = image.crop((round(col * image.width / columns), round(row * image.height / rows),
                             round((col + 1) * image.width / columns), round((row + 1) * image.height / rows)))
        whole = source.resize((round(source.width * scale), round(source.height * scale)), Image.Resampling.LANCZOS)
        hip_x, hip_y = nur['pelvisPins'][index]
        x = round(config['pelvis'][0] * D - hip_x * scale)
        y = round(config['pelvis'][1] * D - hip_y * scale)
        cell = Image.new('RGBA', (W * D, H * D))
        cell.alpha_composite(whole, (x, y))
        cells.append(cell)
    return cells


def compile_atlas(master, who, outfit, standing_only=False):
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
        stride = []
        for leg, hip, swing in [(far, far_hip, -angle), (near, near_hip, angle)]:
            rotated = leg.rotate(swing, Image.Resampling.BICUBIC,
                                 center=tuple(value * D for value in hip))
            # Anchor the illustrated sole itself. Bicubic rotation can leave an
            # almost transparent halo several raster rows below its visible ink.
            bottom = rotated.getchannel('A').point(lambda alpha: 255 if alpha > 128 else 0).getbbox()[3]
            stride.append((rotated, bottom))
        lowest = max(bottom for _, bottom in stride)
        floor = PIVOT[1] * D
        for rotated, bottom in stride:
            floor_offset = floor - bottom if bottom == lowest else min(0, floor - bottom)
            frame.alpha_composite(rotated, (0, floor_offset))
        frame.alpha_composite(walking_upper)
        frames.append(frame)
    # Dedicated complete seated drawings use the same atlas cell contract.
    if not standing_only:
        frames.append(compile_seated(who, outfit))
    extra = castle_poses() if (who, outfit) == ('nur', 'active') else []
    atlas = Image.new('RGBA', (W * D * (PACKED_COLUMNS - int(standing_only) + len(extra)), H * D))
    packed = {}
    for logical, frame in enumerate(frames):
        index = LOGICAL_TO_PACKED[logical]
        if index in packed:
            if frame.tobytes() != packed[index].tobytes():
                raise ValueError(f'{who}/{outfit}: logical {logical} no longer matches packed cell {index}')
        else:
            packed[index] = frame
            atlas.alpha_composite(frame, (index * W * D, 0))
    for column, cell in enumerate(extra, PACKED_COLUMNS):
        atlas.alpha_composite(cell, (column * W * D, 0))
    return atlas


def turin_stages():
    # One source scale for all five evenings. The crown moves as the hair
    # grows. Register on both shoes with the same pivot as regular walking.
    sheet = Image.open(NARRATIVE / 'growth5.png').convert('RGBA')
    k = HEIGHT['enrico'] * D / 677
    for i, feet in enumerate([256, 652, 1026, 1408, 1793]):
        x = i * sheet.width // 5
        body = silhouette(sheet.crop((x, 0, (i+1) * sheet.width // 5, sheet.height)), crop=False)
        pose = body.resize((round(body.width*k), round(body.height*k)), Image.Resampling.LANCZOS)
        sole = pose.getchannel('A').point(lambda a: 255 if a > 128 else 0).getbbox()[3]
        cell = Image.new('RGBA', (W*D, H*D))
        cell.alpha_composite(pose, (round(PIVOT[0]*D - (feet-x)*k), PIVOT[1]*D - sole))
        yield cell


def turin_master():
    return list(turin_stages())[-1]


def compile_seated(who, outfit, source_path=None):
    """Register one complete seated illustration at the existing chair contact.

    All outfits share a uniform person scale. Source pins translate the complete
    pose; knees, hands, head and shoes are never cut apart or refitted.
    """
    configuration = json.loads((SOURCE / 'seated.json').read_text())
    if tuple(configuration['seatContact']) != SEAT:
        raise ValueError(f'Seated art contact must match the runtime atlas: {SEAT}')
    character = configuration['characters'][who]
    source = retouched_source(source_path or SOURCE / configuration['source'])
    column = OUTFITS.index(outfit)
    top, bottom = character['sourceRows']
    box = (round(column * source.width / 4), top,
           round((column + 1) * source.width / 4), bottom)
    complete = silhouette(source.crop(box), crop=False)
    scale = D * HEIGHT[who] * HEAD_TO_HEIGHT / character['crownToChin']
    sized = complete.resize(tuple(round(value * scale) for value in complete.size),
                            Image.Resampling.LANCZOS)
    offset = tuple(round(target * D - origin * scale)
                   for target, origin in zip(SEAT, character['seatPins'][outfit]))
    pose = Image.new('RGBA', (W * D, H * D))
    pose.alpha_composite(sized, offset)
    bounds = pose.getchannel('A').getbbox()
    if not bounds or min(bounds[:2]) <= 2 or bounds[2] >= W * D - 2 or bounds[3] >= H * D - 2:
        raise ValueError(f'{who}/{outfit} complete seated pose clips its cell: {bounds}')
    return pose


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
    # These identities were not part of the protagonist likeness revision.
    guests = Image.open(GUEST_SOURCE).convert('RGBA')
    yugo = region(guests, (0, 0, guests.width * .46, guests.height))
    family = region(guests, (guests.width * .48, 0, guests.width, guests.height))
    for who, image, box in [
        ('yugo', yugo, (yugo.width * .15, 0, yugo.width * .72, yugo.height * .57)),
        ('natsumi', family, (0, 0, family.width * .58, family.height * .64)),
    ]:
        save_runtime_image(image.crop(tuple(round(n) for n in box)), ROOT / f'public/assets/japan/{who}-portrait.png', optimize=True)
    water = retouched_source(SOURCE / 'water.png')
    # Keep the board and boom on their registered native coordinates. A change
    # to the outermost shoe pixel must not move a rider's hands on the sail.
    surf = silhouette(water.crop((93, 53, 1008, 815)), crop=False)
    wind = silhouette(water.crop((1223, 13, 1751, 811)), crop=False)
    save_runtime_image(surf, ROOT / 'public/assets/final-places/nur-surf.png', optimize=True)
    save_runtime_image(wind, ROOT / 'public/assets/final-places/enrico-windsurf.png', optimize=True)
    canoe = silhouette(retouched_source(SOURCE / 'canoe.png'))
    save_runtime_image(canoe, ROOT / 'public/assets/japan/canoe.png', optimize=True)
    print(f'Water raster sizes: surf {surf.size}, wind {wind.size}')
    print(f'Canoe raster size: {canoe.size}')


def pack_scripted_poses(image, destination):
    if destination == 'supporting-namrata.png':
        from cast_castle import with_belayer
        image = with_belayer(image)
    crops = SCRIPTED_CROPS.get(destination)
    if not crops:
        return image
    poses = [image.crop(crop) for crop in crops]
    packed = Image.new('RGBA', (sum(pose.width for pose in poses), max(pose.height for pose in poses)))
    x = 0
    for pose in poses:
        packed.paste(pose, (x, 0))
        x += pose.width
    return packed


def compile_scripted_pose(destination):
    image = prepare_sheet(retouched_source(CHARACTER_SOURCE / SCRIPTED_SOURCES[destination]))
    return pack_scripted_poses(image, destination)


def scripted_character_assets():
    """Copy complete reference-based pose sheets; registration stays in typed pins.

    No heads, hands or other body fragments are cut, stretched or recoloured.
    Source photographs are references only and never copied into public assets.
    """
    for destination in SCRIPTED_SOURCES:
        save_runtime_image(compile_scripted_pose(destination), OUT / destination, optimize=True)
    stages = list(turin_stages())
    sheet = Image.new('RGBA', (W*D * len(stages), H*D))
    for i, cell in enumerate(stages):
        sheet.paste(cell, (W*D*i, 0))
    save_runtime_image(sheet, OUT / 'enrico-timelapse.png', optimize=True)


def compile_pose_pair(metadata_path):
    """Whole contextual drawings, including naturally wrapped hands and props.

    A common source scale and cell are authored in the adjacent recipe. No
    per-frame body fit, pasted hands, or separately moving book is generated.
    """
    recipe = json.loads(metadata_path.read_text())
    source = prepare_sheet(retouched_source(metadata_path.parent / recipe['source']))
    cell_width, cell_height = recipe['runtimeCell']
    atlas = Image.new('RGBA', (cell_width * len(recipe['frames']), cell_height))
    for index, frame in enumerate(recipe['frames']):
        pose = source.crop(tuple(frame['crop'])).resize((cell_width, cell_height), Image.Resampling.LANCZOS)
        atlas.paste(pose, (index * cell_width, 0))
    return atlas


def compile_reading():
    return compile_pose_pair(READING_METADATA)


def compile_icecream():
    return compile_pose_pair(ICECREAM_METADATA)


def compile_facepalm():
    portrait = retouched_source(SOURCE / 'nur-facepalm.png')
    portrait.thumbnail((172, 172), Image.Resampling.BOX)
    return portrait




def compile_narrative():
    """Pack whole guest poses by sole and cutaways by their lower edge."""
    def source(name):
        return Image.open(NARRATIVE / (name + '3.png')).convert('RGBA')

    def place(sheet, im, box, centre, baseline, height, max_width):
        px = np.array(im.crop(box))
        px[px[:, :, 3] < 170] = 0
        pose = Image.fromarray(px)
        pose = pose.crop(pose.getbbox())
        ratio = min(height / pose.height, max_width / pose.width)
        pose = pose.resize((round(pose.width * ratio), round(pose.height * ratio)), Image.Resampling.BOX)
        pixels = np.array(pose)
        pixels[pixels[:, :, 3] < 100] = 0
        sheet.paste(Image.fromarray(pixels), (centre - pose.width // 2, baseline - pose.height))

    # All story actors use 400 pixels per standing adult. Each group of
    # drawings shares a source scale, even while seated or covering ears.
    # Position by the stance centre, never by the outstretched arm or spoon.
    poses = Image.new('RGBA', (256 * 5, 432 * 6))

    def register_pose(sheet, cell, image, box, feet, adult, anchor=128, *, clean_alpha=False):
        # The party sheets already have transparent gutters. Keep saturated
        # costume colours, especially the highlights on the red flapper dress.
        cut = image.crop(box)
        body = prepare_sheet(cut) if clean_alpha else silhouette(cut, crop=False)
        left, top, right, bottom = body.getchannel('A').point(lambda a: 255 if a >= 150 else 0).getbbox()
        k = 400 / adult
        w, h = round((right - left) * k), round((bottom - top) * k)
        body = body.crop((left, top, right, bottom)).resize((w, h), Image.Resampling.BOX)
        x = anchor - round((feet - box[0] - left) * k)
        if x < 0 or x + w > 256 or h > 416:
            raise ValueError(f'Pose {cell} out of bounds: {(x, w, h)}')
        sheet.paste(prepare_sheet(body), (256 * (cell % 5) + x, 432 * (cell // 5) + 416 - h))

    # 0–10 retain the old wardrobe slots. Row six holds the five new costumes.
    # Register complete drawings by the centre of the feet, not the pose bounds.
    # Each tuple is cell, source rectangle, stance x, standing height in pixels.
    party = {
        'back': [
            (6, (0, 0, 314, 627), 162, 578),          # Aeneias
            (5, (314, 0, 628, 627), 456, 578),       # Candice
            (9, (940, 0, 1254, 627), 1082, 572),     # Lisa
            (3, (0, 627, 314, 1254), 165, 594),      # Jonathan
            (2, (314, 627, 628, 1254), 445, 586),    # Paul, clear of the glass
            (10, (628, 627, 940, 1254), 773, 576),   # Alina
            (7, (940, 627, 1254, 1254), 1087, 599),  # Mathilde
        ],
        'front': [
            (1, (940, 0, 1254, 627), 1087, 613),     # Sophie
            (28, (628, 627, 940, 1254), 778, 594),   # Fede
        ],
        'roles': [
            (4, (100, 0, 500, 887), 320, 836),       # Lily as Bianca
            (27, (500, 0, 890, 887), 700, 800),      # Alessia
            (29, (1280, 0, 1700, 887), 1475, 800),   # Pat
        ],
        'tailoring': [
            (8, (250, 0, 625, 724), 437, 694),       # Vasilis
            (0, (625, 0, 1070, 724), 850, 694),      # Ollie
            (26, (1070, 0, 1510, 724), 1280, 694),   # James
            (25, (1510, 0, 1930, 724), 1732, 693),   # Shradha
        ],
    }
    for sheet_name, cast in party.items():
        with Image.open(NARRATIVE / f'party-{sheet_name}.png') as sheet:
            for cell, box, feet, adult in cast:
                register_pose(poses, cell, sheet, box, feet, adult, clean_alpha=True)
    from cast_dinner import register_dinner
    chef = register_dinner(NARRATIVE, poses, register_pose)
    save_runtime_image(chef, OUT / 'supporting-friso.png', optimize=True)
    sofa = Image.open(NARRATIVE / 'sofa4.png').convert('RGBA')
    waiting = Image.open(NARRATIVE / 'waiting5.png').convert('RGBA')
    canal = Image.open(NARRATIVE / 'canal4.png').convert('RGBA')
    register_pose(poses, 16, canal, (0, 0, *canal.size), 525, 1309)
    register_pose(poses, 17, waiting, (0, 0, 768, 1024), 511, 873)
    register_pose(poses, 24, waiting, (768, 0, 1536, 1024), 1036, 873)
    # The chair is implicit. Register the whole body from the same head
    # measurement across all three beats; never fit a bent pose by its height.
    for i, feet in enumerate([207, 537, 894, 198, 534, 887]):
        x, y = 362 * (i % 3), 724 * (i // 3)
        register_pose(poses, 18 + i, sofa, (x, y, x + 362, y + 724), feet, 660)
    save_runtime_image(poses, OUT / 'story-poses.png', optimize=True)
    stills = Image.new('RGBA', (1024, 512))
    people = Image.open(NARRATIVE / 'calls4.png').convert('RGBA')
    # Calm close-ups use the same open eyes and legible lips. Leave
    # the intentionally closed eyes and laughing portraits alone.
    with Image.open(NARRATIVE / 'expressions5.png') as reference:
        paint_feature(people, reference.crop((437, 387, 575, 462)), 0, 0, 160, 351, 281, 59, 35)
        paint_feature(people, reference.crop((658, 384, 722, 458)), 0, 0, 160, 447, 271, 32, 32)
        paint_feature(people, reference.crop((1282, 575, 1444, 616)), 0, 0, 160, 862, 361, 85, 23, True)
    for i, (x, y) in enumerate([(0, 0), (627, 0), (0, 643), (627, 643)]):
        place(stills, people, (x, y, x + 627, 583 if y == 0 else 1193), i * 256 + 128, 248, 235, 248)
    desk = source('broadcast')
    place(stills, desk, (0, 0, *desk.size), 192, 504, 240, 380)
    save_runtime_image(stills, ROOT / 'public/assets/ui/cutaways.png', optimize=True)


def main():
    selected_sources = preflight_sources()
    OUT.mkdir(parents=True, exist_ok=True)
    REVIEW.mkdir(parents=True, exist_ok=True)
    compile_narrative()
    masters = wardrobe()
    for (who, outfit), master in masters.items():
        if outfit not in RUNTIME_OUTFITS:
            continue
        name = who if outfit == 'everyday' else f'{who}-{outfit}'
        save_runtime_image(compile_atlas(master, who, outfit), OUT / f'{name}.png', optimize=True)
        if outfit == 'everyday':
            head = master.crop((0, 0, W * D, PORTRAIT_BOTTOM[who] * D))
            save_runtime_image(head.crop(head.getbbox()), ROOT / f'public/assets/ui/{who}-portrait.png', optimize=True)
    contact_sheet(masters)
    save_runtime_image(compile_atlas(turin_master(), 'enrico', 'turin', standing_only=True),
                       OUT / 'enrico-turin-walk.png', optimize=True)
    supporting_cast()
    scripted_character_assets()
    save_runtime_image(compile_reading(), OUT / 'enrico-reading.png', optimize=True)
    save_runtime_image(compile_icecream(), OUT / 'icecream-holding.png', optimize=True)
    save_runtime_image(compile_facepalm(), ROOT / 'public/assets/ui/nur-facepalm.png', optimize=True)
    metadata = {'frameWidth': W * D, 'frameHeight': H * D, 'columns': PACKED_COLUMNS, 'rows': 1,
                'logicalToPacked': LOGICAL_TO_PACKED,
                'nurActiveAscent': {'firstColumn': PACKED_COLUMNS, 'poses': ['plant', 'reach', 'high-step']},
                'logicalFrame': [W, H], 'density': D, 'footPivot': [coordinate * D for coordinate in PIVOT],
                'idle': 0, 'walk': list(range(1, 9)), 'seated': 9,
                'seatedArt': {'method': 'complete-body illustration', 'seatContact': list(SEAT)},
                'sourceFacing': 'right', 'leftFacing': 'render-time mirror',
                'walkDistancePerFrame': 7, 'characters': list(HEIGHT), 'ambientActors': 0,
                'sourceFamily': SOURCE_FAMILY, 'runtimeOutfits': RUNTIME_OUTFITS,
                'rig': {who: {'independentLegs': 2, 'perFrameScale': False,
                             'wholeLegHipPivot': True, 'maxAngleDegrees': MAX_WALK_ANGLE_DEGREES,
                             'rigHeight': height,
                             'footPivot': list(PIVOT)} for who, height in HEIGHT.items()}}
    (OUT / 'atlas.json').write_text(json.dumps(metadata, indent=2))
    (OUT / 'outfits.json').write_text(json.dumps({'presets': OUTFITS, 'density': D,
        'method': 'complete source heads/bodies; intact walking legs; whole-body seated illustrations',
        'frameWidth': W * D, 'frameHeight': H * D, 'logicalFrame': [W, H],
        'pivot': list(PIVOT), 'activityArtStatus': 'photo-referenced restrained pixel cast'}, indent=2))
    (ROOT / 'docs/ASSET_MANIFEST.json').write_text(json.dumps({
        'version': '0.9.0', 'pass': 'integrated-wardrobe', 'personal_photographs_bundled': False,
        'character_raster_density': D,
        'character_source_family': SOURCE_FAMILY,
        'character_sources': [{'file': path.relative_to(ROOT).as_posix(),
                              'sha256': hashlib.sha256(path.read_bytes()).hexdigest()}
                             for path in selected_sources],
        'assets': [{'file': path.relative_to(ROOT).as_posix(), 'bytes': path.stat().st_size,
                    'sha256': hashlib.sha256(path.read_bytes()).hexdigest()}
                   for path in sorted((ROOT / 'public/assets').rglob('*')) if path.is_file()],
    }, indent=2))
    print('Built deduplicated 2x walking atlases, portraits, whole contextual poses and contact sheets.')


if __name__ == '__main__':
    main()
