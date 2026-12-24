"""Compile the approved character masters and their whole-pose illustrations.

The source sheets stay intact. Registration preserves the original colour and
edge coverage of each complete drawing, including glasses, hair and fingers.
Walking pivots intact source legs around their hips. Seating and contextual
poses use dedicated whole-body drawings. The compiler avoids per-frame body
fitting, head replacements and outfit recolouring.
"""
from functools import lru_cache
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

SOURCE_FAMILY = 'study'
SOURCE = CHARACTER_SOURCE / SOURCE_FAMILY
NARRATIVE = ROOT / 'art-source/narrative'
OSAKA = CHARACTER_SOURCE / 'osaka'
UI = ROOT / 'public/assets/ui'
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
HEIGHT = {who: int(re.search(rf'export const {who.upper()}_ATLAS_HEIGHT = (\d+);', MODEL)[1])
          for who in ('nur', 'enrico')}
HEAD_TO_HEIGHT = float(re.search(r'export const HEAD_TO_HEIGHT = ([\d.]+);', MODEL)[1])

@lru_cache(None)
def source(name):
    im = Image.open(SOURCE / (name + '.png')).convert('RGBA')
    # Some transparent exports have an almost invisible alpha 1–9 fog well
    # outside the contour. Keep real edge coverage and all RGB unchanged.
    im.putalpha(im.getchannel('A').point(lambda a: 0 if a < 10 else a))
    return im


def bounds(im, level=127):
    return im.getchannel('A').point(lambda a: 255 if a > level else 0).getbbox()


def register(sheet, rect, cell_size, scale, pin, anchor):
    # One uniform premultiplied-alpha reduction, from the original render.
    x, y, r, b = rect
    size = (round(scale*(r-x)), round(scale*(b-y)))
    sprite = sheet.crop(rect).resize(size, Image.Resampling.LANCZOS)
    px, py = round(anchor[0]-(pin[0]-x)*scale), round(anchor[1]-(pin[1]-y)*scale)
    l, t, right, bottom = bounds(sprite)
    assert px+l >= 0 and py+t >= 0 and px+right <= cell_size[0] and py+bottom <= cell_size[1], (rect,px+l,py+t,px+right,py+bottom,cell_size)
    result = Image.new('RGBA', cell_size)
    result.alpha_composite(sprite, (px,py))
    return result



CELL = W * D, H * D
FEET = tuple(n * D for n in PIVOT)
PELVIS = tuple(n * D for n in SEAT)
MAX_WALK_ANGLE_DEGREES = 12
WALKING_HEMS = {name: {} for name in HEIGHT}
WALKING_HIPS = {name: {} for name in HEIGHT}
LEG_DIVIDERS = {name: {} for name in HEIGHT}
WALKING_ROOT_UNDERLAP = {}


def publish(image, name, directory=OUT):
    save_runtime_image(image, directory / (name + '.png'), optimize=True)


def strip(*images):
    sheet = Image.new('RGBA', (sum(i.width for i in images), images[0].height))
    x = 0
    for image in images:
        assert image.height == sheet.height
        sheet.paste(image, (x, 0))
        x += image.width
    return sheet


# Native source landmarks. Feet, cuff just below both hands, hips and intact
# inseam all describe ONE drawing per outfit, including the grown Turin look.
FLOOR = {
    ('enrico','everyday'): ('standing', (0,0,600,1254), 391, 859, (338,463),
        [(426,821),(408,887),(386,957),(375,1031),(376,1095),(387,1132),(388,1197)]),
    ('nur','everyday'): ('standing', (600,0,1254,1254), 868, 864, (805,921),
        [(882,818),(873,895),(855,969),(848,1035),(848,1105),(858,1117),(861,1143),(863,1197)]),
    ('enrico','city'): ('wardrobe', (0,0,445,887), 255,600,(214,306),
        [(278,571),(256,650),(245,713),(242,741),(242,784),(248,801),(252,818),(253,860)]),
    ('nur','city'): ('wardrobe',(445,0,860,887),666,607,(620,701),
        [(677,560),(665,646),(651,720),(649,745),(652,792),(659,810),(663,845)]),
    ('enrico','active'): ('wardrobe',(860,0,1240,887),1053,601,(1004,1104),
        [(1074,570),(1066,614),(1050,676),(1040,731),(1041,783),(1045,804),(1053,838),(1054,860)]),
    ('nur','active'): ('wardrobe',(1240,0,1774,887),1484,607,(1440,1527),
        [(1495,580),(1480,648),(1467,730),(1466,748),(1470,774),(1472,795),(1479,821),(1482,860)]),
    ('enrico','turin'): ('growth',(1650,0,2172,724),1858,491,(1800,1911),
        [(1878,456),(1856,541),(1849,588),(1847,606),(1848,644),(1854,661),(1856,694)]),
}


