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
    # Keep the original dense decorative side walls byte-exact. The selected
    # clear front panel leaves room for the shared irregular, playable route.
    recipe = json.loads((SOURCE / 'castle-route-production.json').read_text(encoding='utf-8'))
    original = Image.open(SOURCE / recipe['base']).convert('RGB')
    central = Image.open(SOURCE / recipe['centralWall']).convert('RGB')
    if original.size != (1672, 941) or central.size != original.size:
        raise ValueError('Castle source dimensions changed')
    mask = Image.new('L', original.size)
    ImageDraw.Draw(mask).polygon([tuple(point) for point in recipe['centralWallPolygon']], fill=255)
    image = Image.composite(central, original, mask)
    selected = SOURCE / recipe['selected']
    if not selected.exists() or Image.open(selected).convert('RGB').tobytes() != image.tobytes():
        image.save(selected, optimize=True)
    # The activity reads [411,330,880,495] from this same full-room texture.
    # The retained hall has a narrow outer fringe from the original raster.
    write(extend_clean_edges(image, (2, 0, 0, 2)), PLACES / 'castle-interior.png')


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


def compile_sheet_places():
    source = SOURCE / 'places-master.png'
    if not source.exists():
        raise SystemExit(f'Missing environment source: {source}')
    image = Image.open(source).convert('RGB')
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
        plate = image.crop(box).resize((1672, 941), Image.Resampling.NEAREST)
        write(extend_clean_edges(plate, SHEET_FRINGES[name]), PLACES / f'{name}.png')


def compile_japan_places():
    image = Image.open(ROOT / 'art-source/japan/background-plates.png').convert('RGB')
    destination = ROOT / 'public/assets/japan'
    for name, box in {
        'osaka-sushi': (837, 0, 1672, 464),
        'toya-lake': (0, 472, 832, 941),
        'toya-farm': (837, 472, 1672, 941),
    }.items():
        plate = image.crop(box).resize((1672, 941), Image.Resampling.LANCZOS)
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


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    selection = parser.add_mutually_exclusive_group()
    selection.add_argument('--castle-only', action='store_true')
    selection.add_argument('--modena-only', action='store_true')
    selection.add_argument('--hanoi-only', action='store_true')
    options = parser.parse_args()
    if options.castle_only:
        compile_castle()
    elif options.modena_only:
        compile_modena()
    elif options.hanoi_only:
        compile_hanoi()
    else:
        compile_all()
