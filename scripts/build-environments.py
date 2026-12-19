"""Compile selected environment paintings; no AI or network calls.

Use the per-scene options to recompile an individual selected painting. Runtime
format selection is the same explicit contract used by both game hosts.
"""
from pathlib import Path
import argparse
import json
from PIL import Image, ImageDraw, ImageFilter
from runtime_images import save_runtime_image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'art-source/environments'
PLACES = ROOT / 'public/assets/places'

# Measured crop bleed in the source sheets, in final-size pixels clockwise
# from the top. Keep the approved framing and every interior pixel in place.
SHEET_FRINGES = {
    'windsor-town': (0, 2, 2, 0),
    'long-walk': (0, 0, 2, 2),
    'turin-square': (2, 2, 0, 8),
    'olympic-way': (0, 2, 4, 0),
    'vonder-apartment': (0, 0, 4, 4),
    'vonder-common': (2, 2, 0, 0),
    'osaka-sushi': (0, 0, 0, 3),
    'toya-lake': (4, 0, 0, 0),
    'toya-farm': (4, 0, 0, 4),
}


def write(image, destination):
    result = save_runtime_image(image.convert('RGB'), destination, optimize=True)
    print(f'Wrote {result.relative_to(ROOT)}')


def extend_clean_edges(image, fringe):
    top, right, bottom, left = fringe
    w, h = image.size
    image = image.copy()
    if top:
        image.paste(image.crop((0, top, w, top + 1)).resize((w, top), Image.Resampling.NEAREST), (0, 0))
    if bottom:
        y = h - bottom
        image.paste(image.crop((0, y - 1, w, y)).resize((w, bottom), Image.Resampling.NEAREST), (0, y))
    if left:
        image.paste(image.crop((left, 0, left + 1, h)).resize((left, h), Image.Resampling.NEAREST), (0, 0))
    if right:
        x = w - right
        image.paste(image.crop((x - 1, 0, x, h)).resize((right, h), Image.Resampling.NEAREST), (x, 0))
    return image


def compile_castle():
    from castle_wall import active_routes
    with Image.open(SOURCE / 'castle-interior-ropes-v1.png') as hall:
        write(active_routes(extend_clean_edges(hall, (2, 0, 0, 2))), PLACES / 'castle-interior.png')


def modena_plate():
    base = Image.open(SOURCE / 'modena-backdrop-repaired-v1.png').convert('RGB')
    paving = Image.open(SOURCE / 'modena-paving-v2.png').convert('RGB').resize(base.size)
    # Follow the clear ground below the painted board, people, planter and
    # terrace. Feather into the new cobbles without a straight line in the lane.
    edge = [(0, 674), (28, 711), (150, 709), (180, 645), (490, 639),
            (535, 651), (642, 650), (745, 638), (763, 704), (812, 705),
            (855, 668), (1118, 731), (1260, 730), (1630, 684), (1671, 693)]
    mask = Image.new('L', base.size)
    draw = ImageDraw.Draw(mask)
    for offset in range(32, -1, -1):
        border = [(x, y + offset) for x, y in edge]
        draw.line(border, fill=round(offset * 255 / 32), width=3)
    draw.polygon([(x, y + 32) for x, y in edge] + [(1671, 940), (0, 940)], fill=255)
    plate = Image.composite(paving, base, mask)

    recipe = json.loads((SOURCE / 'modena-crowd-detail-v3-production.json').read_text(encoding='utf-8'))
    repair = Image.open(SOURCE / recipe['source']).convert('RGB')
    if repair.size != plate.size or repair.size != tuple(recipe['dimensions']):
        raise ValueError('Modena detail source no longer matches the original framing')
    # Keep every pixel outside the two measured repairs. Feather only their
    # boundaries so the new cobbles and hair join the existing illustration.
    for region in recipe['regions']:
        box = tuple(region['box'])
        detail = repair.crop(box)
        width, height = detail.size
        feather = region['feather']
        boundary = Image.new('L', detail.size)
        boundary.putdata([
            round(255 * min(1, min(x, y, width - x - 1, height - y - 1) / feather))
            for y in range(height) for x in range(width)
        ])
        plate.paste(detail, box[:2], boundary)

    terrace = json.loads((SOURCE / 'modena-left-terrace-retouch-v4-production.json').read_text(encoding='utf-8'))
    left, top, right, bottom = terrace['plateBounds']
    size = (right - left, bottom - top)
    with Image.open(SOURCE / terrace['source']) as detail:
        if detail.size != tuple(terrace['sourceDimensions']):
            raise ValueError('Modena terrace retouch dimensions changed')
        aligned = detail.convert('RGB').resize(size, Image.Resampling.LANCZOS)
    mask = Image.new('L', size)
    draw = ImageDraw.Draw(mask)
    for region in terrace['regions']:
        draw.polygon([(x - left, y - top) for x, y in region['outline']], fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(terrace['featherPixels']))
    plate.paste(aligned, (left, top), mask)
    return plate