def floor_pose(who, outfit):
    name, rect, x, cuff, hips, seam = FLOOR[who, outfit]
    image = source(name)
    _, top, _, bottom = bounds(image.crop(rect))
    s = HEIGHT[who] * D / (bottom-top)
    def point(u,v):
        return PIVOT[0]+(u-x)*s/D, PIVOT[1]+(v-bottom)*s/D
    hem = point(0,cuff+6)[1]
    WALKING_HEMS[who][outfit] = [(0,hem),(W,hem)]
    LEG_DIVIDERS[who][outfit] = [point(*p) for p in seam] + [(89,H)]
    WALKING_HIPS[who][outfit] = [(point(u,cuff)[0], hem+3) for u in hips]
    WALKING_ROOT_UNDERLAP[who, outfit] = 4
    master = register(image, rect, CELL, s, (x,bottom), FEET)
    # Rounding one uniform reduction can move the sole by one raster row.
    offset = FEET[1] - bounds(master,128)[3]
    if offset:
        placed = Image.new('RGBA', CELL)
        placed.paste(master,(0,offset))
        return placed
    return master


def wardrobe():
    return {key: floor_pose(*key) for key in FLOOR if key[1] in RUNTIME_OUTFITS}


def turin_master():
    return floor_pose('enrico','turin')


def turin_stages():
    for l,r,x in [(0,515,322),(515,898,707),(898,1275,1090),(1275,1650,1473)]:
        yield register(source('growth'),(l,0,r,724),CELL,444/678,(x,698),FEET)
    yield turin_master()


CHAIRS = {
    ('enrico','everyday'): ('contact',(0,0,600,595),.735,(316,434)),
    ('nur','everyday'): ('contact',(600,0,1254,595),.687,(830,430)),
    ('enrico','city'): ('street',(0,0,480,444),1.04,(262,320)),
    ('nur','city'): ('street',(480,0,890,444),.95,(654,320)),
    ('enrico','active'): ('contactExtras',(0,0,600,641),.729,(316,473)),
    ('nur','active'): ('contactExtras',(600,0,1199,641),.69,(818,473)),
}


def compile_seated(who, outfit, sheet=None):
    name, rect, scale, hip = CHAIRS[who, outfit]
    return register(source(sheet or name), rect, CELL, scale, hip, PELVIS)


def quiet_seats():
    return strip(*(compile_seated(who, 'everyday', 'quiet-seats') for who in ('nur', 'enrico')))


def castle_poses():
    return [register(source('ascent'),(l,0,r,510),CELL,.77,(x,295),(176,332))
            for l,r,x in [(0,525,320),(525,987,750),(987,1536,1190)]]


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
    # Keep a narrow overlap behind the moving inseam through the crossing
    # step. Stop well above the knee and retain the original ankle contours.
    rear = ImageChops.invert(foreground)
    hinge = round(boundary[0][1] * D)
    rear.paste(rear.crop((3*D, hinge-4*D, W*D, hinge+12*D)), (0,hinge-4*D))
    far = ImageChops.multiply(lower, rear)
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


def contact_sheet(masters):
    sheet = Image.new('RGB', (1200, 1120), '#eee7db')
    draw = ImageDraw.Draw(sheet)
    for row, who in enumerate(HEIGHT):
        for col, outfit in enumerate(RUNTIME_OUTFITS):
            image = masters[who, outfit]
            x, y = col * 400 + 24, row * 550 + 20
            sheet.paste(image, (x, y), image)
            draw.text((x + 50, y + 516), f'{who} / {outfit}', fill='#443c39')
    sheet.save(REVIEW / 'wardrobe-contact.png')


def compile_reading():
    return strip(*[register(source('street'),(l,444,r,887),(315,521),1.2,
                            (x,y),(94,364))
                   for l,r,x,y in [(0,480,264,753),(480,890,644,754)]])


def compile_icecream():
    return strip(register(source('vanilla'), (0,0,444,443), (200,512), 452/407, (171,433), (100,499)),
                 register(source('street'), (890,444,1330,887), (200,512), 480/422, (1086,876), (100,499)))


