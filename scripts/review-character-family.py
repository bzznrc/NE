"""Build current cast/outfit/pose review sheets with visible transparency.

Uses raster density from atlas metadata. These are inspection artifacts, never
runtime sources; all guests and activity poses come from current public assets.
"""
from pathlib import Path
from PIL import Image, ImageDraw
import json
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'tests/results/cast'
OUT.mkdir(parents=True, exist_ok=True)
ASSETS = ROOT / 'public/assets'
metadata = json.loads((ASSETS / 'characters/atlas.json').read_text())
CELL = (metadata['frameWidth'], metadata['frameHeight'])
FRAME_MAP = metadata['logicalToPacked']
node = shutil.which('node') or str(ROOT / '.tools/node-v22.23.5-win-x64/node.exe')
manifest_code = "import vm from 'node:vm';import{bundle}from'./scripts/build-portable.mjs';process.stdout.write(JSON.stringify(vm.runInNewContext(bundle('src/content/scenes.ts')).assets));"
runtime_assets = json.loads(subprocess.check_output([node, '--input-type=module', '-e', manifest_code], cwd=ROOT, text=True))
runtime_files = {Path(path).stem: ROOT / 'public' / path for path in runtime_assets.values()}


def active_file(path):
    """Resolve the actual shipped format, never a stale authoring PNG."""
    return runtime_files[Path(path).stem]