def compile_modena():
    destination = ROOT / 'public/assets/modena'
    write(modena_plate(), destination / 'pomposa-backdrop.png')
    recipe = json.loads((SOURCE / 'modena-goblet-furniture-v1-production.json').read_text(encoding='utf-8'))
    with Image.open(SOURCE / recipe['source']) as furniture:
        if furniture.size != tuple(recipe['dimensions']) or furniture.mode != 'RGBA':
            raise ValueError('Goblet furniture source no longer matches its registered alpha sheet')
        pieces = {
            key: furniture.crop(tuple(crop)).resize(tuple(recipe['sizes'][key]), Image.Resampling.LANCZOS)
            for key, crop in recipe['crops'].items() if key != 'table'
        }
    bar = json.loads((SOURCE / 'modena-goblet-bar-table-v2-production.json').read_text(encoding='utf-8'))
    with Image.open(SOURCE / bar['source']) as furniture:
        if furniture.size != tuple(bar['dimensions']) or furniture.mode != 'RGBA':
            raise ValueError('Goblet bar table no longer matches its registered alpha cut')
        table = furniture.crop(tuple(bar['crop'])).resize(tuple(bar['size']), Image.Resampling.LANCZOS)
    table.putalpha(table.getchannel('A').point(lambda alpha: alpha if alpha >= bar['alphaNoiseFloor'] else 0))
    beer, candle = (pieces[key] for key in ('beer', 'candle'))
    # Keep the separate drinks in the table atlas, with clear gutters between
    # complete cuts. Reuse the one glass drawing for the two place settings.
    slot_width, slot_height = recipe['sizes']['table']
    if table.width > slot_width or table.height != slot_height:
        raise ValueError('Goblet bar table does not fit the world-space table registration')
    atlas = Image.new('RGBA', (slot_width + 2 + beer.width, slot_height))
    atlas.paste(table, ((slot_width - table.width) // 2, 0))
    atlas.paste(beer, (slot_width + 2, 0))
    atlas.paste(candle, (slot_width + 2, beer.height + 2))
    chair = pieces['chair']
    for label, image in [('table', atlas), ('chair', chair), ('chair-right', chair.transpose(Image.Transpose.FLIP_LEFT_RIGHT))]:
        asset = save_runtime_image(image, destination / f'{label}.png', optimize=True)
        print(f'Wrote {asset.relative_to(ROOT)}')


def compile_hanoi():
    recipe = json.loads((SOURCE / 'hanoi-concon-house-production.json').read_text(encoding='utf-8'))
    with Image.open(SOURCE / recipe['source']) as image:
        if image.size != tuple(recipe['dimensions']):
            raise ValueError('Hanoi source dimensions changed')
        write(image, PLACES / 'hanoi-concon-house.png')


def furnish_kitchen(room, name):
    # Register only the repainted furniture on its original plate. Preserve
    # foreground mattes, framing, and every pixel outside this local region.
    source = ROOT / 'art-source/narrative'

    def register(filename, size, origin, outline, dimensions):
        with Image.open(source / filename) as painting:
            if painting.size != tuple(dimensions):
                raise ValueError(f'{filename} furniture source framing changed')
            detail = painting.convert('RGB').resize(size, Image.Resampling.BOX)
        mask = Image.new('L', size)
        ImageDraw.Draw(mask).polygon(outline, 255)
        room.paste(detail, origin, mask.filter(ImageFilter.GaussianBlur(3)))

    size, origin, outline, dimensions = {
        'wembley': ((380, 550), (0, 350), [
            (0, 86), (127, 86), (133, 133), (275, 136), (276, 325),
            (263, 398), (268, 450), (160, 484), (0, 494)], (1042, 1509)),
        'amsterdam': ((330, 450), (814, 225), [
            (44, 178), (142, 165), (180, 175), (180, 243), (44, 245)], (1074, 1464)),
    }[name]
    register(f'{name}4.png', size, origin, outline, dimensions)

    # The new glass console and matching black cabinet were painted over
    # those furnished rooms. Keep the prior floor repairs beyond their feet.
    recipe = json.loads((source / 'kitchens.json').read_text(encoding='utf-8'))[name]
    x, y, right, bottom = recipe['plateBounds']
    register(recipe['source'], (right - x, bottom - y), (x, y),
             recipe['outline'], recipe['dimensions'])
    return room


def compile_amsterdam_home():
    source = ROOT / 'art-source/final-places'
    recipe = json.loads((source / 'amsterdam-sink-edge-production.json').read_text(encoding='utf-8'))
    room = Image.open(source / recipe['base']).convert('RGB')
    with Image.open(source / recipe['patch']) as repair:
        room.paste(repair, tuple(recipe['at']), repair.getchannel('A'))
    write(furnish_kitchen(room, 'amsterdam'), ROOT / 'public/assets/final-places/amsterdam-home.png')


def compile_sheet_places(kitchens_only=False):
    if not kitchens_only:
        image = Image.open(SOURCE / 'places-master.png').convert('RGB')
        w, h = image.size
        for name, box in {
            'windsor-town': (0, 0, w // 2, h // 2),
            'long-walk': (w // 2, 0, w, h // 2),
            'turin-square': (0, h // 2, w // 2, h),
        }.items():
            plate = image.crop(box).resize((1672, 941), Image.Resampling.NEAREST)
            write(extend_clean_edges(plate, SHEET_FRINGES[name]), PLACES / f'{name}.png')
    image = Image.open(SOURCE / 'london-plates-v07.png').convert('RGB')
    w, h = image.size
    for name, box in {
        'olympic-way': (0, 0, w // 2, h // 2),
        'vonder-apartment': (w // 2 + 1, 0, w, h // 2),
        'vonder-common': (0, h // 2 + 1, w // 2, h),
    }.items():
        if kitchens_only and name != 'vonder-apartment':
            continue
        plate = image.crop(box).resize((1672, 941), Image.Resampling.NEAREST)
        if name == 'vonder-apartment':
            furnish_kitchen(plate, 'wembley')
        elif name == 'vonder-common':
            # Keep the original room, door registration and furniture cutouts.
            # Only the amber tubing and its pool of reflected light change.
            with Image.open(ROOT / 'art-source/narrative/party-dream.png') as neon:
                if neon.size != plate.size:
                    raise ValueError('DREAM sign requires the original Vonder framing')
                # Leave a gap above the heads at the back table and feather
                # only the bare plaster, keeping the light and plant intact.
                sign = neon.crop((649, 398, 961, 523)).convert('RGB')
                mask = Image.new('L', sign.size)
                ImageDraw.Draw(mask).polygon([(17, 7), (296, 7), (296, 75),
                                              (268, 75), (257, 91), (222, 97),
                                              (211, 115), (18, 110)], fill=255)
                mask = mask.filter(ImageFilter.GaussianBlur(5))
                # Clip the source leaves at the edge of the glow.
                ImageDraw.Draw(mask).polygon([(239, 97), (267, 97), (271, 82), (311, 82),
                                              (311, 124), (239, 124)], fill=0)
                plate.paste(sign, (649, 386), mask)
        write(extend_clean_edges(plate, SHEET_FRINGES[name]), PLACES / f'{name}.png')


def osaka_dining(plate):
    source = ROOT / 'art-source/japan'
    recipe = json.loads((source / 'osaka-dining-production.json').read_text(encoding='utf-8'))
    room = plate.convert('RGBA')
    with Image.open(source / 'osaka-dining-floor.png') as floor:
        room.alpha_composite(floor, tuple(recipe['floorOrigin']))
    shadows = Image.new('RGBA', room.size)
    for x, y, rx, ry in recipe['floorShadows']:
        ImageDraw.Draw(shadows).ellipse((x - rx, y - ry, x + rx, y + ry), fill=(42, 24, 29, 62))
    room.alpha_composite(shadows.filter(ImageFilter.GaussianBlur(4)))
    for kind, x, y, width, mirror in recipe['pieces']:
        with Image.open(source / f'osaka-dining-{kind}.png') as art:
            piece = art.resize((width, round(art.height * width / art.width)), Image.Resampling.LANCZOS)
        if mirror:
            piece = piece.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        room.alpha_composite(piece, (x, y))
    return room


def compile_japan_places():
    image = Image.open(ROOT / 'art-source/japan/background-plates.png').convert('RGB')
    destination = ROOT / 'public/assets/japan'
    for name, box in {
        'osaka-sushi': (837, 0, 1672, 464),
        'toya-lake': (0, 472, 832, 941),
        'toya-farm': (837, 472, 1672, 941),
    }.items():
        plate = image.crop(box).resize((1672, 941), Image.Resampling.LANCZOS)
        if name == 'osaka-sushi':
            plate = osaka_dining(plate)
        write(extend_clean_edges(plate, SHEET_FRINGES[name]), destination / f'{name}.png')


def compile_all():
    compile_sheet_places()
    compile_japan_places()
    for name, filename in [('turin-home', 'turin-glass-table-v07.png'),
                           ('castle-garden', 'castle-garden-v07.png')]:
        write(Image.open(SOURCE / filename).resize((1672, 941), Image.Resampling.NEAREST), PLACES / f'{name}.png')
    compile_castle()
    compile_modena()
    compile_hanoi()
    compile_amsterdam_home()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    selection = parser.add_mutually_exclusive_group()
    selection.add_argument('--castle-only', action='store_true')
    selection.add_argument('--modena-only', action='store_true')
    selection.add_argument('--hanoi-only', action='store_true')
    selection.add_argument('--amsterdam-home-only', action='store_true')
    selection.add_argument('--kitchens-only', action='store_true')
    options = parser.parse_args()
    if options.kitchens_only:
        compile_sheet_places(kitchens_only=True)
        compile_amsterdam_home()
    elif options.castle_only:
        compile_castle()
    elif options.modena_only:
        compile_modena()
    elif options.hanoi_only:
        compile_hanoi()
    elif options.amsterdam_home_only:
        compile_amsterdam_home()
    else:
        compile_all()