def compile_gaming():
    im = source('gaming')
    publish(strip(register(im,(0,0,620,611),(600,887),1.31,(320,455),(226,636)),
                  register(im,(620,0,1254,611),(590,887),1.4,(835,455),(198,642))), 'couch-gaming')
    publish(strip(register(im,(0,611,620,1254),(494,872),1.325,(566,740),(486,210)),
                  register(im,(620,611,1254,1254),(481,872),1.39,(697,765),(8,210))), 'couch-high-five')


def compile_story():
    sheet = Image.new('RGBA',(1280,2592))
    filled = set()

    def pose(n, name, rect, feet=None, upright=None, anchor=128):
        image = source(name)
        l,t,r,b = bounds(image.crop(rect))
        scale = 400 / (upright or (b-t))
        x = feet if feet is not None else rect[0]+(l+r)/2
        cell = register(image, rect, (256,432), scale, (x,rect[1]+b),(anchor,416))
        if n is not None:
            assert n not in filled
            filled.add(n)
            sheet.paste(cell,(n%5*256,n//5*432))
        return cell

    for i, index in enumerate([*range(11),25,26,27,28,29]):
        name = 'party' + str(i//8)
        x,y = round(i%4*source(name).width/4), i%8//4*576
        pose(index,name,(x,y,x+341,y+576))
    # Register by stance rather than centring on extended arms.
    pose(11,'dinner',(720,0,1080,544),897,514)
    for i,x in enumerate([179,526,887,1240]):
        pose([14,15,12,13][i],'dinner',(i*360,544,i*360+360,1088),x,514)
    publish(strip(pose(None,'dinner',(1080,0,1445,544),1236,514),
                  pose(None,'dinner',(0,0,360,544),224,514,157),
                  pose(None,'dinner',(360,0,720,544),525,514)), 'supporting-friso')
    pose(16,'street',(890,0,1330,444),1080,419,106)
    pose(17,'home',(1086,543,1448,1086),1232)
    pose(24,'home',(1086,0,1448,543),1234)
    for i in range(6):
        x,y = i%3*362,i//3*543
        pose(18+i,'home',(x,y,x+362,y+543),x+174,541 if i<3 else 559)
    assert filled == set(range(30))
    publish(sheet,'story-poses')


def compile_meals():
    table = source('table')
    publish(register(table,(0,0,850,887),(420,724),.803,(431,661),(129,527)), 'meal-enrico')
    sushi = register(table,(850,0,1774,887),(410,724),.748,(1180,655),(175,527))
    handoff = register(source('contactExtras'),(0,641,605,1312),(455,724),1.1,(337,1120),(174,527))
    publish(strip(sushi,handoff),'meal-nur')
    # The benchmark reused these whole gesture columns. Keep all physical
    # contacts for the shared translation phone and the high chair.
    meal = source('restaurant')
    for name, rect, scale, hip, target in [
            ('meal-yugo',(0,0,590,962),.8,(199,620),(150,494)),
            ('meal-family',(590,0,1635,962),.801,(764,604),(125,486))]:
        sheet = Image.open(OSAKA/(name+'.webp')).convert('RGBA')
        sheet.paste(register(meal,rect,(860,800),scale,hip,target),(0,0))
        publish(sheet,name)
    publish(Image.open(OSAKA/'meal-family-steal.webp').convert('RGBA'),'meal-family-steal')


def compile_activities():
    # Keep contiguous Castle poses in native coordinates for the rope pins.
    belay = source('belay')
    publish(strip(belay.crop((0,0,1448,543)),belay.crop((0,543,362,1086))),'supporting-namrata')
    publish(belay.crop((362,543,1448,1086)),'supporting-yingruo')
    publish(source('ascent').crop((0,512,1536,1024)),'supporting-flora')
    water = source('water')
    publish(water.crop((160,18,1377,446)), 'canoe', ROOT / 'public/assets/japan')
    publish(water.crop((113,482,736,1003)), 'nur-surf', ROOT / 'public/assets/final-places')
    publish(water.crop((934,480,1315,997)), 'enrico-windsurf', ROOT / 'public/assets/final-places')


def compile_portraits():
    faces = source('emotion')
    columns = [0,373,719,1061,1411,1774]
    for who,y,b in [('enrico',0,403),('nur',445,843)]:
        expressions = []
        for l,r in zip(columns,columns[1:]):
            portrait = Image.new('RGBA',(360,400))
            crop = faces.crop((l,y,r,b))
            left,_,right,base = bounds(crop)
            portrait.alpha_composite(crop,(180-round((left+right)/2),400-base))
            expressions.append(portrait.resize((82,91),Image.Resampling.LANCZOS))
        publish(strip(*expressions),who+'-portrait',UI)
    # Dialogue uses the same drawings as the family at the table.
    for who,box in [('yugo',(44,0,350,340)),('natsumi',(603,20,909,360))]:
        portrait = source('restaurant').crop(box).resize((82,91),Image.Resampling.LANCZOS)
        publish(portrait, who+'-portrait', ROOT / 'public/assets/japan')
    palm = source('contactExtras').crop((688,637,978,927))
    publish(palm.resize((172,172),Image.Resampling.LANCZOS),'nur-facepalm',UI)
    stills = Image.new('RGBA',(1024,512))
    calls = source('calls')
    for i in range(4):
        x,y = i%2*627, i//2*627
        rect = x,y,x+627,y+627
        l,t,r,b = bounds(calls.crop(rect))
        cell = register(calls,rect,(256,256),235/(b-t),(x+(l+r)/2,y+b),(128,248))
        stills.paste(cell,(i*256,0))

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

    desk = Image.open(NARRATIVE / 'broadcast3.png').convert('RGBA')
    place(stills, desk, (0, 0, *desk.size), 192, 504, 240, 380)
    save_runtime_image(stills, ROOT / 'public/assets/ui/cutaways.png', optimize=True)


def preflight_sources():
    names = ('standing','contact','emotion','restaurant','table','party0','party1',
             'wardrobe','growth','street','gaming','home','dinner','contactExtras',
             'belay','ascent','water','calls','quiet-seats','vanilla')
    files = [SOURCE / (name + '.png') for name in names]
    files += [SOURCE / 'prompts.json', SOURCE / 'masters.json', NARRATIVE / 'broadcast3.png']
    files += [OSAKA / ('meal-' + name + '.webp') for name in ('yugo','family','family-steal')]
    missing = [p for p in files if not p.is_file()]
    if missing:
        raise ValueError(f'Incomplete selected cast source family: {missing}')
    return sorted(files)


def main():
    selected_sources = preflight_sources()
    OUT.mkdir(parents=True, exist_ok=True)
    REVIEW.mkdir(parents=True, exist_ok=True)
    masters = wardrobe()
    for (who, outfit), master in masters.items():
        name = who if outfit == 'everyday' else f'{who}-{outfit}'
        publish(compile_atlas(master, who, outfit), name)
    contact_sheet(masters)
    publish(strip(*turin_stages()), 'enrico-timelapse')
    publish(compile_atlas(turin_master(), 'enrico','turin', standing_only=True),'enrico-turin-walk')
    publish(compile_reading(),'enrico-reading')
    publish(compile_icecream(),'icecream-holding')
    publish(quiet_seats(),'quiet-seats')
    compile_story()
    compile_meals()
    compile_gaming()
    compile_activities()
    compile_portraits()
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
    (OUT / 'atlas.json').write_text(json.dumps(metadata, indent=2), newline='\n')
    (OUT / 'outfits.json').write_text(json.dumps({'presets': OUTFITS, 'density': D,
        'method': 'complete source heads/bodies; intact walking legs; whole-body seated illustrations',
        'frameWidth': W * D, 'frameHeight': H * D, 'logicalFrame': [W, H],
        'pivot': list(PIVOT), 'activityArtStatus': 'registered benchmark illustrations'}, indent=2), newline='\n')
    (ROOT / 'docs/ASSET_MANIFEST.json').write_text(json.dumps({
        'version': '0.9.0', 'pass': 'illustrated-cast', 'personal_photographs_bundled': False,
        'character_raster_density': D,
        'character_source_family': SOURCE_FAMILY,
        'character_sources': [{'file': path.relative_to(ROOT).as_posix(),
                              'sha256': hashlib.sha256(path.read_bytes()).hexdigest()}
                             for path in selected_sources],
        'assets': [{'file': path.relative_to(ROOT).as_posix(), 'bytes': path.stat().st_size,
                    'sha256': hashlib.sha256(path.read_bytes()).hexdigest()}
                   for path in sorted((ROOT / 'public/assets').rglob('*')) if path.is_file()],
    }, indent=2), newline='\n')
    print('Built deduplicated 2x walking atlases, portraits, whole contextual poses and contact sheets.')


if __name__ == '__main__':
    main()