def checker(size):
    plate = Image.new('RGB', size, '#d1c6b6')
    draw = ImageDraw.Draw(plate)
    for y in range(0, size[1], 16):
        for x in range(0, size[0], 16):
            if (x // 16 + y // 16) % 2:
                draw.rectangle((x, y, x + 15, y + 15), fill='#bdb19f')
    return plate


def pose(path, index=None):
    image = Image.open(active_file(path)).convert('RGBA')
    if path in ('characters/meal-yugo.png', 'characters/meal-family.png'):
        # Current meal sources contain three complete poses, not walking cells.
        image = image.crop((0, 0, image.width // 3, image.height))
    if index is not None:
        width, height = CELL
        column = FRAME_MAP[index]
        image = image.crop((column * width, 0, (column + 1) * width, height))
    else:
        # Some activity assets retain a whole scene-sized transparent canvas.
        # Trim only this review copy so the actual subject can be inspected.
        bounds = image.getchannel('A').getbbox()
        if bounds:
            image = image.crop(bounds)
    return image


def plate(sheet, label, image, box):
    x, y, width, height = box
    image = image.copy()
    image.thumbnail((width - 12, height - 10), Image.Resampling.LANCZOS)
    background = checker((width, height))
    background.paste(image, ((width - image.width) // 2, height - image.height), image)
    sheet.paste(background, (x, y))
    draw = ImageDraw.Draw(sheet)
    draw.text((x, y - 20), label, fill='#453d37')
    return background


sheet = Image.new('RGB', (1600, 1420), '#f1eadf')
draw = ImageDraw.Draw(sheet)
draw.text((20, 14), f'CURRENT CAST / {metadata.get("density", 1)}x raster detail; unchanged logical registration', fill='#453d37')
items = [
    ('Nur / idle', 'characters/nur.png', 0, (20, 65, 370, 450)),
    ('Enrico / idle', 'characters/enrico.png', 0, (410, 65, 370, 450)),
    ('Nur / seated', 'characters/nur.png', 9, (800, 65, 370, 450)),
    ('Enrico / seated', 'characters/enrico.png', 9, (1190, 65, 370, 450)),
    ('Yugo / current meal pose', 'characters/meal-yugo.png', None, (20, 560, 330, 350)),
    ('Natsumi + Naru / current meal pose', 'characters/meal-family.png', None, (370, 560, 420, 350)),
    ('Nur / surf', 'final-places/nur-surf.png', None, (810, 560, 370, 350)),
    ('Enrico / windsurf body', 'final-places/enrico-windsurf.png', None, (1200, 560, 370, 350)),
    ('Current canoe / intact craft, both occupants', 'japan/canoe.png', None, (20, 955, 1550, 430)),
]
for label, path, index, box in items:
    plate(sheet, label, pose(path, index), box)
sheet.save(OUT / 'current-cast-contact.png')

outfits = Image.new('RGB', (1600, 1180), '#f1eadf')
ImageDraw.Draw(outfits).text((20, 12), 'FOUR DISTINCT OUTFITS / canonical face, registered body, contextual equipment', fill='#453d37')
for row, who in enumerate(['nur', 'enrico']):
    for column, outfit in enumerate(['everyday', 'city', 'active', 'water']):
        name = who if outfit == 'everyday' else f'{who}-{outfit}'
        # Water uses the real complete board/canoe drawings, not an unused
        # walking atlas. Inspect the garment actually shown to the player.
        image = pose(f'characters/{name}.png', 0) if outfit != 'water' else pose(
            'final-places/nur-surf.png' if who == 'nur' else 'final-places/enrico-windsurf.png')
        plate(outfits, f'{who} / {outfit}', image,
              (column * 395 + 20, row * 560 + 65, 370, 510))
outfits.save(OUT / 'outfits-contact.png')

# Ten identical-width crops expose shifts, duplicated limbs and clipping. The
# horizontal line is always logical foot Y246, not a per-pose fitted baseline.
gait = Image.new('RGB', (1800, 650), '#f1eadf')
ImageDraw.Draw(gait).text((16, 12), 'GAIT REGISTRATION / idle, eight walking steps, seated; fixed foot line', fill='#453d37')
for row, who in enumerate(['nur', 'enrico']):
    for index in range(10):
        box = (index * 179 + 5, row * 300 + 65, 176, 256)
        x, y, width, height = box
        background = checker((width, height))
        image = pose(f'characters/{who}.png', index).resize((176, 256), Image.Resampling.LANCZOS)
        background.paste(image, (0, 0), image)
        gait.paste(background, (x, y))
        ImageDraw.Draw(gait).text((x, y - 20), f'{who} / {index}', fill='#453d37')
        ImageDraw.Draw(gait).line((x, y + 246, x + width, y + 246), fill='#af7c62', width=1)
gait.save(OUT / 'gait-registration-contact.png')

# Every outfit needs the same motion review; everyday-only sheets concealed
# shorts hems, cap edges and water-shoe fragments in earlier art passes.
all_gaits = Image.new('RGB', (1080, 1940), '#f1eadf')
ImageDraw.Draw(all_gaits).text((16, 12), 'SHIPPED WALKING OUTFITS / five unique gait poses and complete seated cell', fill='#453d37')
for person, who in enumerate(['nur', 'enrico']):
    for outfit_index, outfit in enumerate(['everyday', 'city', 'active']):
        name = who if outfit == 'everyday' else f'{who}-{outfit}'
        row = person * 3 + outfit_index
        for column, index in enumerate([0, 2, 3, 6, 7, 9]):
            x, y = column * 179 + 5, row * 315 + 45
            background = checker((176, 256))
            image = pose(f'characters/{name}.png', index).resize((176, 256), Image.Resampling.NEAREST)
            background.paste(image, (0, 0), image)
            all_gaits.paste(background, (x, y))
            draw = ImageDraw.Draw(all_gaits)
            draw.text((x, y - 16), f'{who}/{outfit} {index}', fill='#453d37')
            draw.line((x, y + 246, x + 176, y + 246), fill='#af7c62', width=1)
all_gaits.save(OUT / 'all-outfit-gaits.png')

# Review whole current event sheets as well as the protagonist/outfit family.
# These are display copies only; the compiler preserves every source byte.
event_names = ['supporting-yingruo', 'supporting-flora', 'supporting-namrata',
               'supporting-friso', 'meal-nur', 'meal-enrico', 'meal-yugo',
               'meal-family', 'meal-family-steal', 'couch-gaming', 'enrico-reading', 'icecream-holding',
               'enrico-arrival', 'enrico-belay', 'enrico-timelapse', 'canoe-capsize']
events = Image.new('RGB', (1600, len(event_names) * 300 + 60), '#f1eadf')
ImageDraw.Draw(events).text((20, 14), 'SCRIPTED POSES / whole drawings; reference drafts, Friso placeholder', fill='#453d37')
for row, name in enumerate(event_names):
    image = Image.open(active_file(f'characters/{name}.png')).convert('RGBA')
    plate(events, name, image, (20, 65 + row * 300, 1560, 265))
events.save(OUT / 'scripted-character-contact.png')

for filename in ['current-cast-contact.png', 'outfits-contact.png', 'gait-registration-contact.png', 'scripted-character-contact.png']:
    print(OUT / filename)
